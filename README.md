# ARA 472 · Cofre de Notas

![Demonstração do ARA 472 Cofre de Notas: o cadeado de latão abre e o diário revela as páginas pautadas](assets/demo.gif)

![Logo do ARA 472 Cofre de Notas](assets/logo.svg)

**Escreva, tranque, respire.**

O Cofre de Notas é um diário de notas cifrado que mora só na sua
máquina: você cria uma senha-mestra, escreve nas páginas pautadas e,
ao trancar, tudo volta a ser um arquivo local com **só texto
cifrado** — nem os títulos, nem as tags, nem um trecho do corpo
aparecem legíveis no disco. Sem conta, sem nuvem, sem sincronização
misteriosa: a chave nasce da sua senha e não sai da memória enquanto
o diário está aberto.

Faz parte da família ARA 4xx, ferramentas de dev locais e privadas,
cada número um agente especialista que roda na sua máquina.

![Print do diário aberto com os valores da demo](assets/print.png)

![Gráfico de caracteres por nota da demo](assets/grafico.svg)

## Como o cadeado funciona

```
senha-mestra ──scrypt(N=16384, r=8, p=1, sal de 16 bytes)──▶ chave de 32 bytes
notas (JSON) ──AES-256-GCM(IV de 12 bytes, tag de 16)──────▶ texto cifrado
```

- O arquivo do cofre (`cofre-472.json`) é um envelope JSON com apenas
  metadados da cifra — parâmetros do scrypt, sal, IV, tag — e os
  dados cifrados em base64. Títulos, corpos e tags vivem **dentro**
  do texto cifrado.
- Cada gravação usa sal e IV novos (`randomBytes`), grava de forma
  atômica (temporário + rename) e com permissão `0600`.
- Senha errada ou um único byte adulterado fazem a tag de
  autenticação do GCM falhar: nada é entregue, nem parcialmente.
- A senha-mestra nunca é gravada em disco. No servidor, ela e as
  notas decifradas vivem só na memória do processo; **Trancar**
  apaga as duas coisas.
- Parâmetros de derivação vindos do arquivo têm teto: um envelope
  hostil não consegue pedir um scrypt gigante para travar a abertura.

## A demonstração (valores reais)

`./bin/ara472 demo` cifra quatro notas fictícias com a senha pública
de demonstração `demonstracao-472`, confere o envelope, decifra de
volta e tenta a senha errada. Nenhum cofre real é lido ou gravado, e
a saída é determinística (sal e IV fixos só na demo), igual em
qualquer máquina e dentro de um clone git:

- **4 notas** — *Plano da horta* (157 caracteres), *Ideia para o
  conto* (155), *Lista de presentes* (147) e *Diário de bordo*
  (129) — **588 caracteres** de título+corpo, **6 tags distintas**
  (`planos` aparece em 2 notas).
- Texto claro de **1249 bytes** → cifrado de **1249 bytes** (o GCM é
  cifra de fluxo) → envelope gravável de **1971 bytes**.
- SHA-256 do envelope da demo:
  `ce140c74b53b6bee377fdfc48b2363d99ff17813554d204de6a5b9e62fa584a2`
- **0 trechos** legíveis vazando no envelope — nem `girassol-472`, a
  palavra combinada escondida na primeira nota.
- Ida e volta idêntica; senha errada recusada pela tag do GCM.

O envelope da demo também está em
[`exemplo/cofre-demo.json`](exemplo/cofre-demo.json), conferido byte
a byte no CI. Ele abre com a senha pública acima — é material de
demonstração, não guarde nada seu nele.

## Como rodar

Requer Node 22 ou mais novo (o TypeScript roda com o type stripping
nativo do Node; zero dependências, sem etapa de build).

```sh
./bin/ara472 demo             # demonstração com notas fictícias
./bin/ara472 demo --json      # a mesma demo em JSON
./bin/ara472 serve            # diário web em http://127.0.0.1:4720/
./bin/ara472 grafico          # imprime assets/grafico.svg
./bin/ara472 help             # ajuda completa
make test                     # 27 testes (node --test)
make check                    # testes + gráfico byte a byte + demo
```

Na primeira visita ao diário web, você cria a senha-mestra (mínimo
de 8 caracteres — prefira uma frase longa que só você sabe). Nas
seguintes, a capa trancada pede a senha para destrancar. O arquivo
padrão é `cofre-472.json` na pasta atual; troque com
`serve --arquivo caminho` ou a variável `ARA472_ARQUIVO`, e a porta
com `serve --porta 4720` (o servidor escuta **só** em `127.0.0.1`).

### Cofre real pelo terminal

A senha vem da variável `ARA472_SENHA`, nunca de argumento, para não
parar no histórico do shell nem na lista de processos:

```sh
export ARA472_SENHA='minha frase secreta comprida'
./bin/ara472 criar
./bin/ara472 adicionar "Plano da horta" "Tomate cereja no fundo." casa,planos
./bin/ara472 listar
./bin/ara472 ver <id>
./bin/ara472 remover <id>
```

## O diário web

`./bin/ara472 serve` abre um diário de capa dura sobre a mesa de
madeira: couro marrom com costura dourada, cantoneiras de latão,
elástico preto, fita marcadora vermelha saindo por baixo e o cadeado
de latão no meio da capa. Com a senha certa, o arco do cadeado gira
e o diário abre nas páginas pautadas — índice à esquerda com tags,
editor à direita sobre as linhas, busca nas páginas, botão de
trancar sempre à vista. Sem CDN e sem fontes externas: a página
funciona 100% offline.

API JSON (tudo em `127.0.0.1`, respostas `200`/`400`/`404`/`405`):

| Rota | Método | Resposta |
| --- | --- | --- |
| `/` | GET | a página do diário |
| `/api/saude` | GET | `{ "ok": true, "agente": "ara472-cofre-de-notas", "porta": 4720 }` |
| `/api/estado` | GET | se o cofre existe, se está desbloqueado e quantas notas |
| `/api/demo` | GET | resumo da demonstração determinística |
| `/api/criar` | POST | `{ "senha": "…" }` cria o cofre (400 se já existir) |
| `/api/desbloquear` | POST | `{ "senha": "…" }` destranca (400 se a senha estiver errada) |
| `/api/trancar` | POST | apaga senha e notas da memória |
| `/api/notas` | GET | lista as notas (400 se trancado) |
| `/api/notas` | POST | `{ "titulo", "corpo", "tags" }` guarda e cifra |
| `/api/notas/:id` | GET | uma nota (404 se não existir) |
| `/api/notas/:id` | PUT | edita e recifra |
| `/api/notas/:id` | DELETE | arranca a página e recifra |

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
```

27 testes cobrem o que importa num cofre: round-trip
cifrar/decifrar idêntico, sal e IV novos a cada gravação, **senha
errada recusada**, byte adulterado detectado, arquivo no disco sem
título/corpo/tag/senha em texto claro (e com modo `0600`), teto para
parâmetros de scrypt hostis, valores-âncora e determinismo da demo,
gráfico e envelope de exemplo byte a byte, o fluxo completo da API
(criar → escrever → trancar → senha errada → destrancar → apagar,
com 400/404/405) e a CLI de verdade em pasta temporária.

## Estrutura

```
bin/ara472               lançador (Node 22+, sem build)
src/cofre.ts             scrypt + AES-256-GCM, envelope, gravação atômica
src/demo.ts              notas fictícias e demonstração determinística
src/grafico.ts           SVG determinístico (lombadas na prateleira)
src/pagina.ts            o diário de capa dura (HTML/CSS/JS à mão)
src/servidor.ts          HTTP só em 127.0.0.1:4720 + API JSON
src/main.ts              CLI: demo, serve, grafico, help, cofre real
tests/                   cofre, demo, servidor e CLI (node --test)
tools/gerar_assets.py    demo.gif e print.png 820×460 (PIL)
assets/                  logo.svg, grafico.svg, demo.gif, print.png
exemplo/cofre-demo.json  envelope da demo (senha pública)
```

## Limitações honestas

- **Senha esquecida não tem recuperação.** Não há "esqueci minha
  senha", chave de emergência nem backdoor — se a senha-mestra se
  perder, as notas se perdem com ela. Guarde a frase num lugar
  seguro, fora deste arquivo.
- A força do cofre é a força da senha: o scrypt encarece cada
  tentativa, mas uma senha fraca continua fraca. Use uma frase
  longa e única.
- Com o diário **desbloqueado**, as notas existem em texto claro na
  memória do processo e na tela — tranque ao sair da frente do
  computador. Quem tem acesso à sua sessão aberta tem acesso ao
  diário aberto.
- É um cofre de um arquivo só, sem sincronização, sem compartilhamento
  e sem histórico de versões. Backup é copiar o `cofre-472.json`
  (cifrado) para onde você confia; ele continua trancado sem a senha.
- O tamanho do envelope revela aproximadamente quanto texto há
  dentro (a cifra de fluxo preserva o comprimento). Os metadados do
  arquivo (data de modificação) também são visíveis para quem vê o
  disco.
- Sem proteção contra keylogger, tela fotografada ou máquina já
  comprometida: o cadeado protege o arquivo em repouso, não o
  ambiente inteiro.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
