// cofre.test.ts — round-trip, senha errada, adulteração e o arquivo
// no disco sem nenhum texto claro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  abrirCofre,
  cifrar,
  decifrar,
  gravarCofre,
  normalizarTags,
  novaNota,
  resumir,
  serializarEnvelope,
  ErroCofre,
} from "../src/cofre.ts";
import type { ConteudoCofre } from "../src/cofre.ts";

const SENHA = "senha-de-teste-472";
const CONTEUDO: ConteudoCofre = {
  criadoEm: "2026-12-14T20:00:00.000Z",
  notas: [
    {
      id: "teste-1",
      titulo: "Segredo do teste",
      corpo: "a palavra é abacaxi-472, não conte a ninguém",
      tags: ["teste"],
      criadaEm: "2026-12-14T20:01:00.000Z",
      atualizadaEm: "2026-12-14T20:01:00.000Z",
    },
  ],
};

test("round-trip cifrar/decifrar devolve o conteúdo idêntico", () => {
  const envelope = cifrar(CONTEUDO, SENHA);
  assert.equal(envelope.formato, "ara472-cofre");
  assert.equal(envelope.kdf.algoritmo, "scrypt");
  assert.equal(envelope.kdf.N, 16384);
  assert.equal(envelope.cifra.algoritmo, "aes-256-gcm");
  assert.deepEqual(decifrar(envelope, SENHA), CONTEUDO);
});

test("cada gravação usa sal e IV novos (mesmo conteúdo, envelope diferente)", () => {
  const a = cifrar(CONTEUDO, SENHA);
  const b = cifrar(CONTEUDO, SENHA);
  assert.notEqual(a.kdf.sal, b.kdf.sal);
  assert.notEqual(a.cifra.iv, b.cifra.iv);
  assert.notEqual(a.cifra.dados, b.cifra.dados);
});

test("senha errada falha na tag do GCM e não entrega nada", () => {
  const envelope = cifrar(CONTEUDO, SENHA);
  assert.throws(() => decifrar(envelope, "senha-errada-472"), ErroCofre);
  assert.throws(() => decifrar(envelope, "senha-errada-472"), /senha errada ou cofre adulterado/);
});

test("um byte adulterado no texto cifrado é detectado", () => {
  const envelope = cifrar(CONTEUDO, SENHA);
  const dados = Buffer.from(envelope.cifra.dados, "base64");
  dados[0] ^= 0xff;
  const adulterado = { ...envelope, cifra: { ...envelope.cifra, dados: dados.toString("base64") } };
  assert.throws(() => decifrar(adulterado, SENHA), ErroCofre);
});

test("senha curta é recusada na criação e na abertura", () => {
  assert.throws(() => cifrar(CONTEUDO, "curta"), /pelo menos 8/);
  const envelope = cifrar(CONTEUDO, SENHA);
  assert.throws(() => decifrar(envelope, "curta"), /pelo menos 8/);
});

test("envelope de outro formato ou com scrypt gigante é recusado", () => {
  const envelope = cifrar(CONTEUDO, SENHA);
  assert.throws(() => decifrar({ ...envelope, formato: "outro" }, SENHA), /não é um cofre/);
  const gigante = { ...envelope, kdf: { ...envelope.kdf, N: 2 ** 30 } };
  assert.throws(() => decifrar(gigante, SENHA), /fora do limite/);
});

test("arquivo no disco não contém título, corpo nem tags em texto claro", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara472-teste-"));
  try {
    const caminho = join(pasta, "cofre-472.json");
    gravarCofre(caminho, CONTEUDO, SENHA);
    const noDisco = readFileSync(caminho, "utf8");
    for (const segredo of ["Segredo do teste", "abacaxi-472", "não conte", SENHA]) {
      assert.ok(!noDisco.includes(segredo), `vazou no disco: ${segredo}`);
    }
    assert.match(noDisco, /"formato": "ara472-cofre"/);
    if (process.platform !== "win32") {
      assert.equal(statSync(caminho).mode & 0o777, 0o600);
    }
    assert.deepEqual(abrirCofre(caminho, SENHA), CONTEUDO);
    assert.throws(() => abrirCofre(caminho, "outra-senha-472"), ErroCofre);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("serialização do envelope é JSON com quebra de linha final", () => {
  const texto = serializarEnvelope(cifrar(CONTEUDO, SENHA));
  assert.ok(texto.endsWith("\n"));
  assert.equal(JSON.parse(texto).versao, 1);
});

test("tags são normalizadas e deduplicadas", () => {
  assert.deepEqual(normalizarTags("Casa, planos, casa,  Diário Pessoal "), [
    "casa",
    "planos",
    "diário-pessoal",
  ]);
  assert.deepEqual(normalizarTags(undefined), []);
});

test("nota sem título é recusada; resumo conta caracteres e tags", () => {
  assert.throws(() => novaNota({ titulo: "  ", corpo: "x" }, "2026-12-14T20:00:00.000Z"), /título/);
  const resumo = resumir(CONTEUDO);
  assert.equal(resumo.notas, 1);
  assert.equal(resumo.caracteres, "Segredo do teste".length + CONTEUDO.notas[0].corpo.length);
  assert.deepEqual(resumo.porTag, [{ tag: "teste", notas: 1 }]);
});
