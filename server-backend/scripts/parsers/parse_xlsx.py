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
import zipfile
import xml.etree.ElementTree as ET

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL_DOC_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
REL_PKG_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"m": MAIN_NS}


def extract_ooxml_cells_and_formats(file_path: str) -> dict:
    """Read raw OpenXML cell values, formulas, and number formats per sheet."""
    sheets_map = {}
    try:
        with zipfile.ZipFile(file_path, "r") as arc:
            if sum(item.file_size for item in arc.infolist()) > 20_000_000:
                return {"_error": "XLSX expands beyond 20 MB safety limit"}

            if "xl/workbook.xml" not in arc.namelist():
                return sheets_map

            workbook = ET.fromstring(arc.read("xl/workbook.xml"))
            sheets = workbook.findall("m:sheets/m:sheet", NS)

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
                    continue

                sheet_xml = ET.fromstring(arc.read(target))
                cells = {}
                for cell in sheet_xml.findall(".//m:sheetData/m:row/m:c", NS):
                    address = cell.get("r")
                    if not address:
                        continue
                    formula_el = cell.find("m:f", NS)
                    raw_el = cell.find("m:v", NS)
                    inline_el = cell.find("m:is", NS)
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
                        "number_format": num_fmt,
                    }

                sheets_map[sname] = cells
    except Exception:
        pass
    return sheets_map


def parse_xlsx(file_path: str) -> dict:
    if not os.path.exists(file_path):
        return {"error": f"File not found: {file_path}"}

    ooxml_cells_by_sheet = extract_ooxml_cells_and_formats(file_path)
    if "_error" in ooxml_cells_by_sheet:
        return {"error": ooxml_cells_by_sheet["_error"], "file_path": file_path}

    try:
        import openpyxl
    except ImportError:
        return {
            "error": "openpyxl not installed. Run: pip install openpyxl",
            "file_path": file_path
        }

    try:
        wb = openpyxl.load_workbook(file_path, data_only=False)
        wb_values = openpyxl.load_workbook(file_path, data_only=True)
    except Exception as e:
        return {"error": f"Failed to open XLSX: {str(e)}"}

    sheets_data = []
    total_formulas = 0
    total_cells = 0
    has_charts = False
    all_formula_names = set()
    formula_regex = re.compile(r'([A-Z][A-Z0-9_\.]*)\s*\(')

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        ws_values = wb_values[sheet_name]
        ooxml_sheet_cells = ooxml_cells_by_sheet.get(sheet_name, {})

        formulas = []
        cell_data = []
        cells_map = {}

        for row in ws.iter_rows():
            for cell in row:
                coord = cell.coordinate.upper()
                val_cell = ws_values[coord] if coord in ws_values else None
                cached_val = val_cell.value if val_cell is not None else None
                ooxml_entry = ooxml_sheet_cells.get(coord, {})

                if cell.value is not None or coord in ooxml_sheet_cells:
                    total_cells += 1
                    cell_val_str = str(cell.value) if cell.value is not None else ""
                    is_formula = isinstance(cell.value, str) and cell_val_str.startswith("=")

                    raw_formula = cell_val_str.lstrip("=") if is_formula else ooxml_entry.get("formula")
                    if raw_formula is not None and not is_formula:
                        is_formula = True
                        cell_val_str = "=" + raw_formula

                    effective_value = ooxml_entry.get("value") if not is_formula else cached_val
                    if effective_value is None and not is_formula:
                        effective_value = cell.value

                    num_format = ooxml_entry.get("number_format") or (cell.number_format if cell.number_format and cell.number_format != "General" else "")

                    cell_info = {
                        "address": coord,
                        "value": cell_val_str if cell.value is not None else None,
                        "evaluated_value": effective_value,
                        "formula": raw_formula,
                        "is_formula": is_formula,
                        "data_type": cell.data_type,
                        "number_format": num_format,
                    }

                    cells_map[coord] = {
                        "value": effective_value,
                        "formula": raw_formula,
                        "number_format": num_format,
                    }

                    if is_formula:
                        formulas.append({
                            "address": coord,
                            "formula": "=" + raw_formula.lstrip("="),
                        })
                        total_formulas += 1
                        matches = formula_regex.findall(cell_val_str.upper())
                        for m in matches:
                            all_formula_names.add(m)

                    cell_data.append(cell_info)

        if hasattr(ws, '_charts') and ws._charts:
            has_charts = True
            chart_info = [{"type": type(c).__name__} for c in ws._charts]
        else:
            chart_info = []

        validations = []
        if hasattr(ws, 'data_validations') and ws.data_validations:
            for dv in ws.data_validations.dataValidation:
                validations.append({
                    "type": dv.type,
                    "sqref": str(dv.sqref),
                })

        sheets_data.append({
            "name": sheet_name,
            "dimensions": ws.dimensions,
            "max_row": ws.max_row,
            "max_column": ws.max_column,
            "formula_count": len(formulas),
            "formulas": formulas[:200],
            "cells_map": cells_map,
            "charts": chart_info,
            "data_validations": validations,
            "cell_count": len(cell_data),
        })

    named_ranges_list = []
    for name, defn in wb.defined_names.items():
        named_ranges_list.append({"name": name, "value": str(defn.value)})

    return {
        "file_path": file_path,
        "sheet_count": len(sheets_data),
        "sheets": sheets_data,
        "total_formulas": total_formulas,
        "formula_count": total_formulas,
        "total_cells": total_cells,
        "has_charts": has_charts,
        "named_ranges": named_ranges_list,
        "formula_names": sorted(list(all_formula_names)),
        "parsed": True
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: parse_xlsx.py <file_path>"}))
        sys.exit(1)

    result = parse_xlsx(sys.argv[1])
    print(json.dumps(result, indent=2, default=str))
