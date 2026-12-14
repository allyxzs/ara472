# Changelog

## 1.0.0 — 2026-12-14

- Lançamento do ARA 472 Cofre de Notas: diário de notas cifrado
  localmente, em TypeScript (Node 22+, só stdlib, zero dependências).
- Cifra AES-256-GCM com chave derivada da senha-mestra por scrypt
  (N=16384, r=8, p=1, sal de 16 bytes); arquivo local só com texto
  cifrado — títulos, corpos e tags nunca vão ao disco em texto claro.
- Interface-objeto: diário de capa dura com cadeado de latão, costura
  dourada, cantoneiras, elástico e fita marcadora vermelha; páginas
  pautadas ao destrancar. Servidor só em `127.0.0.1:4720`.
- CLI com `demo` determinística (notas fictícias, senha pública
  `demonstracao-472`), `serve`, `grafico`, `help` e o cofre real pelo
  terminal (`criar`, `adicionar`, `listar`, `ver`, `remover`, com a
  senha na variável `ARA472_SENHA`).
- API JSON com 200/400/404/405; senha errada recusada pela tag do GCM.
