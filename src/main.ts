// main.ts — CLI do ARA 472 Cofre de Notas.
//
//   bin/ara472 demo [--json] [--cofre caminho]  demonstração determinística
//   bin/ara472 serve [--porta 4720] [--arquivo caminho]
//   bin/ara472 grafico [arquivo]                SVG determinístico
//   bin/ara472 criar|listar|ver|adicionar|remover   cofre real via terminal
//   bin/ara472 help                             esta ajuda
//
// A senha-mestra do cofre real vem da variável ARA472_SENHA (nunca de
// argumento, para não parar no histórico do shell nem na lista de
// processos). Tudo local: nenhum byte sai desta máquina.

import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  abrirCofre,
  cofreExiste,
  gravarCofre,
  novaNota,
  novoConteudo,
  resumir,
  serializarEnvelope,
  validarSenha,
  ErroCofre,
} from "./cofre.ts";
import { executarDemo, relatorioDemo } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, ARQUIVO_PADRAO, PORTA_PADRAO } from "./servidor.ts";

export const VERSAO = "1.0.0";

const AJUDA = `ARA 472 · Cofre de Notas ${VERSAO}
Escreva, tranque, respire.

Diário de notas cifrado localmente (TypeScript no Node 22+, zero
dependências): AES-256-GCM com chave derivada da senha-mestra por
scrypt. O arquivo no disco guarda só texto cifrado — nem os títulos.

Uso:
  ./bin/ara472 demo                 demonstração com notas fictícias
  ./bin/ara472 demo --json          a mesma demo em JSON
  ./bin/ara472 demo --cofre arq     grava o envelope da demo em arq
  ./bin/ara472 serve                diário web em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara472 serve --porta 4720 --arquivo cofre-472.json
  ./bin/ara472 grafico              imprime assets/grafico.svg
  ./bin/ara472 grafico arq.svg      grava o gráfico em arq.svg
  ./bin/ara472 help                 esta ajuda

Cofre real pelo terminal (senha na variável ARA472_SENHA):
  ARA472_SENHA='minha-senha' ./bin/ara472 criar
  ARA472_SENHA='minha-senha' ./bin/ara472 adicionar "Título" "Texto" tag1,tag2
  ARA472_SENHA='minha-senha' ./bin/ara472 listar
  ARA472_SENHA='minha-senha' ./bin/ara472 ver <id>
  ARA472_SENHA='minha-senha' ./bin/ara472 remover <id>

Arquivo padrão do cofre: ${ARQUIVO_PADRAO} (ou ARA472_ARQUIVO).
Senha esquecida não tem recuperação — é esse o ponto do cadeado.
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function arquivoCofre(args: string[]): string {
  return opcao(args, "--arquivo") ?? process.env.ARA472_ARQUIVO ?? ARQUIVO_PADRAO;
}

function senhaDoAmbiente(): string {
  const senha = process.env.ARA472_SENHA;
  if (!senha) {
    throw new ErroCofre("defina ARA472_SENHA com a senha-mestra (ela não vai como argumento)");
  }
  return validarSenha(senha);
}

export function executar(argv: string[]): number {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "versao":
        console.log(`ara472-cofre-de-notas ${VERSAO}`);
        return 0;
      case "demo": {
        const resultado = executarDemo();
        const destino = opcao(args, "--cofre");
        if (destino) {
          writeFileSync(destino, serializarEnvelope(resultado.envelope), { mode: 0o600 });
          console.log(`Envelope da demo gravado em ${destino} (senha pública: ${resultado.senhaDemo})`);
        }
        if (args.includes("--json")) {
          const { envelope, ...publico } = resultado;
          void envelope;
          console.log(JSON.stringify(publico, null, 2));
        } else if (!destino) {
          process.stdout.write(relatorioDemo(resultado));
        }
        return resultado.vazamentos.length === 0 && resultado.idaEVoltaOk && resultado.senhaErradaRecusada
          ? 0
          : 1;
      }
      case "grafico": {
        const svg = gerarGrafico();
        const destino = args.find((a) => !a.startsWith("--"));
        if (destino) {
          writeFileSync(destino, svg);
          console.log(`Gráfico gravado em ${destino}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve": {
        const porta = Number(opcao(args, "--porta") ?? PORTA_PADRAO);
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          throw new ErroCofre(`porta inválida: ${opcao(args, "--porta")}`);
        }
        servir(porta, arquivoCofre(args));
        return 0;
      }
      case "criar": {
        const arquivo = arquivoCofre(args);
        if (cofreExiste(arquivo)) throw new ErroCofre(`já existe um cofre em ${arquivo}`);
        gravarCofre(arquivo, novoConteudo(new Date().toISOString()), senhaDoAmbiente());
        console.log(`Cofre criado em ${arquivo} — vazio, cifrado, só seu.`);
        return 0;
      }
      case "adicionar": {
        const [titulo, corpo, tags] = args.filter((a) => !a.startsWith("--"));
        if (!titulo) throw new ErroCofre('uso: adicionar "Título" "Texto" [tag1,tag2]');
        const arquivo = arquivoCofre(args);
        const senha = senhaDoAmbiente();
        const conteudo = abrirCofre(arquivo, senha);
        const nota = novaNota({ titulo, corpo: corpo ?? "", tags }, new Date().toISOString());
        conteudo.notas.unshift(nota);
        gravarCofre(arquivo, conteudo, senha);
        console.log(`Nota guardada e cifrada: ${nota.id} · ${nota.titulo}`);
        return 0;
      }
      case "listar": {
        const conteudo = abrirCofre(arquivoCofre(args), senhaDoAmbiente());
        const resumo = resumir(conteudo);
        console.log(`${resumo.notas} nota(s) · ${resumo.caracteres} caracteres · ${resumo.tagsDistintas} tag(s)`);
        for (const nota of conteudo.notas) {
          console.log(`  ${nota.id}  ${nota.titulo}${nota.tags.length ? `  [${nota.tags.join(", ")}]` : ""}`);
        }
        return 0;
      }
      case "ver": {
        const id = args.find((a) => !a.startsWith("--"));
        if (!id) throw new ErroCofre("uso: ver <id>");
        const conteudo = abrirCofre(arquivoCofre(args), senhaDoAmbiente());
        const nota = conteudo.notas.find((n) => n.id === id);
        if (!nota) throw new ErroCofre(`nota não encontrada: ${id}`);
        console.log(`# ${nota.titulo}\n`);
        console.log(nota.corpo);
        if (nota.tags.length) console.log(`\nTags: ${nota.tags.join(", ")}`);
        return 0;
      }
      case "remover": {
        const id = args.find((a) => !a.startsWith("--"));
        if (!id) throw new ErroCofre("uso: remover <id>");
        const arquivo = arquivoCofre(args);
        const senha = senhaDoAmbiente();
        const conteudo = abrirCofre(arquivo, senha);
        const antes = conteudo.notas.length;
        conteudo.notas = conteudo.notas.filter((n) => n.id !== id);
        if (conteudo.notas.length === antes) throw new ErroCofre(`nota não encontrada: ${id}`);
        gravarCofre(arquivo, conteudo, senha);
        console.log(`Nota ${id} removida e cofre recifrado.`);
        return 0;
      }
      default:
        console.error(`Comando desconhecido: ${comando}\n`);
        console.error(AJUDA);
        return 2;
    }
  } catch (erro) {
    console.error(`Erro: ${erro instanceof Error ? erro.message : String(erro)}`);
    return 1;
  }
}

const executadoDireto =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  process.exitCode = executar(process.argv.slice(2));
}
