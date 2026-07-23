#!/usr/bin/env python3
"""
SARAS DOCX Parser
Extracts text, structure, and formatting metadata from DOCX files.
Output: JSON to stdout
"""

import sys
import json
import os

def parse_docx(file_path: str) -> dict:
    try:
        from docx import Document
        from docx.shared import Pt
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

    # Extract text content
    full_text = []
    headings = []
    paragraphs = []
    tables_data = []
    styles_used = set()

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue

        style_name = para.style.name if para.style else "Normal"
        styles_used.add(style_name)

        if "Heading" in style_name:
            headings.append({
                "level": style_name,
                "text": text
            })

        paragraphs.append({
            "text": text,
            "style": style_name,
            "bold": any(run.bold for run in para.runs if run.text.strip()),
            "font_sizes": list(set(
                run.font.size.pt if run.font.size else None
                for run in para.runs
                if run.font.size
            ))
        })
        full_text.append(text)

    # Extract tables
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

    # Word count
    all_text = " ".join(full_text)
    word_count = len(all_text.split())

    # Page count (approximate from sections)
    section_count = len(doc.sections)

    # Font analysis
    fonts_used = set()
    for para in doc.paragraphs:
        for run in para.runs:
            if run.font.name:
                fonts_used.add(run.font.name)

    return {
        "file_path": file_path,
        "word_count": word_count,
        "paragraph_count": len(paragraphs),
        "heading_count": len(headings),
        "table_count": len(tables_data),
        "section_count": section_count,
        "headings": headings[:10],  # Limit output size
        "styles": list(styles_used),
        "fonts": list(fonts_used),
        "tables": tables_data,
        "paragraphs": paragraphs[:20],  # First 20 paragraphs
        "full_text_preview": all_text[:2000],  # First 2000 chars
        "parsed": True
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: parse_docx.py <file_path>"}))
        sys.exit(1)

    result = parse_docx(sys.argv[1])
    print(json.dumps(result, indent=2, default=str))
