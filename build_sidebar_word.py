from pathlib import Path
import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "SIDEBAR_NAVIGATION_EXPLANATION_AND_ASSIGNMENT.md"
OUTPUT = ROOT / "SARAS_Sidebar_Navigation_Explanation.docx"

NAVY = "1E3576"
BLUE = "2A4AA8"
PALE_BLUE = "EEF3FF"
PALE_GRAY = "F6F7FB"
MID_GRAY = "D9D9D9"
TEXT = "1D2433"
MUTED = "596579"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_border(cell, color=MID_GRAY, size="6"):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = "w:" + edge
        node = borders.find(qn(tag))
        if node is None:
            node = OxmlElement(tag)
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), size)
        node.set(qn("w:color"), color)


def set_cell_margins(cell, top=110, start=130, bottom=110, end=130):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for name, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn("w:" + name))
        if node is None:
            node = OxmlElement("w:" + name)
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_font(run, name="Aptos", size=None, bold=None, color=None):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)


def add_inline_markdown(paragraph, text, default_color=TEXT):
    text = text.replace("  ", " ").strip()
    parts = re.split(r"(\*\*.*?\*\*)", text)
    for part in parts:
        if not part:
            continue
        bold = part.startswith("**") and part.endswith("**")
        value = part[2:-2] if bold else part
        run = paragraph.add_run(value)
        set_font(run, size=10.5, bold=bold, color=default_color)


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(0)
    run = paragraph.add_run("SARAS Sidebar Guide | Page ")
    set_font(run, size=9, color=MUTED)
    field_run = paragraph.add_run()
    set_font(field_run, size=9, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    result = OxmlElement("w:t")
    result.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    field_run._r.extend([begin, instruction, separate, result, end])


def remove_paragraph_borders(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    borders = p_pr.find(qn("w:pBdr"))
    if borders is not None:
        p_pr.remove(borders)


def configure_styles(doc):
    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Aptos"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Aptos")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos")
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(TEXT)
    normal.paragraph_format.space_after = Pt(7)
    normal.paragraph_format.line_spacing = 1.12

    title = styles["Title"]
    title.font.name = "Aptos Display"
    title._element.rPr.rFonts.set(qn("w:ascii"), "Aptos Display")
    title._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos Display")
    title.font.size = Pt(28)
    title.font.bold = True
    title.font.color.rgb = RGBColor(0, 0, 0)
    title.paragraph_format.space_after = Pt(10)
    title_p_pr = title._element.get_or_add_pPr()
    title_borders = title_p_pr.find(qn("w:pBdr"))
    if title_borders is not None:
        title_p_pr.remove(title_borders)

    for style_name, size, before, after in (
        ("Heading 1", 19, 0, 10),
        ("Heading 2", 14, 14, 6),
        ("Heading 3", 11.5, 10, 4),
    ):
        style = styles[style_name]
        style.font.name = "Aptos Display"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Aptos Display")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos Display")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    list_style = styles["List Bullet"]
    list_style.font.name = "Aptos"
    list_style.font.size = Pt(10.5)
    list_style.paragraph_format.space_after = Pt(3.5)
    list_style.paragraph_format.line_spacing = 1.08

    numbered = styles["List Number"]
    numbered.font.name = "Aptos"
    numbered.font.size = Pt(10.5)
    numbered.paragraph_format.space_after = Pt(4)


def add_assignment_table(doc):
    heading = doc.add_paragraph(style="Heading 2")
    heading.add_run("Presentation Assignment Overview")
    rows = [
        ("Thomas Torrejos", "Student", "Dashboard; Submit Output; Track Submission; Results & Feedback"),
        ("Bhryll Brodith", "Proctor", "Overview; My Roster"),
        ("Frenzel Ferrer", "Proctor", "Review Queue; Rubric Configuration"),
        ("Alken Bacsarpa", "Proctor and Administrator", "Analytics; Exam Management; Audit Log"),
        ("Cherry Tindugan", "Administrator", "Room Assignments; User Management"),
    ]
    table = doc.add_table(rows=1, cols=3)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    widths = [Inches(1.55), Inches(1.45), Inches(3.6)]
    headers = ["Presenter", "User Role", "Navigation Assigned"]
    for idx, cell in enumerate(table.rows[0].cells):
        cell.width = widths[idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, NAVY)
        set_cell_border(cell)
        set_cell_margins(cell)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        run = p.add_run(headers[idx])
        set_font(run, size=9.5, bold=True, color="FFFFFF")
    set_repeat_table_header(table.rows[0])

    for row_index, values in enumerate(rows, start=1):
        cells = table.add_row().cells
        for idx, value in enumerate(values):
            cells[idx].width = widths[idx]
            cells[idx].vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_border(cells[idx])
            set_cell_margins(cells[idx])
            set_cell_shading(cells[idx], "FFFFFF" if row_index % 2 else PALE_BLUE)
            p = cells[idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = p.add_run(value)
            set_font(run, size=9.2, bold=(idx == 0), color=TEXT)


def main():
    lines = SOURCE.read_text(encoding="utf-8-sig").splitlines()
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.7)
    section.bottom_margin = Inches(0.72)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.78)
    configure_styles(doc)
    doc.settings.odd_and_even_pages_header_footer = False

    title_p = doc.add_paragraph(style="Title")
    title_p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    remove_paragraph_borders(title_p)
    title_run = title_p.add_run("SARAS Sidebar Navigation Explanation and Group Assignment")
    set_font(title_run, name="Aptos Display", size=28, bold=True, color="000000")

    subtitle = doc.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(15)
    run = subtitle.add_run("A presentation guide for the Student, Proctor, and Administrator sidebars")
    set_font(run, name="Aptos Display", size=13, color=MUTED)

    skip_title = True
    inserted_overview = False
    pending_page_break = False

    for raw in lines:
        line = raw.rstrip()
        stripped = line.strip()
        if not stripped:
            continue
        if skip_title and stripped.startswith("# "):
            skip_title = False
            continue
        if stripped == "---":
            pending_page_break = True
            continue

        if stripped.startswith("## "):
            heading_text = stripped[3:].strip()
            start_new_page = pending_page_break or heading_text.startswith("Part ") or heading_text == "Recommended presentation order"
            pending_page_break = False
            p = doc.add_paragraph(style="Heading 1")
            p.paragraph_format.page_break_before = start_new_page
            p.add_run(heading_text)
            if heading_text == "What the sidebar is for" and not inserted_overview:
                inserted_overview = True
            continue

        if stripped.startswith("### "):
            pending_page_break = False
            p = doc.add_paragraph(style="Heading 2")
            p.add_run(stripped[4:].strip())
            continue

        if stripped.startswith("- "):
            pending_page_break = False
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.keep_together = True
            add_inline_markdown(p, stripped[2:])
            continue

        if re.match(r"^\d+\. ", stripped):
            pending_page_break = False
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.25)
            p.paragraph_format.first_line_indent = Inches(-0.25)
            match = re.match(r"^(\d+)\. (.*)$", stripped)
            add_inline_markdown(p, f"{match.group(1)}.  {match.group(2)}")
            continue

        pending_page_break = False
        p = doc.add_paragraph()
        if stripped.startswith("**Assigned presenter:") or stripped.startswith("**Navigation covered:") or stripped.startswith("**Reason for assignment:"):
            p.paragraph_format.space_after = Pt(3)
        add_inline_markdown(p, stripped)

        if stripped.startswith("The explanations below are divided into five presentation parts"):
            add_assignment_table(doc)

    # Keep headings with their first content paragraph and avoid isolated bullets where possible.
    for paragraph in doc.paragraphs:
        if paragraph.style.name in {"Heading 1", "Heading 2", "Heading 3"}:
            paragraph.paragraph_format.keep_with_next = True
        if paragraph.style.name in {"List Bullet", "List Number"}:
            paragraph.paragraph_format.widow_control = True

    doc.core_properties.title = "SARAS Sidebar Navigation Explanation and Group Assignment"
    doc.core_properties.subject = "Presentation guide for the three SARAS user-role sidebars"
    doc.core_properties.author = "Group 8"
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    main()
