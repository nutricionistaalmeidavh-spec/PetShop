"""Manual PDF reproduzível do PetShop ArtiSys. Executar com ReportLab.

O conteúdo vem de docs/comercial/01-instalacao-e-primeiros-passos.md e
docs/comercial/02-manual-de-uso.md: edite os Markdown, não este script.
O build falha se sobrar algum [DEFINIR], para não entregar texto provisório ao cliente.
"""
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

RAIZ = Path(__file__).resolve().parent.parent
FONTES = [
    RAIZ / "docs/comercial/01-instalacao-e-primeiros-passos.md",
    RAIZ / "docs/comercial/02-manual-de-uso.md",
]
OUT = Path("artifacts/Manual-PetShop-ArtiSys.pdf")

AZUL = colors.HexColor("#081A35")
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="TitleBrand", fontName="Helvetica-Bold", fontSize=25, leading=30, textColor=AZUL, spaceAfter=14))
styles.add(ParagraphStyle(name="SectionBrand", fontName="Helvetica-Bold", fontSize=15, leading=19, textColor=colors.HexColor("#173E60"), spaceBefore=14, spaceAfter=8, keepWithNext=True))
styles.add(ParagraphStyle(name="SubBrand", fontName="Helvetica-Bold", fontSize=12, leading=16, textColor=colors.HexColor("#173E60"), spaceBefore=8, spaceAfter=6, keepWithNext=True))
styles.add(ParagraphStyle(name="BodyBrand", fontName="Helvetica", fontSize=10.5, leading=15, alignment=TA_LEFT, textColor=colors.HexColor("#25374A"), spaceAfter=7))
styles.add(ParagraphStyle(name="CellBrand", parent=styles["BodyBrand"], fontSize=9.5, leading=12.5, spaceAfter=0))
styles.add(ParagraphStyle(name="EyebrowBrand", fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=colors.HexColor("#147B83"), spaceAfter=10))


def inline(texto: str) -> str:
    """Converte o Markdown de linha (negrito e código) para a marcação do ReportLab."""
    t = escape(texto)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"`(.+?)`", r'<font name="Courier">\1</font>', t)
    return t


def lista(itens, numerada):
    return ListFlowable(
        [ListItem(Paragraph(inline(i), styles["BodyBrand"]), leftIndent=14) for i in itens],
        bulletType="1" if numerada else "bullet",
        start="1" if numerada else None,
        bulletFormat="%s." if numerada else None,
        leftIndent=14,
        bulletFontSize=9 if not numerada else 10,
    )


def tabela(linhas):
    celulas = [
        [Paragraph(inline(c.strip()), styles["CellBrand"]) for c in l.strip().strip("|").split("|")]
        for l in linhas
        if not re.fullmatch(r"\|?[\s:|-]+\|?", l.strip())
    ]
    t = Table(celulas, hAlign="LEFT", repeatRows=1)
    t.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E6EEF5")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#B8C6D3")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ])
    )
    return [t, Spacer(1, 8)]


def converter(md: str):
    story, buffer, itens, numerada, linhas_tabela = [], [], [], False, []

    def descarregar():
        nonlocal buffer, itens, linhas_tabela
        if buffer:
            story.append(Paragraph(inline(" ".join(buffer)), styles["BodyBrand"]))
            buffer = []
        if itens:
            story.append(lista(itens, numerada))
            story.append(Spacer(1, 6))
            itens = []
        if linhas_tabela:
            story.extend(tabela(linhas_tabela))
            linhas_tabela = []

    for linha in md.splitlines():
        s = linha.strip()
        if not s:
            descarregar()
        elif s.startswith("|"):
            if buffer or itens:
                descarregar()
            linhas_tabela.append(s)
        elif s.startswith("# "):
            descarregar()
            story.append(Paragraph(inline(s[2:]), styles["TitleBrand"]))
        elif s.startswith("## "):
            descarregar()
            story.append(Paragraph(inline(s[3:]), styles["SectionBrand"]))
        elif s.startswith("### "):
            descarregar()
            story.append(Paragraph(inline(s[4:]), styles["SubBrand"]))
        elif re.match(r"^- ", s):
            if buffer or (itens and numerada):
                descarregar()
            numerada = False
            itens.append(s[2:])
        elif re.match(r"^\d+\. ", s):
            if buffer or (itens and not numerada):
                descarregar()
            numerada = True
            itens.append(re.sub(r"^\d+\. ", "", s))
        elif itens and linha.startswith("  "):
            itens[-1] += " " + s
        else:
            if itens or linhas_tabela:
                descarregar()
            buffer.append(s)
    descarregar()
    return story


def page(canvas, doc):
    w, h = doc.pagesize
    canvas.setFillColor(AZUL)
    canvas.rect(0, h - 8 * mm, w, 8 * mm, fill=1, stroke=0)
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(colors.HexColor("#486077"))
    canvas.drawString(18 * mm, 12 * mm, "ArtiSys | PetShop | Manual comercial")
    canvas.drawRightString(w - 18 * mm, 12 * mm, str(doc.page))


def main():
    textos = [f.read_text(encoding="utf-8") for f in FONTES]
    pendentes = [f"{f.name}:{n}" for f, t in zip(FONTES, textos) for n, l in enumerate(t.splitlines(), 1) if "[DEFINIR]" in l]
    if pendentes:
        sys.exit("Manual com itens [DEFINIR] em aberto:\n  " + "\n  ".join(pendentes))
    story = [Paragraph("GUIA DE INSTALAÇÃO E OPERAÇÃO", styles["EyebrowBrand"])]
    for i, texto in enumerate(textos):
        if i:
            story.append(PageBreak())
        story.extend(converter(texto))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    SimpleDocTemplate(
        str(OUT), pagesize=(210 * mm, 297 * mm), rightMargin=18 * mm, leftMargin=18 * mm,
        topMargin=19 * mm, bottomMargin=21 * mm, title="Manual PetShop ArtiSys Comercial", author="ArtiSys",
    ).build(story, onFirstPage=page, onLaterPages=page)
    print(OUT)


if __name__ == "__main__":
    main()
