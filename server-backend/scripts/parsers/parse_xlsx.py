#!/usr/bin/env python3
"""
SARAS XLSX Parser
Extracts formulas, unique formula function names, values, sheet structure, and chart info from XLSX files.
Output: JSON to stdout
"""

import sys
import json
import os
import re

def parse_xlsx(file_path: str) -> dict:
    try:
        import openpyxl
    except ImportError:
        return {
            "error": "openpyxl not installed. Run: pip install openpyxl",
            "file_path": file_path
        }

    if not os.path.exists(file_path):
        return {"error": f"File not found: {file_path}"}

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

        formulas = []
        cell_data = []
        named_ranges = []

        for row in ws.iter_rows():
            for cell in row:
                if cell.value is not None:
                    total_cells += 1
                    cell_val_str = str(cell.value)
                    is_formula = cell_val_str.startswith("=") if isinstance(cell.value, str) else False

                    cell_info = {
                        "address": cell.coordinate,
                        "value": cell_val_str if cell.value is not None else None,
                        "is_formula": is_formula,
                        "data_type": cell.data_type,
                    }

                    if is_formula:
                        formulas.append({
                            "address": cell.coordinate,
                            "formula": cell_val_str,
                        })
                        total_formulas += 1
                        # Extract function names like SUM, VLOOKUP, IF
                        matches = formula_regex.findall(cell_val_str.upper())
                        for m in matches:
                            all_formula_names.add(m)

                    cell_data.append(cell_info)

        # Check for charts
        if hasattr(ws, '_charts') and ws._charts:
            has_charts = True
            chart_info = [{"type": type(c).__name__} for c in ws._charts]
        else:
            chart_info = []

        # Check for data validation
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
            "formulas": formulas[:50],  # Return up to 50 formulas
            "charts": chart_info,
            "data_validations": validations,
            "cell_count": len(cell_data),
        })

    # Named ranges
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
