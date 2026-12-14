// demo.test.ts — valores-âncora da demo determinística e do gráfico.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { executarDemo, relatorioDemo, SEGREDOS_DEMO, SENHA_DEMO } from "../src/demo.ts";
import { decifrar, serializarEnvelope } from "../src/cofre.ts";
import { gerarGrafico } from "../src/grafico.ts";

test("demo é determinística: duas execuções, mesmo envelope", () => {
  const a = executarDemo();
  const b = executarDemo();
  assert.equal(a.sha256Envelope, b.sha256Envelope);
  assert.equal(serializarEnvelope(a.envelope), serializarEnvelope(b.envelope));
});

test("valores-âncora da demo", () => {
  const demo = executarDemo();
  assert.equal(demo.senhaDemo, "demonstracao-472");
  assert.equal(demo.resumo.notas, 4);
  assert.deepEqual(demo.titulos, [
    "Plano da horta",
    "Ideia para o conto",
    "Lista de presentes",
    "Diário de bordo",
  ]);
  assert.equal(demo.idaEVoltaOk, true);
  assert.equal(demo.senhaErradaRecusada, true);
  assert.deepEqual(demo.vazamentos, []);
  assert.equal(demo.bytesCifrados, demo.bytesTextoClaro); // GCM é cifra de fluxo
  assert.ok(demo.bytesEnvelope > demo.bytesCifrados);
  assert.match(demo.sha256Envelope, /^[0-9a-f]{64}$/);
});

test("nenhum segredo da demo aparece no envelope", () => {
  const texto = serializarEnvelope(executarDemo().envelope);
  for (const segredo of SEGREDOS_DEMO) assert.ok(!texto.includes(segredo), segredo);
});

test("envelope da demo abre com a senha documentada", () => {
  const conteudo = decifrar(executarDemo().envelope, SENHA_DEMO);
  assert.equal(conteudo.notas.length, 4);
  assert.match(conteudo.notas[0].corpo, /girassol-472/);
});

test("relatório da demo traz slogan e números reais", () => {
  const demo = executarDemo();
  const relatorio = relatorioDemo(demo);
  assert.match(relatorio, /Escreva, tranque, respire\./);
  assert.match(relatorio, new RegExp(demo.sha256Envelope));
  assert.match(relatorio, /Senha errada: recusada/);
});

test("gráfico é determinístico e igual ao assets/grafico.svg", () => {
  const svg = gerarGrafico();
  assert.equal(svg, gerarGrafico());
  assert.match(svg, /ARA 472 · Cofre de Notas/);
  assert.match(svg, /Plano da horta/);
  const gravado = readFileSync(new URL("../assets/grafico.svg", import.meta.url), "utf8");
  assert.equal(svg, gravado);
});

test("exemplo/cofre-demo.json é o envelope da demo, sem texto claro", () => {
  const texto = readFileSync(new URL("../exemplo/cofre-demo.json", import.meta.url), "utf8");
  assert.equal(texto, serializarEnvelope(executarDemo().envelope));
  for (const segredo of SEGREDOS_DEMO) assert.ok(!texto.includes(segredo), segredo);
});
