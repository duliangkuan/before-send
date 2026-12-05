"""把 docs/产品说明计划书.md 转成排版好的 docx（标题层级 + 表格 + 引用）。"""

import re
import sys

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor

SRC = "docs/产品说明计划书.md"
DST = "docs/看山鉴-产品说明计划书.docx"

CN_FONT = "楷体"
EN_FONT = "Georgia"


def style_run(run, size=None, bold=None, color=None, cn=CN_FONT):
    run.font.name = EN_FONT
    run._element.rPr.rFonts.set(qn("w:eastAsia"), cn)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor(*color)


def add_runs(paragraph, text, size=11, bold=False, color=(0x1A, 0x1A, 0x1A)):
    """处理 **加粗**、*斜体* 与 `代码` 三种行内标记。"""
    for piece in re.split(r"(\*\*.+?\*\*|\*[^*]+\*|`.+?`)", text):
        if not piece:
            continue
        if piece.startswith("**") and piece.endswith("**"):
            run = paragraph.add_run(piece[2:-2])
            style_run(run, size=size, bold=True, color=color)
        elif piece.startswith("*") and piece.endswith("*") and len(piece) > 2:
            run = paragraph.add_run(piece[1:-1])
            style_run(run, size=size, bold=False, color=color)
            run.italic = True
        elif piece.startswith("`") and piece.endswith("`"):
            run = paragraph.add_run(piece[1:-1])
            style_run(run, size=size - 0.5, bold=False, color=(0x8A, 0x4A, 0x1F), cn="Consolas")
        else:
            run = paragraph.add_run(piece)
            style_run(run, size=size, bold=bold, color=color)


def main():
    lines = open(SRC, encoding="utf-8").read().splitlines()
    doc = Document()

    normal = doc.styles["Normal"]
    normal.font.name = EN_FONT
    normal.font.size = Pt(11)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), CN_FONT)

    i = 0
    while i < len(lines):
        line = lines[i].rstrip()

        if not line or line == "---":
            i += 1
            continue

        # 表格：连续的 | 开头的行
        if line.startswith("|"):
            block = []
            while i < len(lines) and lines[i].startswith("|"):
                block.append(lines[i])
                i += 1
            rows = [
                [c.strip() for c in r.strip().strip("|").split("|")]
                for r in block
                if not re.match(r"^\|[\s:|-]+\|$", r.strip())
            ]
            if rows:
                cols = max(len(r) for r in rows)
                table = doc.add_table(rows=len(rows), cols=cols)
                table.style = "Table Grid"
                table.alignment = WD_TABLE_ALIGNMENT.CENTER
                for ri, row in enumerate(rows):
                    for ci in range(cols):
                        cell = table.cell(ri, ci)
                        cell.text = ""
                        p = cell.paragraphs[0]
                        add_runs(p, row[ci] if ci < len(row) else "", size=9.5, bold=(ri == 0))
                doc.add_paragraph()
            continue

        if line.startswith("# "):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            add_runs(p, line[2:], size=22, bold=True)
            i += 1
            continue

        if line.startswith("## "):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(16)
            p.paragraph_format.space_after = Pt(6)
            add_runs(p, line[3:], size=15, bold=True, color=(0x0D, 0x0D, 0x0D))
            i += 1
            continue

        if line.startswith("### "):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            add_runs(p, line[4:], size=12.5, bold=True)
            i += 1
            continue

        if line.startswith(">"):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Pt(18)
            add_runs(p, line.lstrip("> ").strip(), size=11.5, color=(0x5A, 0x5A, 0x5A))
            i += 1
            continue

        if re.match(r"^[-*] ", line):
            p = doc.add_paragraph(style="List Bullet")
            add_runs(p, line[2:], size=11)
            i += 1
            continue

        if re.match(r"^\d+\. ", line):
            p = doc.add_paragraph(style="List Number")
            add_runs(p, re.sub(r"^\d+\. ", "", line), size=11)
            i += 1
            continue

        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(6)
        add_runs(p, line, size=11)
        i += 1

    doc.save(DST)
    print("saved", DST)


if __name__ == "__main__":
    sys.exit(main())
