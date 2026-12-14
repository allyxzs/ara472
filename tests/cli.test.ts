// cli.test.ts — a CLI de verdade, via bin/ara472, em pasta temporária.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gerarGrafico } from "../src/grafico.ts";

const BIN = new URL("../bin/ara472", import.meta.url).pathname;

function rodar(args: string[], env: Record<string, string> = {}, cwd?: string): string {
  return execFileSync(BIN, args, {
    encoding: "utf8",
    cwd,
    env: { ...process.env, ...env },
  });
}

test("help e --version", () => {
  assert.match(rodar(["help"]), /Escreva, tranque, respire\./);
  assert.match(rodar(["help"]), /127\.0\.0\.1:4720/);
  assert.match(rodar(["--version"]), /ara472-cofre-de-notas 1\.0\.0/);
});

test("demo e demo --json concordam", () => {
  const texto = rodar(["demo"]);
  assert.match(texto, /Notas fictícias no cofre de demonstração: 4/);
  assert.match(texto, /Texto legível vazando no envelope: 0/);
  const json = JSON.parse(rodar(["demo", "--json"]));
  assert.equal(json.resumo.notas, 4);
  assert.ok(texto.includes(json.sha256Envelope));
});

test("grafico imprime o SVG determinístico", () => {
  assert.equal(rodar(["grafico"]), gerarGrafico());
});

test("cofre real pela CLI: criar, adicionar, listar, ver, remover", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara472-cli-"));
  const env = { ARA472_SENHA: "senha-da-cli-472", ARA472_ARQUIVO: join(pasta, "cofre-472.json") };
  try {
    assert.match(rodar(["criar"], env, pasta), /Cofre criado/);
    const saida = rodar(["adicionar", "Nota da CLI", "corpo secreto pêssego-472", "cli,teste"], env, pasta);
    const id = saida.match(/cifrada: (\S+) ·/)?.[1];
    assert.ok(id);
    const noDisco = readFileSync(env.ARA472_ARQUIVO, "utf8");
    assert.ok(!noDisco.includes("pêssego-472") && !noDisco.includes("Nota da CLI"));
    assert.match(rodar(["listar"], env, pasta), /1 nota\(s\)/);
    assert.match(rodar(["ver", id], env, pasta), /pêssego-472/);
    // senha errada falha com código != 0
    assert.throws(() => rodar(["listar"], { ...env, ARA472_SENHA: "errada-472-x" }, pasta));
    assert.match(rodar(["remover", id], env, pasta), /removida/);
    assert.match(rodar(["listar"], env, pasta), /0 nota\(s\)/);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("comando desconhecido sai com código 2", () => {
  try {
    rodar(["voar"]);
    assert.fail("deveria ter falhado");
  } catch (erro) {
    assert.equal((erro as { status?: number }).status, 2);
  }
});
