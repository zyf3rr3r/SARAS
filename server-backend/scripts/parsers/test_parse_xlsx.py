import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

import parse_xlsx


class SpreadsheetEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "fixture.xlsx"

    def workbook(self, cells, extra=None):
        with ZipFile(self.path, "w") as archive:
            archive.writestr("[Content_Types].xml", "<Types/>")
            archive.writestr(
                "xl/workbook.xml",
                f'<workbook xmlns="{parse_xlsx.MAIN_NS}"><sheets><sheet name="Fixture"/></sheets></workbook>',
            )
            archive.writestr(
                "xl/worksheets/sheet1.xml",
                f'<worksheet xmlns="{parse_xlsx.MAIN_NS}"><sheetData><row r="1">{cells}</row></sheetData></worksheet>',
            )
            for name, value in (extra or {}).items():
                archive.writestr(name, value)

    def test_formula_evidence_keeps_literal_and_cached_values_distinct(self):
        self.workbook(
            '<c r="A1"><v>6</v></c>'
            '<c r="B1"><f>A1*2</f><v>99</v></c>'
            '<c r="C1"><f>A1*2</f></c>'
            '<c r="D1" t="e"><f>A1/0</f><v>#DIV/0!</v></c>'
            '<c r="E1"><f>[another.xlsx]Sheet1!A1</f><v>6</v></c>'
            '<c r="F1"><f>A1*3</f><v>18</v></c>'
            '<c r="G1"><f>_xlfn.CUSTOM(A1)</f><v>3</v></c>'
        )
        cells = parse_xlsx.parse_xlsx(self.path)["sheets"][0]["cells_map"]
        self.assertEqual(6, cells["A1"]["value"])
        self.assertEqual("A1*2", cells["B1"]["formula"])
        self.assertEqual(99, cells["B1"]["stored_cache"])
        self.assertIsNone(cells["B1"]["value"])
        self.assertEqual("unverified_cache", cells["B1"]["value_state"])
        self.assertEqual("missing_cache", cells["C1"]["value_state"])
        self.assertEqual("error", cells["D1"]["value_state"])
        self.assertEqual("external_reference", cells["E1"]["value_state"])
        self.assertEqual("A1*3", cells["F1"]["formula"])
        self.assertEqual("unsupported_formula", cells["G1"]["value_state"])

    def test_malformed_files_and_secondary_xml_are_rejected(self):
        self.path.write_bytes(b"This is not an XLSX file")
        self.assertIn("error", parse_xlsx.parse_xlsx(self.path))
        self.workbook("", {"xl/extra.xml": "<malformed>"})
        self.assertIn("error", parse_xlsx.parse_xlsx(self.path))

    def test_archive_limit_accepts_boundary_and_rejects_one_byte_less(self):
        self.workbook('<c r="A1"><v>1</v></c>', {"xl/media/evidence.bin": b"x" * 256})
        with ZipFile(self.path) as archive:
            expanded = sum(entry.file_size for entry in archive.infolist())
        with patch.object(parse_xlsx, "MAX_EXPANDED_BYTES", expanded):
            self.assertTrue(parse_xlsx.parse_xlsx(self.path)["parsed"])
        with patch.object(parse_xlsx, "MAX_EXPANDED_BYTES", expanded - 1):
            self.assertIn("expanded archive limit", parse_xlsx.parse_xlsx(self.path)["error"])


if __name__ == "__main__":
    unittest.main()
