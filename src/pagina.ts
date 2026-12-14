// pagina.ts — a interface-objeto do ARA 472: um diário de capa dura
// sobre a mesa, com costura dourada, cantoneiras de latão, elástico,
// fita marcadora vermelha saindo por baixo e um cadeado de latão na
// capa. Trancado, você vê a capa; com a senha-mestra, o diário abre
// nas páginas pautadas. Sem CDN, sem fontes externas: só CSS/SVG à mão.

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 472 · Cofre de Notas — diário de capa dura com cadeado</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; padding: 28px 16px 40px;
    font-family: Georgia, "Times New Roman", serif; color: #3a2a1a;
    background:
      repeating-linear-gradient(93deg, rgba(0,0,0,.05) 0 2px, transparent 2px 90px),
      linear-gradient(160deg, #8a6844, #6f5133 55%, #5d4227);
  }
  .mesa { max-width: 920px; margin: 0 auto; }
  header { text-align: center; color: #f3e9d2; margin-bottom: 18px; text-shadow: 0 1px 2px rgba(0,0,0,.45); }
  header h1 { margin: 0; font-size: 30px; letter-spacing: .04em; }
  header p { margin: 4px 0 0; font-style: italic; color: #e6d3ab; }
  /* ---------- o diário fechado: capa dura ---------- */
  .diario {
    position: relative; margin: 0 auto; max-width: 560px; min-height: 560px;
    border-radius: 10px 18px 18px 10px; padding: 44px 52px 56px 84px;
    background:
      radial-gradient(ellipse at 30% 20%, rgba(255,235,200,.14), transparent 55%),
      repeating-linear-gradient(45deg, rgba(0,0,0,.06) 0 3px, transparent 3px 7px),
      linear-gradient(150deg, #5d4030, #4a2f22 60%, #3c261b);
    box-shadow: 14px 18px 34px rgba(0,0,0,.5), inset 0 0 0 2px rgba(0,0,0,.35);
    color: #f3e9d2;
  }
  .diario::before { /* lombada */
    content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 46px;
    border-radius: 10px 0 0 10px;
    background: linear-gradient(90deg, #2e1c12, #54382a 45%, #3a261b 80%, rgba(0,0,0,.5));
  }
  .diario::after { /* fita marcadora saindo por baixo */
    content: ""; position: absolute; right: 74px; bottom: -52px; width: 26px; height: 120px;
    background: linear-gradient(90deg, #8f2626, #b03a3a 50%, #8f2626);
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
    box-shadow: 3px 4px 8px rgba(0,0,0,.35); z-index: -1;
  }
  .costura {
    position: absolute; inset: 20px 20px 20px 62px; border: 2px dashed rgba(217,184,120,.75);
    border-radius: 8px 14px 14px 8px; pointer-events: none;
  }
  .cantoneira { position: absolute; width: 34px; height: 34px; background: linear-gradient(135deg, #e3c478, #a8823c); }
  .cantoneira.tl { top: 0; left: 46px; clip-path: polygon(0 0, 100% 0, 0 100%); border-radius: 6px 0 0 0; }
  .cantoneira.tr { top: 0; right: 0; clip-path: polygon(0 0, 100% 0, 100% 100%); border-radius: 0 16px 0 0; }
  .cantoneira.bl { bottom: 0; left: 46px; clip-path: polygon(0 0, 100% 100%, 0 100%); }
  .cantoneira.br { bottom: 0; right: 0; clip-path: polygon(100% 0, 100% 100%, 0 100%); border-radius: 0 0 16px 0; }
  .elastico { position: absolute; top: 0; bottom: 0; right: 40px; width: 9px; background: #241811; box-shadow: 2px 0 4px rgba(0,0,0,.5); }
  .placa {
    text-align: center; border: 1.5px solid rgba(217,184,120,.8); border-radius: 6px;
    padding: 16px 12px 12px; margin-top: 26px; background: rgba(0,0,0,.16);
  }
  .placa .numero { font-size: 15px; letter-spacing: .35em; color: #d9b878; }
  .placa h2 { margin: 4px 0 2px; font-size: 34px; font-weight: normal; letter-spacing: .03em; }
  .placa p { margin: 0; font-style: italic; color: #e6d3ab; }
  .cadeado { display: block; margin: 26px auto 6px; }
  .cadeado .arco { transition: transform .5s ease; transform-origin: 38px 44px; }
  .diario.aberto .cadeado .arco { transform: rotate(-32deg); }
  form.abrir { text-align: center; margin-top: 10px; }
  form.abrir label { display: block; font-style: italic; color: #e6d3ab; margin-bottom: 8px; }
  input[type="password"], input[type="text"], textarea {
    font-family: inherit; font-size: 16px; color: #3a2a1a;
    background: #f7efdb; border: 1px solid #b99b62; border-radius: 4px; padding: 9px 12px;
  }
  form.abrir input { width: min(320px, 90%); text-align: center; letter-spacing: .12em; }
  button {
    font-family: inherit; font-size: 16px; cursor: pointer; border-radius: 4px;
    border: 1px solid #8a6d2a; padding: 9px 20px; color: #3a2a1a;
    background: linear-gradient(180deg, #e9d194, #c9a24b);
    box-shadow: 0 2px 0 #8a6d2a;
  }
  button:active { transform: translateY(1px); box-shadow: 0 1px 0 #8a6d2a; }
  button.discreto { background: #f7efdb; box-shadow: none; border-color: #b99b62; }
  button.perigo { background: linear-gradient(180deg, #d98a7a, #b0503c); border-color: #7e3524; color: #fff7ea; box-shadow: 0 2px 0 #7e3524; }
  form.abrir button { margin-top: 14px; }
  .aviso { min-height: 22px; text-align: center; font-style: italic; margin-top: 12px; color: #f0c9a0; }
  .aviso.erro { color: #ffb59d; }
  .rodape-capa { text-align: center; font-size: 13px; color: #cbb287; margin-top: 18px; line-height: 1.5; }
  /* ---------- o diário aberto: páginas pautadas ---------- */
  .paginas {
    display: none; position: relative; margin: 0 auto; max-width: 920px;
    background:
      linear-gradient(90deg, transparent 0, rgba(120,90,50,.28) 49.6%, rgba(120,90,50,.45) 50%, rgba(120,90,50,.28) 50.4%, transparent 100%),
      repeating-linear-gradient(180deg, transparent 0 27px, rgba(110,140,180,.35) 27px 28px),
      linear-gradient(180deg, #faf3df, #f3e9d2);
    border-radius: 6px 14px 14px 6px; padding: 30px 36px 40px;
    box-shadow: 14px 18px 34px rgba(0,0,0,.5), inset 0 0 0 2px rgba(122,90,56,.35);
  }
  .paginas::after { /* fita marcadora sobre a página */
    content: ""; position: absolute; right: 56px; top: -8px; width: 24px; height: 210px;
    background: linear-gradient(90deg, #8f2626, #b03a3a 50%, #8f2626);
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 92%, 0 100%);
    box-shadow: 3px 4px 8px rgba(0,0,0,.3);
  }
  .paginas.visivel { display: block; }
  .barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 16px; padding-right: 70px; }
  .barra h2 { margin: 0 auto 0 0; font-size: 24px; font-weight: normal; }
  .barra input[type="text"] { width: 210px; }
  .folhas { display: grid; grid-template-columns: 270px 1fr; gap: 28px; }
  @media (max-width: 700px) { .folhas { grid-template-columns: 1fr; } }
  .indice { list-style: none; margin: 0; padding: 0; }
  .indice li {
    padding: 8px 10px; border-bottom: 1px dotted #b99b62; cursor: pointer; border-radius: 3px;
  }
  .indice li:hover { background: rgba(201,162,75,.18); }
  .indice li.ativa { background: rgba(201,162,75,.32); }
  .indice .titulo { font-size: 17px; }
  .indice .meta { font-size: 12.5px; color: #7a5a38; font-style: italic; }
  .etiqueta {
    display: inline-block; font-size: 11.5px; border: 1px solid #b99b62; border-radius: 999px;
    padding: 0 8px; margin: 3px 4px 0 0; color: #6b5236; background: rgba(255,252,240,.7);
  }
  .editor label { display: block; font-style: italic; color: #6b5236; margin: 10px 0 4px; }
  .editor input[type="text"], .editor textarea { width: 100%; }
  .editor textarea { min-height: 240px; line-height: 28px; resize: vertical;
    background: repeating-linear-gradient(180deg, #fffdf4 0 27px, rgba(110,140,180,.4) 27px 28px); }
  .acoes { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
  .vazio { font-style: italic; color: #7a5a38; padding: 14px 4px; }
  footer { text-align: center; color: #e6d3ab; font-size: 13.5px; margin-top: 64px; line-height: 1.6; }
  footer code { background: rgba(0,0,0,.25); padding: 1px 6px; border-radius: 3px; }
</style>
</head>
<body>
<div class="mesa">
  <header>
    <h1>ARA 472 · Cofre de Notas</h1>
    <p>Escreva, tranque, respire. — um diário de capa dura com cadeado, só nesta máquina.</p>
  </header>

  <section class="diario" id="capa" aria-label="Capa do diário trancado">
    <div class="costura"></div>
    <div class="cantoneira tl"></div><div class="cantoneira tr"></div>
    <div class="cantoneira bl"></div><div class="cantoneira br"></div>
    <div class="elastico"></div>
    <div class="placa">
      <div class="numero">ARA · 472</div>
      <h2>Cofre de Notas</h2>
      <p>diário particular — não abrir sem a senha-mestra</p>
    </div>
    <svg class="cadeado" width="110" height="128" viewBox="0 0 110 128" role="img" aria-label="Cadeado de latão">
      <path class="arco" d="M32 58 V40 a23 23 0 0 1 46 0 V58" fill="none" stroke="#a8823c" stroke-width="11"/>
      <rect x="16" y="56" width="78" height="62" rx="9" fill="#c9a24b" stroke="#8a6d2a" stroke-width="3"/>
      <rect x="24" y="64" width="62" height="46" rx="6" fill="none" stroke="#8a6d2a" stroke-width="1.6" stroke-dasharray="5 4"/>
      <circle cx="55" cy="84" r="8" fill="#4a3419"/>
      <rect x="51" y="88" width="8" height="16" rx="3.5" fill="#4a3419"/>
    </svg>
    <form class="abrir" id="form-abrir">
      <label id="rotulo-senha" for="senha">Senha-mestra</label>
      <input type="password" id="senha" autocomplete="current-password" required>
      <br>
      <button type="submit" id="botao-abrir">Destrancar o diário</button>
      <div class="aviso" id="aviso" role="status"></div>
    </form>
    <p class="rodape-capa">AES-256-GCM com chave derivada por scrypt.<br>
    O arquivo no disco guarda só texto cifrado — nem os títulos aparecem.<br>
    Esqueceu a senha-mestra? Não há recuperação: é esse o ponto do cadeado.</p>
  </section>

  <section class="paginas" id="paginas" aria-label="Páginas do diário aberto">
    <div class="barra">
      <h2 id="titulo-paginas">Minhas notas</h2>
      <input type="text" id="busca" placeholder="Buscar nas páginas…">
      <button class="discreto" id="nova" type="button">Nova página</button>
      <button id="trancar" type="button">Trancar</button>
    </div>
    <div class="folhas">
      <div>
        <ul class="indice" id="indice"></ul>
        <p class="vazio" id="vazio" hidden>Nenhuma página ainda. Escreva a primeira ao lado.</p>
      </div>
      <form class="editor" id="editor">
        <label for="campo-titulo">Título da página</label>
        <input type="text" id="campo-titulo" maxlength="160" required>
        <label for="campo-tags">Tags (separadas por vírgula)</label>
        <input type="text" id="campo-tags" placeholder="casa, planos">
        <label for="campo-corpo">Texto</label>
        <textarea id="campo-corpo"></textarea>
        <div class="acoes">
          <button type="submit" id="guardar">Guardar e cifrar</button>
          <button class="perigo" type="button" id="apagar" hidden>Arrancar a página</button>
        </div>
        <div class="aviso" id="aviso-editor" role="status" style="color:#6b5236;text-align:left"></div>
      </form>
    </div>
  </section>

  <footer>
    Servindo só em <code>127.0.0.1:4720</code> · nada sai desta máquina ·
    a senha-mestra nunca é gravada em disco, só vive na memória enquanto o diário está aberto.
  </footer>
</div>

<script>
"use strict";
const $ = (id) => document.getElementById(id);
let existe = false;
let notas = [];
let ativaId = null;

async function api(caminho, opcoes) {
  const r = await fetch(caminho, Object.assign({ headers: { "content-type": "application/json" } }, opcoes || {}));
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || ("erro " + r.status));
  return dados;
}
function aviso(id, texto, erro) {
  const el = $(id);
  el.textContent = texto || "";
  el.className = "aviso" + (erro ? " erro" : "");
  if (id === "aviso-editor") el.style.color = erro ? "#a03a24" : "#6b5236";
}
async function estadoInicial() {
  try {
    const e = await api("/api/estado");
    existe = e.existe;
    if (e.desbloqueado) { await carregarNotas(); mostrarPaginas(); return; }
    if (!existe) {
      $("rotulo-senha").textContent = "Crie a senha-mestra do seu diário (mínimo 8 caracteres)";
      $("botao-abrir").textContent = "Criar o cofre e abrir";
      $("senha").autocomplete = "new-password";
    }
  } catch (erro) { aviso("aviso", erro.message, true); }
}
function mostrarPaginas() {
  $("capa").classList.add("aberto");
  $("capa").style.display = "none";
  $("paginas").classList.add("visivel");
}
function mostrarCapa() {
  $("paginas").classList.remove("visivel");
  $("capa").style.display = "";
  $("capa").classList.remove("aberto");
  $("senha").value = "";
  notas = []; ativaId = null;
}
async function carregarNotas() {
  const dados = await api("/api/notas");
  notas = dados.notas;
  desenharIndice();
}
function desenharIndice() {
  const termo = $("busca").value.trim().toLowerCase();
  const visiveis = notas.filter((n) =>
    !termo || (n.titulo + " " + n.corpo + " " + n.tags.join(" ")).toLowerCase().includes(termo));
  $("titulo-paginas").textContent = "Minhas notas (" + notas.length + ")";
  $("vazio").hidden = visiveis.length > 0;
  $("indice").innerHTML = "";
  for (const nota of visiveis) {
    const li = document.createElement("li");
    if (nota.id === ativaId) li.className = "ativa";
    const titulo = document.createElement("div");
    titulo.className = "titulo"; titulo.textContent = nota.titulo;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = nota.corpo.length + " caracteres · " + nota.atualizadaEm.slice(0, 10);
    li.append(titulo, meta);
    for (const tag of nota.tags) {
      const s = document.createElement("span");
      s.className = "etiqueta"; s.textContent = tag;
      li.append(s);
    }
    li.addEventListener("click", () => abrirNota(nota));
    $("indice").append(li);
  }
}
function abrirNota(nota) {
  ativaId = nota.id;
  $("campo-titulo").value = nota.titulo;
  $("campo-tags").value = nota.tags.join(", ");
  $("campo-corpo").value = nota.corpo;
  $("apagar").hidden = false;
  aviso("aviso-editor", "");
  desenharIndice();
}
function paginaNova() {
  ativaId = null;
  $("campo-titulo").value = "";
  $("campo-tags").value = "";
  $("campo-corpo").value = "";
  $("apagar").hidden = true;
  desenharIndice();
  $("campo-titulo").focus();
}
$("form-abrir").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const senha = $("senha").value;
  try {
    await api(existe ? "/api/desbloquear" : "/api/criar", {
      method: "POST", body: JSON.stringify({ senha }),
    });
    existe = true;
    aviso("aviso", "");
    await carregarNotas();
    mostrarPaginas();
    if (notas.length) abrirNota(notas[0]); else paginaNova();
  } catch (erro) { aviso("aviso", erro.message, true); }
});
$("trancar").addEventListener("click", async () => {
  try { await api("/api/trancar", { method: "POST", body: "{}" }); } catch (e) { /* capa mesmo assim */ }
  mostrarCapa();
  estadoInicial();
});
$("nova").addEventListener("click", paginaNova);
$("busca").addEventListener("input", desenharIndice);
$("editor").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const corpo = {
    titulo: $("campo-titulo").value,
    tags: $("campo-tags").value,
    corpo: $("campo-corpo").value,
  };
  try {
    const dados = ativaId
      ? await api("/api/notas/" + encodeURIComponent(ativaId), { method: "PUT", body: JSON.stringify(corpo) })
      : await api("/api/notas", { method: "POST", body: JSON.stringify(corpo) });
    await carregarNotas();
    abrirNota(dados.nota);
    aviso("aviso-editor", "Página guardada e cifrada no disco.");
  } catch (erro) { aviso("aviso-editor", erro.message, true); }
});
$("apagar").addEventListener("click", async () => {
  if (!ativaId || !confirm("Arrancar esta página do diário? Não há como desfazer.")) return;
  try {
    await api("/api/notas/" + encodeURIComponent(ativaId), { method: "DELETE" });
    await carregarNotas();
    paginaNova();
    aviso("aviso-editor", "Página arrancada e cofre recifrado.");
  } catch (erro) { aviso("aviso-editor", erro.message, true); }
});
estadoInicial();
</script>
</body>
</html>
`;
}
