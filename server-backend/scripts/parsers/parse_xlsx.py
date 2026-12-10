#!/usr/bin/env python3
"""
SARAS XLSX Parser
Extracts formulas, unique formula function names, cell values, number formats,
sheet structure, and chart info from XLSX files without executing macros or formulas.
Output: JSON to stdout
"""

import sys
import json
import os
import re
import posixpath
import zipfile
import xml.etree.ElementTree as ET

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL_DOC_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
REL_PKG_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"m": MAIN_NS}
CHART_NS = "{http://schemas.openxmlformats.org/drawingml/2006/chart}"
MAX_FILE_BYTES = 20_971_520
MAX_EXPANDED_BYTES = 52_428_800
MAX_ENTRY_BYTES = 26_214_400
MAX_ENTRIES = 500
MAX_CELLS = 50_000


def validate_archive(archive):
    entries = archive.infolist()
    if len(entries) > MAX_ENTRIES:
        raise ValueError("XLSX has too many archive entries")
    expanded = 0
    names = set()
    for entry in entries:
        name = entry.filename
        normalized = name.rstrip("/").lower()
        if (name.startswith("/") or "\\" in name or ":" in name
                or {".", ".."}.intersection(name.split("/")) or normalized in names
                or (entry.external_attr >> 16) & 0o170000 == 0o120000
                or re.search(r"(^|/)(vbaproject[^/]*|vbadata\.xml|activex|embeddings|macrosheets|customui)(/|$)", normalized)):
            raise ValueError("Unsafe XLSX archive entry")
        names.add(normalized)
        if entry.file_size > MAX_ENTRY_BYTES or expanded + entry.file_size > MAX_EXPANDED_BYTES:
            raise ValueError("XLSX exceeds the expanded archive limit")
        if entry.file_size >= 1_048_576 and entry.file_size > 100 * entry.compress_size:
            raise ValueError("XLSX exceeds the archive compression ratio")
        if entry.is_dir():
            continue
        with archive.open(entry) as stream:
            content = stream.read(min(MAX_ENTRY_BYTES, MAX_EXPANDED_BYTES - expanded) + 1)
        if len(content) != entry.file_size:
            raise ValueError("XLSX archive size metadata is invalid")
        expanded += len(content)
        if normalized.endswith((".xml", ".rels")):
            markup = content.replace(b"\x00", b"").lower()
            if any(token in markup for token in (b"<!doctype", b"<!entity", b"macroenabled")):
                raise ValueError("Unsafe XLSX XML declaration")
            ET.fromstring(content)
    if not {"[content_types].xml", "xl/workbook.xml"}.issubset(names):
        raise ValueError("XLSX is missing required parts")


def extract_ooxml_cells_and_formats(file_path: str) -> dict:
    """Read raw OpenXML cell values, formulas, and number formats per sheet."""
    sheets_map = {}
    try:
        with zipfile.ZipFile(file_path, "r") as arc:
            validate_archive(arc)

            if "xl/workbook.xml" not in arc.namelist():
                raise ValueError("XLSX workbook part is missing")

            workbook = ET.fromstring(arc.read("xl/workbook.xml"))
            sheets = workbook.findall("m:sheets/m:sheet", NS)
            if not sheets:
                raise ValueError("XLSX workbook contains no worksheets")
            total_cells = 0

            relation_paths = {}
            if "xl/_rels/workbook.xml.rels" in arc.namelist():
                relations = ET.fromstring(arc.read("xl/_rels/workbook.xml.rels"))
                relation_paths = {
                    r.get("Id"): r.get("Target")
                    for r in relations.findall("{" + REL_PKG_NS + "}Relationship")
                }

            shared = []
            if "xl/sharedStrings.xml" in arc.namelist():
                sst = ET.fromstring(arc.read("xl/sharedStrings.xml"))
                shared = [
                    "".join(t.text or "" for t in si.findall(".//m:t", NS))
                    for si in sst.findall("m:si", NS)
                ]

            custom_formats = {}
            xfs = []
            if "xl/styles.xml" in arc.namelist():
                styles = ET.fromstring(arc.read("xl/styles.xml"))
                custom_formats = {
                    int(n.get("numFmtId", "0")): n.get("formatCode", "")
                    for n in styles.findall("m:numFmts/m:numFmt", NS)
                }
                xfs = styles.findall("m:cellXfs/m:xf", NS)

            for idx, s in enumerate(sheets):
                sname = s.get("name", f"Sheet{idx + 1}")
                rid = s.get("{" + REL_DOC_NS + "}id", "")
                target = relation_paths.get(rid, f"worksheets/sheet{idx + 1}.xml")
                target = target.lstrip("/") if target.startswith("/") else ("xl/" + target if not target.startswith("xl/") else target)
                if ".." in target.split("/") or target not in arc.namelist():
                    raise ValueError("XLSX worksheet part is missing")

                sheet_xml = ET.fromstring(arc.read(target))
                charts = []
                for drawing in related_parts(arc, target, "drawing"):
                    for chart in related_parts(arc, drawing, "chart"):
                        chart_document = ET.fromstring(arc.read(chart))
                        chart_types = [
                            node.tag.removeprefix(CHART_NS)
                            for node in chart_document.findall(".//" + CHART_NS + "plotArea/*")
                            if node.tag.startswith(CHART_NS) and node.tag.endswith("Chart")
                        ]
                        charts.extend({"type": name[0].upper() + name[1:]} for name in chart_types)
                cells = {}
                max_row = 0
                max_column = 0
                for cell in sheet_xml.findall(".//m:sheetData/m:row/m:c", NS):
                    total_cells += 1
                    if total_cells > MAX_CELLS:
                        raise ValueError("XLSX exceeds the cell extraction limit")
                    address = cell.get("r")
                    if not address:
                        continue
                    address_match = re.fullmatch(r"([A-Z]{1,3})([1-9][0-9]{0,6})", address.upper())
                    if not address_match:
                        raise ValueError("Invalid XLSX cell address")
                    letters, row = address_match.groups()
                    column = 0
                    for letter in letters:
                        column = 26 * column + ord(letter) - ord("A") + 1
                    if int(row) > 1_048_576 or column > 16_384:
                        raise ValueError("XLSX cell address exceeds the worksheet bounds")
                    max_row = max(max_row, int(row))
                    max_column = max(max_column, column)
                    formula_el = cell.find("m:f", NS)
                    raw_el = cell.find("m:v", NS)
                    inline_el = cell.find("m:is", NS)
                    if formula_el is None and raw_el is None and inline_el is None:
                        continue
                    v = raw_el.text if raw_el is not None else None
                    cell_type = cell.get("t")
                    if cell_type == "s" and v is not None:
                        try:
                            v = shared[int(v)]
                        except (ValueError, IndexError):
                            pass
                    elif cell_type == "inlineStr" and inline_el is not None:
                        v = "".join(t.text or "" for t in inline_el.findall(".//m:t", NS))
                    elif v is not None and cell_type in (None, "n"):
                        try:
                            num = float(v)
                            v = int(num) if num.is_integer() else num
                        except ValueError:
                            pass

                    style_idx = int(cell.get("s", "0") or "0")
                    num_fmt = ""
                    if 0 <= style_idx < len(xfs):
                        fmt_id = int(xfs[style_idx].get("numFmtId", "0") or "0")
                        num_fmt = custom_formats.get(fmt_id, "")

                    formula_text = formula_el.text if (formula_el is not None and formula_el.text is not None) else None
                    cells[address.upper()] = {
                        "value": v,
                        "formula": formula_text,
                        "has_formula": formula_el is not None,
                        "error": cell_type == "e",
                        "number_format": num_fmt,
                    }

                dimension = sheet_xml.find("m:dimension", NS)
                sheets_map[sname] = {
                    "dimensions": dimension.get("ref") if dimension is not None else None,
                    "max_row": max_row,
                    "max_column": max_column,
                    "cells": cells,
                    "charts": charts,
                    "validations": [
                        {"type": node.get("type"), "sqref": node.get("sqref", "")}
                        for node in sheet_xml.findall("m:dataValidations/m:dataValidation", NS)
                    ],
                }
    except (ValueError, RuntimeError, OSError, ET.ParseError, zipfile.BadZipFile) as exc:
        return {"_error": str(exc)}
    named_ranges = [
        {"name": node.get("name"), "value": node.text or ""}
        for node in workbook.findall("m:definedNames/m:definedName", NS)
        if "localSheetId" not in node.attrib
    ]
    return {"sheets": sheets_map, "named_ranges": named_ranges}


def related_parts(archive, part, relationship_type):
    directory, filename = posixpath.split(part)
    relations_path = posixpath.join(directory, "_rels", filename + ".rels")
    names = set(archive.namelist())
    if relations_path not in names:
        return
    relations = ET.fromstring(archive.read(relations_path))
    for relation in relations:
        if relation.get("TargetMode") == "External" or not relation.get("Type", "").endswith("/" + relationship_type):
            continue
        target = relation.get("Target", "")
        resolved = posixpath.normpath(target.lstrip("/") if target.startswith("/") else posixpath.join(directory, target))
        if resolved in names:
            yield resolved


def parse_xlsx(file_path: str) -> dict:
    if not os.path.exists(file_path):
        return {"error": f"File not found: {file_path}"}
    if os.path.getsize(file_path) > MAX_FILE_BYTES:
        return {"error": "XLSX exceeds the 20 MiB upload limit"}

    ooxml_cells_by_sheet = extract_ooxml_cells_and_formats(file_path)
    if "_error" in ooxml_cells_by_sheet:
        return {"error": ooxml_cells_by_sheet["_error"], "file_path": file_path}

    sheets_data = []
    total_formulas = 0
    total_cells = 0
    has_charts = False
    all_formula_names = set()
    formula_regex = re.compile(r'([A-Z][A-Z0-9_\.]*)\s*\(')

    for sheet_name, sheet_evidence in ooxml_cells_by_sheet["sheets"].items():
        ooxml_sheet_cells = sheet_evidence.get("cells", {})

        formulas = []
        cells_map = {}
        sheet_formula_count = 0

        for coord, entry in ooxml_sheet_cells.items():
            total_cells += 1
            formula = entry["formula"]
            stored = entry["value"]
            state = "literal"
            if entry["error"]:
                state = "error"
            elif entry["has_formula"]:
                if re.search(r"\[[^\]]+\][^!]*!", formula or ""):
                    state = "external_reference"
                elif not formula or re.search(r"_xl(?:fn|udf)\.", formula, re.IGNORECASE):
                    state = "unsupported_formula"
                else:
                    state = "missing_cache" if stored is None else "unverified_cache"
            cells_map[coord] = {
                "value": stored if state == "literal" else None,
                "formula": formula,
                "stored_cache": stored if entry["has_formula"] else None,
                "value_state": state,
                "number_format": entry["number_format"],
            }
            if entry["has_formula"]:
                total_formulas += 1
                sheet_formula_count += 1
                if formula:
                    formulas.append({"address": coord, "formula": "=" + formula.lstrip("=")})
                    all_formula_names.update(formula_regex.findall(formula.upper()))

        chart_info = sheet_evidence.get("charts", [])
        has_charts = has_charts or bool(chart_info)

        sheets_data.append({
            "name": sheet_name,
            "dimensions": sheet_evidence["dimensions"],
            "max_row": sheet_evidence["max_row"],
            "max_column": sheet_evidence["max_column"],
            "formula_count": sheet_formula_count,
            "formulas": formulas[:200],
            "cells_map": cells_map,
            "charts": chart_info,
            "data_validations": sheet_evidence.get("validations", []),
            "cell_count": len(cells_map),
        })

    return {
        "file_path": file_path,
        "sheet_count": len(sheets_data),
        "sheets": sheets_data,
        "total_formulas": total_formulas,
        "formula_count": total_formulas,
        "total_cells": total_cells,
        "has_charts": has_charts,
        "named_ranges": ooxml_cells_by_sheet["named_ranges"],
        "formula_names": sorted(list(all_formula_names)),
        "parsed": True
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: parse_xlsx.py <file_path>"}))
        sys.exit(1)

    result = parse_xlsx(sys.argv[1])
    print(json.dumps(result, indent=2, default=str))
