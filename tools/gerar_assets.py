#!/usr/bin/env python3
"""Gera assets/demo.gif e assets/print.png (820x460) do ARA 472.

A cena é o diário de capa dura sobre a mesa de madeira, desenhado com
PIL a partir dos valores reais da demo (lidos de `bin/ara472 demo
--json`): o cadeado de latão abre, a capa desliza e as páginas
pautadas aparecem com os títulos das notas fictícias, a fita
marcadora vermelha por cima.
"""

import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
LARGURA, ALTURA = 820, 460

MADEIRA = (122, 90, 56)
MADEIRA_ESCURA = (95, 67, 39)
COURO = (74, 47, 34)
COURO_ESCURO = (51, 32, 15)
DOURADO = (217, 184, 120)
LATAO = (201, 162, 75)
LATAO_ESCURO = (138, 109, 42)
PAPEL = (250, 243, 223)
PAPEL_SOMBRA = (243, 233, 210)
TINTA = (58, 42, 26)
FITA = (168, 50, 50)
FITA_ESCURA = (143, 38, 38)
PAUTA = (170, 190, 215)


def fonte(tamanho: int, negrito: bool = False, italico: bool = False) -> ImageFont.FreeTypeFont:
    if negrito:
        nome = "DejaVuSerif-Bold.ttf"
    elif italico:
        nome = "DejaVuSerif-Italic.ttf"
    else:
        nome = "DejaVuSerif.ttf"
    caminho = Path("/usr/share/fonts/truetype/dejavu") / nome
    if caminho.exists():
        return ImageFont.truetype(str(caminho), tamanho)
    return ImageFont.load_default()


def valores_demo() -> dict:
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara472"), "demo", "--json"],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(saida.stdout)


def mesa(d: ImageDraw.ImageDraw) -> None:
    d.rectangle([0, 0, LARGURA, ALTURA], fill=MADEIRA)
    for y in range(0, ALTURA, 92):
        d.line([(0, y), (LARGURA, y)], fill=MADEIRA_ESCURA, width=3)
        for x in range(30, LARGURA, 140):
            d.arc([x, y + 18, x + 70, y + 52], start=200, end=340, fill=MADEIRA_ESCURA, width=2)


def cadeado(d: ImageDraw.ImageDraw, cx: int, cy: int, abertura: float) -> None:
    """Cadeado de latão; abertura 0=trancado, 1=arco girado/aberto."""
    # arco: semicírculo que gira em torno da perna esquerda
    raio = 34
    base_esq = (cx - raio, cy)
    angulo = abertura * 0.85  # radianos de giro
    pontos = []
    for i in range(25):
        t = math.pi - (math.pi * i / 24)
        x = cx + raio * math.cos(t)
        y = cy - raio * math.sin(t)
        # gira em torno da base esquerda
        dx, dy = x - base_esq[0], y - base_esq[1]
        xr = base_esq[0] + dx * math.cos(angulo) - dy * math.sin(angulo) * -1
        yr = base_esq[1] + dx * math.sin(angulo) * -1 + dy * math.cos(angulo)
        pontos.append((xr, yr))
    d.line(pontos, fill=LATAO_ESCURO, width=15, joint="curve")
    d.line(pontos, fill=LATAO, width=9, joint="curve")
    # corpo
    d.rounded_rectangle([cx - 52, cy - 4, cx + 52, cy + 72], radius=10, fill=LATAO, outline=LATAO_ESCURO, width=3)
    d.rounded_rectangle([cx - 42, cy + 6, cx + 42, cy + 62], radius=7, outline=LATAO_ESCURO, width=2)
    d.ellipse([cx - 9, cy + 22, cx + 9, cy + 40], fill=(74, 52, 25))
    d.rounded_rectangle([cx - 4, cy + 34, cx + 4, cy + 54], radius=3, fill=(74, 52, 25))


def capa(d: ImageDraw.ImageDraw, deslocamento: int, abertura: float) -> None:
    """A capa dura desliza para a esquerda conforme o diário abre."""
    x0 = 235 - deslocamento
    x1 = 585 - deslocamento
    y0, y1 = 58, 392
    # fita marcadora saindo por baixo
    d.polygon(
        [(x1 - 92, y1 - 60), (x1 - 66, y1 - 60), (x1 - 66, y1 + 42),
         (x1 - 79, y1 + 28), (x1 - 92, y1 + 42)],
        fill=FITA,
    )
    d.rounded_rectangle([x0 + 10, y0 + 12, x1 + 10, y1 + 12], radius=14, fill=(40, 26, 14))
    d.rounded_rectangle([x0, y0, x1, y1], radius=14, fill=COURO, outline=COURO_ESCURO, width=3)
    d.rounded_rectangle([x0, y0, x0 + 46, y1], radius=14, fill=COURO_ESCURO)
    d.rectangle([x0 + 32, y0, x0 + 46, y1], fill=COURO_ESCURO)
    # costura dourada
    for x in range(x0 + 66, x1 - 24, 16):
        d.line([(x, y0 + 20), (x + 8, y0 + 20)], fill=DOURADO, width=2)
        d.line([(x, y1 - 20), (x + 8, y1 - 20)], fill=DOURADO, width=2)
    for y in range(y0 + 20, y1 - 24, 16):
        d.line([(x0 + 66, y), (x0 + 66, y + 8)], fill=DOURADO, width=2)
        d.line([(x1 - 20, y), (x1 - 20, y + 8)], fill=DOURADO, width=2)
    # cantoneiras de latão
    d.polygon([(x1, y0), (x1, y0 + 36), (x1 - 36, y0)], fill=LATAO)
    d.polygon([(x1, y1), (x1, y1 - 36), (x1 - 36, y1)], fill=LATAO)
    # elástico
    d.rectangle([x1 - 52, y0, x1 - 43, y1], fill=(36, 24, 17))
    # placa do título
    cx = (x0 + 46 + x1) // 2
    d.rounded_rectangle([cx - 128, y0 + 40, cx + 128, y0 + 128], radius=6, outline=DOURADO, width=2)
    d.text((cx, y0 + 58), "A R A · 4 7 2", font=fonte(15), fill=DOURADO, anchor="mm")
    d.text((cx, y0 + 90), "Cofre de Notas", font=fonte(30), fill=(243, 233, 210), anchor="mm")
    d.text((cx, y0 + 116), "diário particular", font=fonte(15, italico=True), fill=(230, 211, 171), anchor="mm")
    cadeado(d, cx, y0 + 196, abertura)


def paginas(d: ImageDraw.ImageDraw, dados: dict, fracao: float) -> None:
    """Páginas pautadas com os títulos reais da demo aparecendo."""
    x0, x1, y0, y1 = 150, 670, 58, 392
    d.rounded_rectangle([x0 + 10, y0 + 12, x1 + 10, y1 + 12], radius=12, fill=(40, 26, 14))
    d.rounded_rectangle([x0, y0, x1, y1], radius=12, fill=PAPEL, outline=(185, 155, 98), width=2)
    meio = (x0 + x1) // 2
    d.rectangle([meio - 3, y0, meio + 3, y1], fill=PAPEL_SOMBRA)
    for y in range(y0 + 44, y1 - 16, 28):
        d.line([(x0 + 24, y), (meio - 18, y)], fill=PAUTA, width=1)
        d.line([(meio + 18, y), (x1 - 24, y)], fill=PAUTA, width=1)
    d.line([(x0 + 52, y0 + 16), (x0 + 52, y1 - 16)], fill=(215, 160, 150), width=2)
    # fita marcadora sobre a página direita
    d.polygon(
        [(x1 - 54, y0 - 6), (x1 - 30, y0 - 6), (x1 - 30, y0 + 190),
         (x1 - 42, y0 + 172), (x1 - 54, y0 + 190)],
        fill=FITA,
    )
    d.rectangle([x1 - 46, y0 - 6, x1 - 42, y0 + 178], fill=FITA_ESCURA)
    # índice à esquerda
    d.text((x0 + 66, y0 + 30), "Índice", font=fonte(21, negrito=True), fill=TINTA)
    titulos = dados["titulos"]
    visiveis = max(0, min(len(titulos), math.ceil(fracao * len(titulos))))
    for i, titulo in enumerate(titulos[:visiveis]):
        y = y0 + 76 + i * 56
        d.text((x0 + 66, y), f"{i + 1}. {titulo}", font=fonte(17), fill=TINTA)
        d.text((x0 + 66, y + 24), "cifrada no envelope", font=fonte(12, italico=True), fill=(122, 90, 56))
    # página da direita: a maior nota
    maior = dados["resumo"]["maiorNota"]
    d.text((meio + 30, y0 + 30), maior["titulo"], font=fonte(21, negrito=True), fill=TINTA)
    linhas = [
        "Tomate cereja no",
        "canteiro do fundo,",
        "manjericão perto da",
        "torneira. A palavra",
        "do portão, girassol-472,",
        "não aparece no arquivo.",
        "",
        f"{maior['caracteres']} caracteres, trancados",
        "com AES-256-GCM + scrypt.",
    ]
    mostrar = max(0, min(len(linhas), math.ceil(fracao * len(linhas))))
    for i, linha in enumerate(linhas[:mostrar]):
        d.text((meio + 30, y0 + 76 + i * 28), linha, font=fonte(15), fill=TINTA)


def desenhar(dados: dict, fracao: float) -> Image.Image:
    img = Image.new("RGB", (LARGURA, ALTURA), MADEIRA)
    d = ImageDraw.Draw(img)
    mesa(d)
    if fracao < 0.38:
        # cadeado abrindo sobre a capa fechada
        capa(d, 0, fracao / 0.38)
    elif fracao < 0.58:
        # capa deslizando para fora, páginas por baixo
        paginas(d, dados, 0.0)
        capa(d, int(560 * (fracao - 0.38) / 0.20), 1.0)
    else:
        paginas(d, dados, (fracao - 0.58) / 0.42)
    # painel de valores reais da demo
    r = dados["resumo"]
    d.rounded_rectangle([36, 408, 784, 448], radius=6, fill=PAPEL, outline=(185, 155, 98), width=2)
    texto = (
        f"{r['notas']} notas · {r['caracteres']} caracteres · envelope de {dados['bytesEnvelope']} bytes · "
        f"vazamentos: {len(dados['vazamentos'])} · senha errada recusada"
    )
    d.text((410, 428), texto, font=fonte(14, negrito=True), fill=TINTA, anchor="mm")
    return img


def main() -> None:
    dados = valores_demo()
    assets = RAIZ / "assets"
    assets.mkdir(exist_ok=True)
    quadros = [desenhar(dados, i / 27) for i in range(28)]
    quadros += [quadros[-1]] * 8
    quadros[0].save(
        assets / "demo.gif",
        save_all=True,
        append_images=quadros[1:],
        duration=110,
        loop=0,
    )
    desenhar(dados, 1.0).save(assets / "print.png")
    print("assets/demo.gif e assets/print.png gerados (820x460)")


if __name__ == "__main__":
    main()
