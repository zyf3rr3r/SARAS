"""Validate locally downloaded demo PDFs against the checked release records."""

import json
from pathlib import Path
import re

import pymupdf

ROOT = Path(__file__).resolve().parents[2] / ".tmp_verify" / "demo" / "results"
LABELS = {
    "word": "Word Processing",
    "spreadsheet": "Spreadsheet",
    "database": "Database",
    "programming": "Programming",
}


def read_pdf(path):
    with pymupdf.open(path) as pdf:
        pages = [page.get_text() for page in pdf]
        assert pages and all(page.strip() for page in pages), path
        return " ".join(" ".join(pages).split())


def verify_result(path, student, name, reviewer, scores):
    text = read_pdf(path)
    for field in (student, name, reviewer, "INDIVIDUAL REVALIDA RESULT", "OFFICIALLY RELEASED"):
        assert field in text, (path, field)
    assert text.count("Calculated Total") == len(scores), path
    for skill, label in LABELS.items():
        points = scores[skill]
        expected = f"{points:.1f} / 20.0 {points * 5:.1f}%"
        assert re.search(r"Calculated Total . " + label + r" [^)]*\) " + re.escape(expected), text), (path, expected)


def main():
    reports = json.loads((ROOT / "scores.json").read_text(encoding="utf-8"))
    assert {r["student"] for r in reports} == {"2026-00002", "2026-00004"}
    for report in reports:
        student = report["student"]
        exam = report["exam"]
        name = "Practice Student " + student[-1]
        reviewer = "Demo " + report["reviewer"].title()
        scores = report["scores"]
        verify_result(ROOT / report["reportName"], student, name, reviewer, scores)
        for skill, points in scores.items():
            sheet = read_pdf(ROOT / f"{student}-{skill}.pdf")
            fields = [student, name, exam, reviewer, skill.upper() + " COMPETENCY",
                      f"{points:.1f} / 20.0 {points * 5:.1f}% OFFICIALLY RELEASED"]
            for field in fields:
                assert field in sheet, (student, skill, field)
        roster = read_pdf(ROOT / f"{exam}-roster.pdf")
        values = " ".join(f"{scores[skill]:.1f}" for skill in LABELS)
        assert exam in roster and f"{student} {name} Unassigned {values} Unconfigured RELEASED" in roster
        if exam == "DEMO-A":
            assert "Grading Sample Unassigned N/A N/A N/A N/A Unconfigured PENDING" in roster
        room = read_pdf(ROOT / f"{exam}-room.pdf")
        assert student in room and reviewer in room and "Seat PC-" + student[-1] in room
        print(student, "result, four assessment sheets, room and grade roster passed")


if __name__ == "__main__":
    main()
