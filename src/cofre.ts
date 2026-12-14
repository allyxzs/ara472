// cofre.ts — núcleo do ARA 472 Cofre de Notas.
//
// O arquivo do cofre é um envelope JSON que só guarda metadados da
// cifra (sal, IV, tag) e o texto cifrado em base64. Títulos, corpos e
// tags vivem dentro do texto claro cifrado: nada legível vai ao disco.
//
//   senha-mestra --scrypt(N=16384, r=8, p=1, sal de 16 bytes)--> chave de 32 bytes
//   texto claro  --AES-256-GCM(IV de 12 bytes, tag de 16)-----> dados cifrados
//
// Senha errada ou arquivo adulterado fazem a tag do GCM falhar: a
// abertura lança ErroCofre e nenhum byte de nota é entregue.

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const FORMATO = "ara472-cofre";
export const VERSAO_FORMATO = 1;
export const SCRYPT = { N: 16384, r: 8, p: 1, chaveBytes: 32, salBytes: 16 } as const;
export const IV_BYTES = 12;
export const TAG_BYTES = 16;
export const SENHA_MINIMA = 8;

export interface Nota {
  id: string;
  titulo: string;
  corpo: string;
  tags: string[];
  criadaEm: string;
  atualizadaEm: string;
}

export interface ConteudoCofre {
  criadoEm: string;
  notas: Nota[];
}

export interface Envelope {
  formato: string;
  versao: number;
  kdf: { algoritmo: string; N: number; r: number; p: number; sal: string };
  cifra: { algoritmo: string; iv: string; tag: string; dados: string };
}

export class ErroCofre extends Error {}

export function validarSenha(senha: unknown): string {
  if (typeof senha !== "string" || senha.length < SENHA_MINIMA) {
    throw new ErroCofre(`a senha-mestra precisa de pelo menos ${SENHA_MINIMA} caracteres`);
  }
  return senha;
}

export function normalizarTags(tags: unknown): string[] {
  if (tags === undefined || tags === null) return [];
  const lista = Array.isArray(tags) ? tags : String(tags).split(",");
  const limpas: string[] = [];
  for (const item of lista) {
    const tag = String(item).trim().toLowerCase().replace(/\s+/g, "-");
    if (tag && !limpas.includes(tag)) limpas.push(tag);
  }
  return limpas.slice(0, 12);
}

export function validarNota(entrada: { titulo?: unknown; corpo?: unknown; tags?: unknown }): {
  titulo: string;
  corpo: string;
  tags: string[];
} {
  const titulo = typeof entrada.titulo === "string" ? entrada.titulo.trim() : "";
  const corpo = typeof entrada.corpo === "string" ? entrada.corpo : "";
  if (!titulo) throw new ErroCofre("a nota precisa de um título");
  if (titulo.length > 160) throw new ErroCofre("o título passa de 160 caracteres");
  if (corpo.length > 100_000) throw new ErroCofre("o corpo passa de 100000 caracteres");
  return { titulo, corpo, tags: normalizarTags(entrada.tags) };
}

function derivarChave(senha: string, sal: Buffer, N: number, r: number, p: number): Buffer {
  // maxmem folgado para N=16384,r=8 (o padrão do Node já bastaria).
  return scryptSync(senha, sal, SCRYPT.chaveBytes, { N, r, p, maxmem: 64 * 1024 * 1024 });
}

export interface OpcoesCifra {
  sal?: Buffer;
  iv?: Buffer;
}

/** Cifra o conteúdo e devolve o envelope (só metadados + base64). */
export function cifrar(conteudo: ConteudoCofre, senha: string, opcoes: OpcoesCifra = {}): Envelope {
  validarSenha(senha);
  const sal = opcoes.sal ?? randomBytes(SCRYPT.salBytes);
  const iv = opcoes.iv ?? randomBytes(IV_BYTES);
  if (sal.length !== SCRYPT.salBytes) throw new ErroCofre("sal com tamanho inválido");
  if (iv.length !== IV_BYTES) throw new ErroCofre("IV com tamanho inválido");
  const chave = derivarChave(senha, sal, SCRYPT.N, SCRYPT.r, SCRYPT.p);
  try {
    const cifra = createCipheriv("aes-256-gcm", chave, iv, { authTagLength: TAG_BYTES });
    const textoClaro = Buffer.from(JSON.stringify(conteudo), "utf8");
    const dados = Buffer.concat([cifra.update(textoClaro), cifra.final()]);
    return {
      formato: FORMATO,
      versao: VERSAO_FORMATO,
      kdf: { algoritmo: "scrypt", N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, sal: sal.toString("base64") },
      cifra: {
        algoritmo: "aes-256-gcm",
        iv: iv.toString("base64"),
        tag: cifra.getAuthTag().toString("base64"),
        dados: dados.toString("base64"),
      },
    };
  } finally {
    chave.fill(0);
  }
}

function conferirEnvelope(bruto: unknown): Envelope {
  const env = bruto as Envelope;
  if (!env || typeof env !== "object") throw new ErroCofre("arquivo do cofre ilegível");
  if (env.formato !== FORMATO) throw new ErroCofre("este arquivo não é um cofre do ARA 472");
  if (env.versao !== VERSAO_FORMATO) throw new ErroCofre(`versão de cofre não suportada: ${env.versao}`);
  if (env.kdf?.algoritmo !== "scrypt" || env.cifra?.algoritmo !== "aes-256-gcm") {
    throw new ErroCofre("algoritmos do cofre não reconhecidos");
  }
  // Tetos sãos: um arquivo hostil não pode pedir um scrypt gigante.
  const { N, r, p } = env.kdf;
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0) || N > 1_048_576 || r > 32 || p > 16) {
    throw new ErroCofre("parâmetros de derivação fora do limite");
  }
  for (const campo of [env.kdf.sal, env.cifra.iv, env.cifra.tag, env.cifra.dados]) {
    if (typeof campo !== "string" || !campo) throw new ErroCofre("envelope do cofre incompleto");
  }
  return env;
}

/** Abre o envelope. Senha errada ou adulteração => ErroCofre. */
export function decifrar(bruto: unknown, senha: string): ConteudoCofre {
  validarSenha(senha);
  const env = conferirEnvelope(bruto);
  const sal = Buffer.from(env.kdf.sal, "base64");
  const iv = Buffer.from(env.cifra.iv, "base64");
  const tag = Buffer.from(env.cifra.tag, "base64");
  if (sal.length !== SCRYPT.salBytes || iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new ErroCofre("envelope do cofre com tamanhos inválidos");
  }
  const chave = derivarChave(senha, sal, env.kdf.N, env.kdf.r, env.kdf.p);
  try {
    const decifra = createDecipheriv("aes-256-gcm", chave, iv, { authTagLength: TAG_BYTES });
    decifra.setAuthTag(tag);
    const claro = Buffer.concat([
      decifra.update(Buffer.from(env.cifra.dados, "base64")),
      decifra.final(),
    ]);
    const conteudo = JSON.parse(claro.toString("utf8")) as ConteudoCofre;
    if (!conteudo || !Array.isArray(conteudo.notas)) throw new ErroCofre("conteúdo do cofre inválido");
    return conteudo;
  } catch (erro) {
    if (erro instanceof ErroCofre) throw erro;
    throw new ErroCofre("senha errada ou cofre adulterado — a tag de autenticação não conferiu");
  } finally {
    chave.fill(0);
  }
}

export function serializarEnvelope(env: Envelope): string {
  return JSON.stringify(env, null, 2) + "\n";
}

export function impressaoDigital(texto: string): string {
  return createHash("sha256").update(texto, "utf8").digest("hex");
}

/** Grava o cofre de forma atômica (temporário + rename), modo 0600. */
export function gravarCofre(caminho: string, conteudo: ConteudoCofre, senha: string): Envelope {
  const env = cifrar(conteudo, senha);
  mkdirSync(dirname(caminho) || ".", { recursive: true });
  const temporario = `${caminho}.tmp-472-${process.pid}`;
  writeFileSync(temporario, serializarEnvelope(env), { mode: 0o600 });
  renameSync(temporario, caminho);
  try {
    chmodSync(caminho, 0o600);
  } catch {
    // Sistemas sem chmod (ex.: alguns volumes) — o rename já gravou.
  }
  return env;
}

export function lerEnvelope(caminho: string): Envelope {
  let texto: string;
  try {
    texto = readFileSync(caminho, "utf8");
  } catch {
    throw new ErroCofre(`cofre não encontrado em ${caminho}`);
  }
  try {
    return conferirEnvelope(JSON.parse(texto));
  } catch (erro) {
    if (erro instanceof ErroCofre) throw erro;
    throw new ErroCofre("arquivo do cofre não é JSON válido");
  }
}

export function abrirCofre(caminho: string, senha: string): ConteudoCofre {
  return decifrar(lerEnvelope(caminho), senha);
}

export function cofreExiste(caminho: string): boolean {
  return existsSync(caminho);
}

export function novoConteudo(agora: string): ConteudoCofre {
  return { criadoEm: agora, notas: [] };
}

export function novaNota(
  entrada: { titulo?: unknown; corpo?: unknown; tags?: unknown },
  agora: string,
  id?: string,
): Nota {
  const { titulo, corpo, tags } = validarNota(entrada);
  return {
    id: id ?? randomBytes(6).toString("hex"),
    titulo,
    corpo,
    tags,
    criadaEm: agora,
    atualizadaEm: agora,
  };
}

/** Comparação em tempo constante, para conferências de impressão digital. */
export function impressoesIguais(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export interface ResumoCofre {
  notas: number;
  caracteres: number;
  tagsDistintas: number;
  maiorNota: { titulo: string; caracteres: number } | null;
  porTag: { tag: string; notas: number }[];
}

export function resumir(conteudo: ConteudoCofre): ResumoCofre {
  const contagem = new Map<string, number>();
  let caracteres = 0;
  let maior: ResumoCofre["maiorNota"] = null;
  for (const nota of conteudo.notas) {
    const n = nota.titulo.length + nota.corpo.length;
    caracteres += n;
    if (!maior || n > maior.caracteres) maior = { titulo: nota.titulo, caracteres: n };
    for (const tag of nota.tags) contagem.set(tag, (contagem.get(tag) ?? 0) + 1);
  }
  const porTag = [...contagem.entries()]
    .map(([tag, notas]) => ({ tag, notas }))
    .sort((a, b) => b.notas - a.notas || a.tag.localeCompare(b.tag));
  return {
    notas: conteudo.notas.length,
    caracteres,
    tagsDistintas: contagem.size,
    maiorNota: maior,
    porTag,
  };
}
