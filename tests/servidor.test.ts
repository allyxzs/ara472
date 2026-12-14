// servidor.test.ts — API JSON em 127.0.0.1, porta efêmera, cofre
// temporário único com 472 no nome. Fluxo completo: criar, escrever,
// trancar, senha errada, destrancar, apagar.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;
let pasta: string;
let arquivo: string;
const SENHA = "senha-do-servidor-472";

async function chamar(caminho: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as Record<string, any> };
}

before(async () => {
  pasta = mkdtempSync(join(tmpdir(), "ara472-servidor-"));
  arquivo = join(pasta, "cofre-472.json");
  servidor = criarServidor({ arquivo });
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
  rmSync(pasta, { recursive: true, force: true });
});

test("GET / serve o diário de capa dura sem CDN", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /diário de capa dura com cadeado/);
  assert.match(html, /fita marcadora/);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("saúde, estado inicial e demo", async () => {
  const saude = await chamar("/api/saude");
  assert.equal(saude.status, 200);
  assert.equal(saude.dados.agente, "ara472-cofre-de-notas");
  assert.equal(saude.dados.porta, 4720);
  const estado = await chamar("/api/estado");
  assert.deepEqual(
    { existe: estado.dados.existe, desbloqueado: estado.dados.desbloqueado },
    { existe: false, desbloqueado: false },
  );
  const demo = await chamar("/api/demo");
  assert.equal(demo.status, 200);
  assert.equal(demo.dados.resumo.notas, 4);
  assert.equal(demo.dados.vazamentos, 0);
});

test("notas com o diário trancado dão 400; rota desconhecida 404; método errado 405", async () => {
  assert.equal((await chamar("/api/notas")).status, 400);
  assert.equal((await chamar("/api/nada")).status, 404);
  assert.equal((await chamar("/api/saude", "POST", {})).status, 405);
  assert.equal((await chamar("/api/notas/xyz", "POST", {})).status, 405);
});

test("fluxo completo do cofre pela API", async () => {
  // criar
  let r = await chamar("/api/criar", "POST", { senha: SENHA });
  assert.equal(r.status, 200);
  assert.equal(r.dados.criado, true);
  // criar de novo é recusado
  r = await chamar("/api/criar", "POST", { senha: SENHA });
  assert.equal(r.status, 400);

  // escrever duas notas
  r = await chamar("/api/notas", "POST", {
    titulo: "Primeira página",
    corpo: "o segredo é melancia-472",
    tags: "diário, teste",
  });
  assert.equal(r.status, 200);
  const id = r.dados.nota.id as string;
  assert.deepEqual(r.dados.nota.tags, ["diário", "teste"]);
  r = await chamar("/api/notas", "POST", { titulo: "Segunda página", corpo: "outra" });
  assert.equal(r.status, 200);

  // o arquivo no disco não mostra nada legível
  const noDisco = readFileSync(arquivo, "utf8");
  for (const segredo of ["Primeira página", "melancia-472", SENHA]) {
    assert.ok(!noDisco.includes(segredo), `vazou: ${segredo}`);
  }

  // editar e ler uma nota
  r = await chamar(`/api/notas/${id}`, "PUT", { titulo: "Primeira página (revista)", corpo: "novo texto" });
  assert.equal(r.status, 200);
  assert.equal(r.dados.nota.titulo, "Primeira página (revista)");
  r = await chamar(`/api/notas/${id}`);
  assert.equal(r.dados.nota.corpo, "novo texto");
  assert.equal((await chamar("/api/notas/nao-existe")).status, 404);

  // trancar: notas somem da API
  r = await chamar("/api/trancar", "POST", {});
  assert.equal(r.dados.desbloqueado, false);
  assert.equal((await chamar("/api/notas")).status, 400);

  // senha errada: 400 e continua trancado
  r = await chamar("/api/desbloquear", "POST", { senha: "senha-errada-472" });
  assert.equal(r.status, 400);
  assert.match(r.dados.erro, /senha errada/);
  assert.equal((await chamar("/api/estado")).dados.desbloqueado, false);

  // senha certa: as duas notas voltam
  r = await chamar("/api/desbloquear", "POST", { senha: SENHA });
  assert.equal(r.status, 200);
  assert.equal(r.dados.resumo.notas, 2);
  r = await chamar("/api/notas");
  assert.equal(r.dados.notas.length, 2);

  // apagar uma
  r = await chamar(`/api/notas/${id}`, "DELETE");
  assert.equal(r.status, 200);
  assert.equal(r.dados.notas, 1);
  assert.equal((await chamar(`/api/notas/${id}`, "DELETE")).status, 404);
});

test("JSON inválido e nota sem título dão 400", async () => {
  const r = await fetch(`${base}/api/notas`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{quebrado",
  });
  assert.equal(r.status, 400);
  assert.equal((await chamar("/api/notas", "POST", { titulo: "  " })).status, 400);
});
