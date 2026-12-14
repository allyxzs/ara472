// servidor.ts — HTTP local do ARA 472, só em 127.0.0.1:4720.
//
// O estado desbloqueado (senha-mestra + notas) vive apenas na memória
// deste processo. Trancar apaga os dois. Cada alteração recifra o
// cofre inteiro com sal e IV novos e grava de forma atômica.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import {
  abrirCofre,
  cofreExiste,
  gravarCofre,
  novaNota,
  novoConteudo,
  resumir,
  validarNota,
  validarSenha,
  ErroCofre,
} from "./cofre.ts";
import type { ConteudoCofre } from "./cofre.ts";
import { executarDemo } from "./demo.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 4720;
export const ARQUIVO_PADRAO = "cofre-472.json";
const LIMITE_CORPO = 512 * 1024;

export interface OpcoesServidor {
  arquivo?: string;
  agora?: () => string;
}

interface Estado {
  arquivo: string;
  senha: string | null;
  conteudo: ConteudoCofre | null;
  agora: () => string;
}

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
  });
  res.end(corpo);
}

function erroJson(res: ServerResponse, status: number, mensagem: string): void {
  responderJson(res, status, { ok: false, erro: mensagem });
}

async function lerJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const pedacos: Buffer[] = [];
  let total = 0;
  for await (const pedaco of req) {
    const buffer = pedaco as Buffer;
    total += buffer.length;
    if (total > LIMITE_CORPO) throw new ErroCofre("corpo da requisição grande demais");
    pedacos.push(buffer);
  }
  const texto = Buffer.concat(pedacos).toString("utf8").trim();
  if (!texto) return {};
  try {
    const dados = JSON.parse(texto) as unknown;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
      throw new ErroCofre("o corpo precisa ser um objeto JSON");
    }
    return dados as Record<string, unknown>;
  } catch (erro) {
    if (erro instanceof ErroCofre) throw erro;
    throw new ErroCofre("JSON inválido no corpo da requisição");
  }
}

function exigirAberto(estado: Estado): { senha: string; conteudo: ConteudoCofre } {
  if (!estado.senha || !estado.conteudo) {
    throw new ErroCofre("o diário está trancado — desbloqueie com a senha-mestra");
  }
  return { senha: estado.senha, conteudo: estado.conteudo };
}

function persistir(estado: Estado): void {
  const { senha, conteudo } = exigirAberto(estado);
  gravarCofre(estado.arquivo, conteudo, senha);
}

const ROTAS: Record<string, string[]> = {
  "/": ["GET"],
  "/api/saude": ["GET"],
  "/api/estado": ["GET"],
  "/api/demo": ["GET"],
  "/api/criar": ["POST"],
  "/api/desbloquear": ["POST"],
  "/api/trancar": ["POST"],
  "/api/notas": ["GET", "POST"],
};

export function criarServidor(opcoes: OpcoesServidor = {}): Server {
  const estado: Estado = {
    arquivo: opcoes.arquivo ?? ARQUIVO_PADRAO,
    senha: null,
    conteudo: null,
    agora: opcoes.agora ?? (() => new Date().toISOString()),
  };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const caminho = url.pathname;
      const metodo = req.method ?? "GET";
      const notaMatch = caminho.match(/^\/api\/notas\/([^/]+)$/);
      const metodos = notaMatch ? ["GET", "PUT", "DELETE"] : ROTAS[caminho];
      if (!metodos) return erroJson(res, 404, `rota não encontrada: ${caminho}`);
      if (!metodos.includes(metodo)) {
        res.setHeader("allow", metodos.join(", "));
        return erroJson(res, 405, `método ${metodo} não permitido em ${caminho}`);
      }

      if (caminho === "/") {
        const html = paginaHtml();
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(html),
          "cache-control": "no-store",
        });
        return res.end(html);
      }
      if (caminho === "/api/saude") {
        return responderJson(res, 200, { ok: true, agente: "ara472-cofre-de-notas", porta: PORTA_PADRAO });
      }
      if (caminho === "/api/estado") {
        return responderJson(res, 200, {
          ok: true,
          existe: cofreExiste(estado.arquivo),
          desbloqueado: estado.conteudo !== null,
          notas: estado.conteudo ? estado.conteudo.notas.length : null,
        });
      }
      if (caminho === "/api/demo") {
        const demo = executarDemo();
        return responderJson(res, 200, {
          ok: true,
          senhaDemo: demo.senhaDemo,
          resumo: demo.resumo,
          titulos: demo.titulos,
          bytesTextoClaro: demo.bytesTextoClaro,
          bytesCifrados: demo.bytesCifrados,
          bytesEnvelope: demo.bytesEnvelope,
          sha256Envelope: demo.sha256Envelope,
          vazamentos: demo.vazamentos.length,
          senhaErradaRecusada: demo.senhaErradaRecusada,
          idaEVoltaOk: demo.idaEVoltaOk,
        });
      }
      if (caminho === "/api/criar") {
        const corpo = await lerJson(req);
        if (cofreExiste(estado.arquivo)) {
          throw new ErroCofre("já existe um cofre neste arquivo — desbloqueie em vez de criar");
        }
        const senha = validarSenha(corpo.senha);
        estado.senha = senha;
        estado.conteudo = novoConteudo(estado.agora());
        persistir(estado);
        return responderJson(res, 200, { ok: true, criado: true, notas: 0 });
      }
      if (caminho === "/api/desbloquear") {
        const corpo = await lerJson(req);
        const senha = validarSenha(corpo.senha);
        const conteudo = abrirCofre(estado.arquivo, senha); // senha errada => ErroCofre => 400
        estado.senha = senha;
        estado.conteudo = conteudo;
        return responderJson(res, 200, {
          ok: true,
          desbloqueado: true,
          resumo: resumir(conteudo),
        });
      }
      if (caminho === "/api/trancar") {
        await lerJson(req);
        estado.senha = null;
        estado.conteudo = null;
        return responderJson(res, 200, { ok: true, desbloqueado: false });
      }
      if (caminho === "/api/notas" && metodo === "GET") {
        const { conteudo } = exigirAberto(estado);
        return responderJson(res, 200, { ok: true, notas: conteudo.notas, resumo: resumir(conteudo) });
      }
      if (caminho === "/api/notas" && metodo === "POST") {
        const { conteudo } = exigirAberto(estado);
        const corpo = await lerJson(req);
        const nota = novaNota(corpo, estado.agora());
        conteudo.notas.unshift(nota);
        persistir(estado);
        return responderJson(res, 200, { ok: true, nota });
      }
      if (notaMatch) {
        const { conteudo } = exigirAberto(estado);
        const id = decodeURIComponent(notaMatch[1]);
        const indice = conteudo.notas.findIndex((n) => n.id === id);
        if (indice < 0) return erroJson(res, 404, `nota não encontrada: ${id}`);
        if (metodo === "GET") return responderJson(res, 200, { ok: true, nota: conteudo.notas[indice] });
        if (metodo === "DELETE") {
          const [removida] = conteudo.notas.splice(indice, 1);
          persistir(estado);
          return responderJson(res, 200, { ok: true, removida: removida.id, notas: conteudo.notas.length });
        }
        const corpo = await lerJson(req);
        const dados = validarNota(corpo);
        const atualizada = {
          ...conteudo.notas[indice],
          ...dados,
          atualizadaEm: estado.agora(),
        };
        conteudo.notas[indice] = atualizada;
        persistir(estado);
        return responderJson(res, 200, { ok: true, nota: atualizada });
      }
      return erroJson(res, 404, `rota não encontrada: ${caminho}`);
    } catch (erro) {
      if (erro instanceof ErroCofre) return erroJson(res, 400, erro.message);
      return erroJson(res, 400, erro instanceof Error ? erro.message : "erro inesperado");
    }
  });
}

export function servir(porta = PORTA_PADRAO, arquivo = ARQUIVO_PADRAO): Server {
  const servidor = criarServidor({ arquivo });
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 472 · Cofre de Notas — diário em http://127.0.0.1:${porta}/`);
    console.log(`Arquivo do cofre: ${arquivo} (só texto cifrado vai ao disco)`);
    console.log("Ctrl+C tranca e encerra.");
  });
  return servidor;
}
