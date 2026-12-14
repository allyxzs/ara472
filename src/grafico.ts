// grafico.ts — SVG determinístico do ARA 472: caracteres por nota da
// demo, desenhado como lombadas de diários numa prateleira com a fita
// marcadora vermelha. Gerado pelo próprio código; o CI confere byte a
// byte contra assets/grafico.svg.

import { CONTEUDO_DEMO } from "./demo.ts";

function escapar(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const CORES = ["#5b3a29", "#315c46", "#6e2f35", "#2f4a63"];

export function gerarGrafico(): string {
  const notas = CONTEUDO_DEMO.notas.map((nota) => ({
    titulo: nota.titulo,
    caracteres: nota.titulo.length + nota.corpo.length,
  }));
  const maximo = Math.max(...notas.map((n) => n.caracteres));
  const largura = 820;
  const altura = 360;
  const base = 300;
  const topoUtil = 90;
  const larguraBarra = 110;
  const passo = 170;
  const x0 = 95;

  const barras = notas
    .map((nota, i) => {
      const h = Math.round(((base - topoUtil) * nota.caracteres) / maximo);
      const x = x0 + i * passo;
      const y = base - h;
      const cor = CORES[i % CORES.length];
      return [
        `  <g>`,
        `    <rect x="${x}" y="${y}" width="${larguraBarra}" height="${h}" rx="6" fill="${cor}"/>`,
        `    <rect x="${x + 10}" y="${y + 10}" width="${larguraBarra - 20}" height="${Math.max(h - 20, 4)}" rx="4" fill="none" stroke="#d9b878" stroke-width="1.5" stroke-dasharray="5 4"/>`,
        `    <rect x="${x + larguraBarra - 26}" y="${y}" width="10" height="${Math.min(h + 26, base - y + 26)}" fill="#a83232"/>`,
        `    <circle cx="${x + larguraBarra / 2}" cy="${y + 34}" r="13" fill="#c9a24b" stroke="#8a6d2a" stroke-width="2"/>`,
        `    <circle cx="${x + larguraBarra / 2}" cy="${y + 31}" r="4" fill="#4a3419"/>`,
        `    <rect x="${x + larguraBarra / 2 - 2.5}" y="${y + 33}" width="5" height="8" rx="2" fill="#4a3419"/>`,
        `    <text x="${x + larguraBarra / 2}" y="${y - 12}" text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="bold" fill="#3a2a1a">${nota.caracteres}</text>`,
        `    <text x="${x + larguraBarra / 2}" y="${base + 26}" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#3a2a1a">${escapar(nota.titulo)}</text>`,
        `  </g>`,
      ].join("\n");
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Caracteres por nota da demonstração do ARA 472">
  <rect width="${largura}" height="${altura}" fill="#f3e9d2"/>
  <text x="40" y="44" font-family="Georgia, serif" font-size="26" font-weight="bold" fill="#3a2a1a">ARA 472 · Cofre de Notas</text>
  <text x="40" y="70" font-family="Georgia, serif" font-size="16" fill="#6b5236">Caracteres (título + corpo) de cada nota fictícia da demo — todas cifradas no envelope</text>
${barras}
  <rect x="40" y="${base}" width="${largura - 80}" height="10" rx="3" fill="#7a5a38"/>
  <rect x="40" y="${base + 10}" width="${largura - 80}" height="4" fill="#5d4227"/>
</svg>
`;
}
