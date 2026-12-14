// demo.ts — a demonstração determinística do ARA 472.
//
// Quatro notas fictícias, senha de demonstração documentada e sal/IV
// FIXOS: a demo cifra, confere que nenhum trecho legível aparece no
// envelope, decifra de volta e tenta a senha errada — sempre com os
// mesmos números, em qualquer máquina, dentro ou fora de um clone git.
// Nenhum cofre real é lido nem gravado aqui.

import {
  cifrar,
  decifrar,
  impressaoDigital,
  resumir,
  serializarEnvelope,
  ErroCofre,
} from "./cofre.ts";
import type { ConteudoCofre, Envelope, ResumoCofre } from "./cofre.ts";

export const SENHA_DEMO = "demonstracao-472";
export const SENHA_ERRADA_DEMO = "senha-errada-472";

// Sal e IV fixos SÓ para a demo ser reproduzível byte a byte.
// Cofres reais usam randomBytes a cada gravação (ver cofre.ts).
const SAL_DEMO = Buffer.from("ara472-sal-demo!", "utf8"); // 16 bytes
const IV_DEMO = Buffer.from("ara472-iv-d!", "utf8"); // 12 bytes

export const CONTEUDO_DEMO: ConteudoCofre = {
  criadoEm: "2026-12-14T20:00:00.000Z",
  notas: [
    {
      id: "demo-horta",
      titulo: "Plano da horta",
      corpo:
        "Tomate cereja no canteiro do fundo, manjericão perto da torneira. " +
        "A palavra combinada do portão é girassol-472. Regar cedo, antes do sol forte.",
      tags: ["casa", "planos"],
      criadaEm: "2026-12-10T08:30:00.000Z",
      atualizadaEm: "2026-12-12T18:05:00.000Z",
    },
    {
      id: "demo-conto",
      titulo: "Ideia para o conto",
      corpo:
        "Uma relojoeira que conserta relógios de torre descobre que um deles " +
        "marca sempre 4h72 — um horário que não existe. Final: ela entra nele.",
      tags: ["escrita", "ideias"],
      criadaEm: "2026-12-11T21:14:00.000Z",
      atualizadaEm: "2026-12-11T21:14:00.000Z",
    },
    {
      id: "demo-presentes",
      titulo: "Lista de presentes",
      corpo:
        "Mãe: livro de jardinagem. Pai: canivete novo. Irmã: fita marcadora " +
        "de couro para o diário dela. Esconder esta lista até dezembro.",
      tags: ["família", "planos"],
      criadaEm: "2026-12-12T10:02:00.000Z",
      atualizadaEm: "2026-12-13T09:40:00.000Z",
    },
    {
      id: "demo-bordo",
      titulo: "Diário de bordo",
      corpo:
        "Hoje o cofre abriu só com a minha senha, como deve ser. " +
        "Nada saiu desta máquina: sem nuvem, sem conta, sem pressa.",
      tags: ["diário"],
      criadaEm: "2026-12-14T19:47:00.000Z",
      atualizadaEm: "2026-12-14T19:47:00.000Z",
    },
  ],
};

/** Trechos que jamais podem aparecer legíveis no envelope gravado. */
export const SEGREDOS_DEMO = [
  "girassol-472",
  "Plano da horta",
  "relojoeira",
  "Lista de presentes",
  "Diário de bordo",
];

export interface ResultadoDemo {
  senhaDemo: string;
  resumo: ResumoCofre;
  titulos: string[];
  bytesTextoClaro: number;
  bytesEnvelope: number;
  bytesCifrados: number;
  sha256Envelope: string;
  vazamentos: string[];
  senhaErradaRecusada: boolean;
  idaEVoltaOk: boolean;
  envelope: Envelope;
}

export function executarDemo(): ResultadoDemo {
  const envelope = cifrar(CONTEUDO_DEMO, SENHA_DEMO, { sal: SAL_DEMO, iv: IV_DEMO });
  const textoEnvelope = serializarEnvelope(envelope);
  const vazamentos = SEGREDOS_DEMO.filter((segredo) => textoEnvelope.includes(segredo));

  const aberto = decifrar(envelope, SENHA_DEMO);
  const idaEVoltaOk = JSON.stringify(aberto) === JSON.stringify(CONTEUDO_DEMO);

  let senhaErradaRecusada = false;
  try {
    decifrar(envelope, SENHA_ERRADA_DEMO);
  } catch (erro) {
    senhaErradaRecusada = erro instanceof ErroCofre;
  }

  return {
    senhaDemo: SENHA_DEMO,
    resumo: resumir(CONTEUDO_DEMO),
    titulos: CONTEUDO_DEMO.notas.map((n) => n.titulo),
    bytesTextoClaro: Buffer.byteLength(JSON.stringify(CONTEUDO_DEMO), "utf8"),
    bytesEnvelope: Buffer.byteLength(textoEnvelope, "utf8"),
    bytesCifrados: Buffer.from(envelope.cifra.dados, "base64").length,
    sha256Envelope: impressaoDigital(textoEnvelope),
    vazamentos,
    senhaErradaRecusada,
    idaEVoltaOk,
    envelope,
  };
}

export function relatorioDemo(resultado: ResultadoDemo): string {
  const r = resultado.resumo;
  const linhas = [
    "ARA 472 · Cofre de Notas — demonstração",
    "Escreva, tranque, respire.",
    "",
    `Notas fictícias no cofre de demonstração: ${r.notas}`,
    ...resultado.titulos.map((titulo, i) => `  ${i + 1}. ${titulo}`),
    `Caracteres de título+corpo: ${r.caracteres} · tags distintas: ${r.tagsDistintas}`,
    `Maior nota: “${r.maiorNota?.titulo}” (${r.maiorNota?.caracteres} caracteres)`,
    "",
    `Senha de demonstração (pública, só da demo): ${resultado.senhaDemo}`,
    "Derivação: scrypt N=16384, r=8, p=1, sal de 16 bytes → chave de 32 bytes",
    "Cifra: AES-256-GCM, IV de 12 bytes, tag de autenticação de 16 bytes",
    `Texto claro: ${resultado.bytesTextoClaro} bytes → cifrado: ${resultado.bytesCifrados} bytes`,
    `Envelope gravável: ${resultado.bytesEnvelope} bytes de JSON (só metadados + base64)`,
    `SHA-256 do envelope da demo: ${resultado.sha256Envelope}`,
    "",
    `Texto legível vazando no envelope: ${resultado.vazamentos.length} trecho(s)`,
    `Ida e volta (cifrar → decifrar): ${resultado.idaEVoltaOk ? "idêntica" : "DIVERGIU"}`,
    `Senha errada: ${resultado.senhaErradaRecusada ? "recusada pela tag do GCM" : "ACEITA (erro!)"}`,
    "",
    "Nenhum cofre real foi lido ou gravado. Para o seu diário:",
    "  ./bin/ara472 serve    # http://127.0.0.1:4720/ — crie a sua senha-mestra",
  ];
  return linhas.join("\n") + "\n";
}
