#!/usr/bin/env python3
"""
SARAS DOCX Parser
Extracts text, structure, section headings, body-font consistency, and footer page-field
evidence from DOCX files without fabricating missing attributes.
Output: JSON to stdout
"""

import sys
import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET


def inspect_body_fonts(doc, xml_style_fonts: dict, default_normal_font: str | None) -> dict:
    observed = set()
    unknown = 0
    count = 0

    normal_style_font = None
    try:
        if "Normal" in doc.styles and doc.styles["Normal"].font and doc.styles["Normal"].font.name:
            normal_style_font = doc.styles["Normal"].font.name
    except Exception:
        normal_style_font = None
    if not normal_style_font:
        normal_style_font = default_normal_font

    for para in doc.paragraphs:
        if not para.text.strip():
            continue
        style_name = (para.style.name if (para.style and para.style.name) else "Normal").strip().casefold()
        if (style_name != "normal" and not style_name.startswith("list")
                and not re.fullmatch(r"body\s*text(?:\s*\d+)?", style_name)):
            continue

        para_style_font = None
        try:
            if para.style and para.style.font and para.style.font.name:
                para_style_font = para.style.font.name
        except Exception:
            para_style_font = None

        for run in para.runs:
            if not run.text.strip():
                continue
            count += 1
            family = run.font.name if run.font else None
            if not family:
                family = para_style_font
            if not family:
                family = normal_style_font
            if family and family.strip():
                observed.add(family.strip().casefold())
            else:
                unknown += 1

    sorted_fonts = sorted(observed)
    if count == 0 or unknown > 0:
        consistent = None
    else:
        consistent = len(sorted_fonts) == 1

    return {
        "body_fonts_observed": sorted_fonts,
        "unresolved_font_runs": unknown,
        "body_runs_checked": count,
        "consistent_body_font": consistent,
    }


def detect_page_number_field(doc, file_path: str) -> bool:
    try:
        from docx.oxml.ns import qn
        for section in doc.sections:
            elem = section.footer._element
            for node in elem.iter(qn("w:instrText")):
                if re.search(r"\bPAGE\b", node.text or "", flags=re.I):
                    return True
            for node in elem.iter(qn("w:fldSimple")):
                if re.search(r"\bPAGE\b", node.get(qn("w:instr"), ""), flags=re.I):
                    return True
    except Exception:
        pass

    try:
        w_ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        with zipfile.ZipFile(file_path, "r") as zf:
            for name in zf.namelist():
                if re.match(r"^word/footer\d*\.xml$", name, flags=re.I):
                    root = ET.fromstring(zf.read(name))
                    for node in root.findall(f".//{w_ns}instrText"):
                        if re.search(r"\bPAGE\b", node.text or "", flags=re.I):
                            return True
                    for node in root.findall(f".//{w_ns}fldSimple"):
                        instr = node.attrib.get(f"{w_ns}instr", "")
                        if re.search(r"\bPAGE\b", instr, flags=re.I):
                            return True
    except Exception:
        pass

    return False


def parse_docx(file_path: str) -> dict:
    try:
        from docx import Document
    except ImportError:
        return {
            "error": "python-docx not installed. Run: pip install python-docx",
            "file_path": file_path
        }

    if not os.path.exists(file_path):
        return {"error": f"File not found: {file_path}"}

    try:
        doc = Document(file_path)
    except Exception as e:
        return {"error": f"Failed to open DOCX: {str(e)}"}

    full_text = []
    headings = []
    paragraphs = []
    standalone_paragraphs = []
    title_paragraphs = []
    tables_data = []
    styles_used = set()

    xml_style_names = {}
    xml_style_fonts = {}
    default_normal_font = None
    try:
        with zipfile.ZipFile(file_path, "r") as zf:
            if "word/styles.xml" in zf.namelist():
                styles_root = ET.fromstring(zf.read("word/styles.xml"))
                w_ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
                for style_el in styles_root.findall(f".//{w_ns}style"):
                    sid = style_el.attrib.get(f"{w_ns}styleId", "")
                    name_el = style_el.find(f"{w_ns}name")
                    sname = name_el.attrib.get(f"{w_ns}val", "") if name_el is not None else ""
                    if sid and sname:
                        xml_style_names[sid] = sname
                    rfonts_el = style_el.find(f".//{w_ns}rPr/{w_ns}rFonts")
                    if rfonts_el is not None:
                        ascii_font = rfonts_el.attrib.get(f"{w_ns}ascii", "")
                        if sid and ascii_font:
                            xml_style_fonts[sid] = ascii_font
                            if sid.casefold() == "normal" or sname.casefold() == "normal":
                                default_normal_font = ascii_font
    except Exception:
        pass

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue

        style_id = ""
        try:
            if para._p is not None and para._p.pPr is not None and para._p.pPr.pStyle is not None:
                style_id = para._p.pPr.pStyle.val or ""
        except Exception:
            style_id = ""

        raw_style = para.style.name if (para.style and para.style.name) else ""
        if (not raw_style or raw_style == "Normal") and style_id:
            raw_style = xml_style_names.get(style_id, style_id)
        if not raw_style:
            raw_style = "Normal"

        heading_match = re.match(r"^heading\s*(\d+)$", raw_style.strip(), flags=re.I)
        style_name = f"Heading {heading_match.group(1)}" if heading_match else raw_style
        styles_used.add(style_name)

        if style_name.strip().casefold() == "title":
            title_paragraphs.append(text)

        is_bold = any(run.bold for run in para.runs if run.text.strip())
        font_sizes = list(set(
            run.font.size.pt if run.font.size else None
            for run in para.runs
            if run.font.size
        ))

        if "heading" in style_name.lower():
            headings.append({
                "level": style_name,
                "text": text
            })

        paragraphs.append({
            "text": text,
            "style": style_name,
            "bold": is_bold,
            "font_sizes": font_sizes
        })
        standalone_paragraphs.append(text)
        full_text.append(text)

    for i, table in enumerate(doc.tables):
        table_data = {
            "index": i,
            "rows": len(table.rows),
            "cols": len(table.columns),
            "cells": []
        }
        for row in table.rows:
            for cell in row.cells:
                if cell.text.strip():
                    table_data["cells"].append(cell.text.strip())
        tables_data.append(table_data)

    all_text = " ".join(full_text)
    word_count = len(all_text.split())
    section_count = len(doc.sections)

    fonts_used = set()
    for para in doc.paragraphs:
        for run in para.runs:
            if run.font.name:
                fonts_used.add(run.font.name)

    body_font_analysis = inspect_body_fonts(doc, xml_style_fonts, default_normal_font)
    has_page_field = detect_page_number_field(doc, file_path)

    return {
        "file_path": file_path,
        "word_count": word_count,
        "paragraph_count": len(paragraphs),
        "heading_count": len(headings),
        "table_count": len(tables_data),
        "section_count": section_count,
        "has_title": len(title_paragraphs) > 0,
        "title_paragraphs": title_paragraphs,
        "standalone_paragraphs": standalone_paragraphs,
        "body_font_analysis": body_font_analysis,
        "has_page_number_field": has_page_field,
        "headings": headings[:100],
        "styles": list(styles_used),
        "fonts": list(fonts_used),
        "tables": tables_data,
        "paragraphs": paragraphs[:500],
        "full_text_preview": all_text[:2000],
        "parsed": True
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: parse_docx.py <file_path>"}))
        sys.exit(1)

    result = parse_docx(sys.argv[1])
    print(json.dumps(result, indent=2, default=str))
