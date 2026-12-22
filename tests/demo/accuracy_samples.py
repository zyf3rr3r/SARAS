"""Build synthetic work and a point key without reading grader output."""

import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "server-backend/tests/Fixtures/Evaluation/SARAS_Spreadsheet_Test01_Correct.xlsx"
FULL = (4, 4, 4, 4, 4)

REPORT = """On Monday our group counted the students who stopped at the library desk to borrow a laptop charger. Some waited in line only to find that the connector they needed was already on loan. A few went back to the laboratory and returned later. We wanted to know whether a small change at the desk would save them a trip.

We set out to measure how often a student left without a charger and how many minutes each request took. We also wanted to find out which connector was hardest to borrow during the lunch break.

For three days we worked in pairs. One person wrote down the time a student joined the queue. The other noted the connector and the outcome of the request. We used a new sheet each day and recorded no names or student numbers. At closing time we compared our totals with the paper loan register.

Of the forty requests we observed, eleven could not be filled. Eight of those students needed a USB adapter. The busiest period was the half hour before the afternoon laboratory class. One student waited nine minutes to ask a question that the desk assistant answered in less than a minute. Our notes show that several students were waiting for the same item.

On Thursday the desk assistant put a small board beside the entrance. Each time a charger came back, she moved a magnet to show which connectors were available. We saw fewer students leave the line empty handed that afternoon. A shorter queue might also reflect the lighter Thursday timetable.

We recommend keeping the board for another week and repeating the count during the same hours. The assistant could mark damaged chargers separately so that the available count stays accurate.

During the next visit we will ask the library staff how often they had to correct the board. We will also record the time of each return. That should help us tell whether borrowers need more chargers or simply a clearer way to find one before class."""

WORDS = [
    ("Report with a PAGE footer", FULL),
    ("Uppercase heading and style inherited from Normal", FULL),
    ("Numbered Objectives heading", FULL),
    ("Consistent explicit font in every Body Text paragraph", FULL),
    ("Manually enlarged title and typed page number", (0, 4, 4, 0, 4)),
    ("One pasted paragraph in a different font", (4, 4, 0, 4, 4)),
    ("299 words including title and headings", (4, 4, 4, 4, 0)),
    ("300 words including title and headings", FULL),
    ("Missing heading and only a NUMPAGES field", (4, 0, 4, 0, 4)),
    ("Different font in a Body Text paragraph among Normal paragraphs", (4, 4, 0, 4, 4)),
]


def write_word(path, i):
    doc = Document()
    doc.styles["Normal"].font.name = "Arial"
    doc.styles["Normal"].font.size = Pt(11)
    title = "Charger loans at the library"
    if i == 5:
        doc.add_paragraph().add_run(title).font.size = Pt(22)
    else:
        doc.add_heading(title, level=0)
    paragraphs = REPORT.split("\n\n")
    headings = {1: "Objectives", 2: "Method", 3: "Findings", 5: "Recommendations"}
    if i == 2:
        headings[1] = "OBJECTIVES"
    if i == 3:
        headings = {n: f"{j}. {label}" for j, (n, label) in enumerate(headings.items(), 1)}
    if i == 9:
        del headings[1]
    if i in (7, 8):
        paragraphs = paragraphs[:-1]
        paragraphs[-1] = paragraphs[-1].replace("for another week and repeating the count during the same hours.",
                                                "and repeating the count.")
        paragraphs[-1] += " We will check it again." if i == 7 else " We will check it again tomorrow."
    for n, text in enumerate(paragraphs):
        if n in headings:
            doc.add_heading(headings[n], level=2 if i == 2 else 1)
        style = "Body Text" if i == 4 or (i == 10 and n == 3) else "Normal"
        run = doc.add_paragraph(style=style).add_run(text)
        if i != 2:
            run.font.name = "Georgia" if i in (6, 10) and n == 3 else "Arial"
    footer = doc.sections[0].footer.paragraphs[0]
    footer.add_run("Library study   |   ")
    if i == 5:
        footer.add_run("1")
    else:
        field = OxmlElement("w:fldSimple")
        field.set(qn("w:instr"), "NUMPAGES" if i == 9 else "PAGE")
        footer._p.append(field)
    count = sum(len(p.text.split()) for p in doc.paragraphs)
    if i in (7, 8):
        assert count == 292 + i, count
    else:
        assert count > 300
    doc.save(path)


SHEETS = [
    ("Multiplication and SUM with absolute column references", FULL),
    ("Reversed factors and addition of five rows", FULL),
    ("PRODUCT ranges and SUM with a list of cells", FULL),
    ("SUM of two adjacent ranges", FULL),
    ("Equivalent multiplication in parentheses around each operand", FULL),
    ("Reversed order of summands", FULL),
    ("One wrong row reference and one typed value", (4, 4, 4, 2.4, 4)),
    ("One missing formula and a truncated grand total range", (4, 4, 4, 3.2, 0)),
    ("Correct amounts pasted as values", (4, 4, 4, 0, 0)),
    ("Quantity entered incorrectly and wrong header", (4, 0, 0, 4, 4)),
]


def write_sheet(path, i):
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    ET.register_namespace("x", ns[1:-1])
    sheet = "xl/worksheets/sheet1.xml"
    with ZipFile(TEMPLATE) as original, ZipFile(path, "w", ZIP_DEFLATED) as result:
        for part in original.namelist():
            if part != sheet:
                result.writestr(part, original.read(part))
        xml = ET.fromstring(original.read(sheet))
        cells = {c.get("r"): c for c in xml.iter(ns + "c")}

        def set_cell(address, value, formula=None):
            cell = cells[address]
            for item in list(cell):
                cell.remove(item)
            cell.set("t", "str" if isinstance(value, str) else "n")
            if formula:
                ET.SubElement(cell, ns + "f").text = formula
            if value is not None:
                ET.SubElement(cell, ns + "v").text = str(value)

        if i == 10:
            set_cell("B4", 3)
            set_cell("B1", "Stock")
        totals = []
        for n in range(2, 7):
            qty, price = (int(cells[f"{col}{n}"].findtext(ns + "v")) for col in "BC")
            value = qty * price
            formula = {1: "$B@*$C@", 2: "C@*B@", 3: "PRODUCT(B@:C@)", 5: "(B@)*(C@)"}.get(i, "B@*C@")
            if i == 7 and n == 4:
                formula, value = "B4*C3", qty * 350
            if i == 9 or (i == 7 and n == 6):
                formula = ""
            if i == 8 and n == 6:
                formula, value = "", None
            set_cell(f"D{n}", value, formula.replace("@", str(n)))
            totals.append(value or 0)
        formula = {
            1: "SUM($D$2:$D$6)", 2: "D2+D3+D4+D5+D6", 3: "SUM(D2,D3,D4,D5,D6)",
            4: "SUM(D2:D3,D4:D6)", 6: "D6+D5+D4+D3+D2", 8: "SUM(D2:D4)", 9: "",
        }.get(i, "SUM(D2:D6)")
        set_cell("D7", sum(totals[:3] if i == 8 else totals), formula)
        result.writestr(sheet, ET.tostring(xml, encoding="utf-8", xml_declaration=True))


SQL = [
    ("Table-level primary key and out-of-order inserts", FULL),
    ("IN predicate and ascending order by default", FULL),
    ("Qualified column in ORDER BY", FULL),
    ("Order by projected column position", FULL),
    ("Equivalent BETWEEN predicate", FULL),
    ("Missing nonmatching first-year record", (4, 4, 0, 4, 4)),
    ("Column permits nulls", (4, 0, 4, 4, 4)),
    ("Descending sort", (4, 4, 4, 4, 0)),
    ("Omitted ORDER BY", (4, 4, 4, 4, 0)),
    ("Unnecessary LIMIT 2 hides other qualifying students", (4, 4, 4, 4, 0)),
]


def write_sql(path, i):
    rows = ["(103, 'Cara Reyes', 2)", "(104, 'Dan Lim', 3)", "(102, 'Ben Santos', 2)"]
    if i != 6:
        rows.append("(101, 'Ana Cruz', 1)")
    records = ",\n    ".join(rows)
    required = "" if i == 7 else " NOT NULL"
    condition = {2: "year_level IN (2)", 5: "year_level BETWEEN 2 AND 2"}.get(i, "year_level = 2")
    order = {2: "student_id", 3: "s.student_id ASC", 4: "1 ASC",
             8: "student_id DESC", 10: "student_id ASC LIMIT 2"}.get(i, "student_id ASC")
    source = f"""CREATE TABLE students (
    student_id INTEGER NOT NULL,
    full_name VARCHAR(100){required},
    year_level INTEGER NOT NULL,
    PRIMARY KEY (student_id)
);

INSERT INTO students (student_id, full_name, year_level) VALUES
    {records};

SELECT s.student_id, s.full_name
FROM students AS s
WHERE {condition}"""
    if i != 9:
        source += "\nORDER BY " + order
    path.write_text(source + ";\n", encoding="utf-8")


PROGRAMS = [
    ("Generator expression", (4, 4, 12), "py",
     """def count_even(numbers):
    return sum(1 for value in numbers if value % 2 == 0)
"""),
    ("Bitwise parity check with type annotations", (4, 4, 12), "py",
     """def count_even(values: list[int]) -> int:
    evens = [value for value in values if (value & 1) == 0]
    return len(evens)
"""),
    ("Java stream", (4, 4, 12), "java",
     """import java.util.Arrays;

public class Solution {
    public int countEven(int[] values) {
        return (int) Arrays.stream(values).filter(x -> x % 2 == 0).count();
    }
}
"""),
    ("Reverse traversal in C", (4, 4, 12), "c",
     """int count_even(int *values, int size) {
    int total = 0;
    while (size > 0) {
        --size;
        total += (values[size] % 2 == 0);
    }
    return total;
}
"""),
    ("Python with the other permitted name, countEven", (4, 4, 12), "py",
     """def countEven(numbers):
    return sum(n % 2 == 0 for n in numbers)
"""),
    ("Skips zero", (4, 4, 10), "py",
     """def count_even(values):
    total = 0
    for value in values:
        if value and value % 2 == 0:
            total += 1
    return total
"""),
    ("Counts distinct values only", (4, 4, 10), "py",
     """def count_even(numbers):
    return len({n for n in numbers if n % 2 == 0})
"""),
    ("Counts only positive even values in C", (4, 4, 8), "c",
     """int count_even(int values[], int size) {
    int total = 0;
    for (int i = 0; i < size; ++i) {
        if (values[i] > 0 && values[i] % 2 == 0) ++total;
    }
    return total;
}
"""),
    ("Required name but missing input parameter", (4, 0, 0), "py",
     """def count_even():
    numbers = [4, 9, 10]
    return sum(1 for n in numbers if n % 2 == 0)
"""),
    ("Only processes the first four numbers", (4, 4, 8), "py",
     """def count_even(numbers):
    count = 0
    for n in numbers[:4]:
        if n % 2 == 0:
            count += 1
    return count
"""),
]


def main(target):
    key = []
    for i in range(1, 11):
        student = f"2026-{i:05d}"
        folder = target / student
        folder.mkdir(parents=True, exist_ok=True)
        write_word(folder / "Library study.docx", i)
        write_sheet(folder / "Sales Report.xlsx", i)
        write_sql(folder / "enrolment.sql", i)
        description, scores, language, program = PROGRAMS[i - 1]
        name = "Solution.java" if language == "java" else "exercise." + language
        (folder / name).write_text(program, encoding="utf-8")
        for skill, prefix, file, case in [
            ("word", "WP", "Library study.docx", WORDS[i - 1]),
            ("spreadsheet", "SS", "Sales Report.xlsx", SHEETS[i - 1]),
            ("database", "DB", "enrolment.sql", SQL[i - 1]),
            ("programming", "PROG", name, (description, scores)),
        ]:
            label, marks = case
            expected = {f"{prefix}-{n:02d}": mark for n, mark in enumerate(marks, 1)}
            key.append(dict(student=student, skill=skill, file=file, case=label, expected=expected))
    (target / "key.json").write_text(json.dumps(key, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
