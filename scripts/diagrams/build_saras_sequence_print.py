"""SARAS sequence diagrams (Student; Admin & Proctor) in the same print style as the ERD figures.

No title or caption is baked in; the manuscript supplies the caption. Margins are kept tight.
Table names match the migrations in server-backend/database/migrations.
"""
import os
import subprocess

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sequence-figures")
FONT = "Arial, Helvetica, sans-serif"
INK = "#111111"
MUTED = "#555555"
FS = 19          # message font size
LH = 23          # line height for multi-line labels
TOP = 112        # first message baseline area below headers


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Seq:
    def __init__(self, parts, width):
        # parts: list of (key, label, kind) kind in actor|box|db; x assigned evenly
        self.width = width
        n = len(parts)
        left, right = 80, width - 110
        self.x = {}
        self.parts = parts
        for i, (k, _, _) in enumerate(parts):
            self.x[k] = left + (right - left) * i / (n - 1)
        self.y = TOP
        self.n = 0
        self.body = []
        self.frames = []

    def text(self, x, y, s, size=FS, weight="400", anchor="start", fill=INK, bg=True):
        if bg:
            w = len(s) * size * 0.52
            bx = x - (w if anchor == "end" else w / 2 if anchor == "middle" else 0)
            self.body.append(f'<rect x="{bx - 3:.1f}" y="{y - size + 2:.1f}" width="{w + 6:.1f}" height="{size + 4}" fill="#FFFFFF"/>')
        self.body.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')

    def msg(self, a, b, label, ret=False):
        if not ret:
            self.n += 1
            label = f"{self.n}. {label}"
        lines = label.split("\n")
        x1, x2 = self.x[a], self.x[b]
        tx = min(x1, x2) + 10
        for i, ln in enumerate(lines):
            self.text(tx, self.y + LH * i, ln)
        ly = self.y + LH * (len(lines) - 1) + 10
        dash = ' stroke-dasharray="7 5"' if ret else ""
        self.body.append(f'<line x1="{x1}" y1="{ly}" x2="{x2}" y2="{ly}" stroke="{INK}" stroke-width="1.8"{dash}/>')
        d = 1 if x2 > x1 else -1
        if ret:
            self.body.append(f'<path d="M {x2 - d * 13} {ly - 7} L {x2} {ly} L {x2 - d * 13} {ly + 7}" fill="none" stroke="{INK}" stroke-width="1.8"/>')
        else:
            self.body.append(f'<path d="M {x2 - d * 14} {ly - 7} L {x2} {ly} L {x2 - d * 14} {ly + 7} Z" fill="{INK}"/>')
        self.y = ly + 34

    def self_msg(self, a, label):
        self.n += 1
        lines = f"{self.n}. {label}".split("\n")
        x = self.x[a]
        for i, ln in enumerate(lines):
            self.text(x + 10, self.y + LH * i, ln)
        top = self.y + LH * (len(lines) - 1) + 8
        self.body.append(f'<path d="M {x} {top} H {x + 36} V {top + 18} H {x + 3}" fill="none" stroke="{INK}" stroke-width="1.8"/>')
        self.body.append(f'<path d="M {x + 15} {top + 11} L {x + 2} {top + 18} L {x + 15} {top + 25} Z" fill="{INK}"/>')
        self.y = top + 18 + 34

    def frame(self, kind, title):
        self.y += 2
        self.frames.append([kind, title, self.y, []])
        self.y += 52

    def guard(self, g, first=False):
        f = self.frames[-1]
        if not first:
            f[3].append(self.y - 14)
            self.y += 12
        self.text(30, self.y, f"[{g}]", size=17, weight="700", bg=False)
        self.y += 28

    def end(self):
        kind, title, y0, seps = self.frames.pop()
        y1 = self.y - 16
        x0, x1 = 18, self.width - 18
        self.body.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{INK}" stroke-width="1.4"/>')
        tw = 14 + len(kind) * 11
        self.body.append(f'<path d="M {x0} {y0 + 28} H {x0 + tw} L {x0 + tw + 10} {y0 + 18} V {y0} " fill="#FFFFFF" stroke="{INK}" stroke-width="1.4"/>')
        self.body.append(f'<text x="{x0 + 8}" y="{y0 + 20}" font-size="16" font-weight="700" fill="{INK}">{kind}</text>')
        self.body.append(f'<text x="{x0 + tw + 20}" y="{y0 + 20}" font-size="17" font-weight="700" fill="{INK}">{esc(title)}</text>')
        for s in seps:
            self.body.append(f'<line x1="{x0}" y1="{s}" x2="{x1}" y2="{s}" stroke="{INK}" stroke-width="1.2" stroke-dasharray="8 6"/>')
        self.y += 16

    def headers(self):
        h = []
        for k, label, kind in self.parts:
            x = self.x[k]
            lines = label.split("\n")
            if kind == "actor":
                h.append(f'<circle cx="{x}" cy="18" r="9" fill="#FFFFFF" stroke="{INK}" stroke-width="1.8"/>'
                         f'<path d="M {x} 27 V 48 M {x - 14} 34 H {x + 14} M {x} 48 L {x - 11} 64 M {x} 48 L {x + 11} 64" fill="none" stroke="{INK}" stroke-width="1.8"/>')
                h.append(f'<text x="{x}" y="88" font-size="19" font-weight="700" text-anchor="middle" fill="{INK}">{esc(label)}</text>')
            elif kind == "db":
                h.append(f'<path d="M {x - 52} 18 V 70 A 52 10 0 0 0 {x + 52} 70 V 18" fill="#FFFFFF" stroke="{INK}" stroke-width="1.8"/>'
                         f'<ellipse cx="{x}" cy="18" rx="52" ry="10" fill="#FFFFFF" stroke="{INK}" stroke-width="1.8"/>')
                h.append(f'<text x="{x}" y="56" font-size="18" font-weight="700" text-anchor="middle" fill="{INK}">{esc(label)}</text>')
            else:
                w = max(len(l) for l in lines) * 10.5 + 26
                h.append(f'<rect x="{x - w / 2}" y="10" width="{w}" height="70" fill="{"#1F2937"}" stroke="{INK}" stroke-width="1.6"/>')
                for i, l in enumerate(lines):
                    yy = 45 - (len(lines) - 1) * 11 + i * 22 + 6
                    h.append(f'<text x="{x}" y="{yy}" font-size="18" font-weight="700" text-anchor="middle" fill="#FFFFFF">{esc(l)}</text>')
        return h

    def render(self, slug):
        height = self.y + 6
        life = [f'<line x1="{self.x[k]}" y1="{92 if kind != "actor" else 96}" x2="{self.x[k]}" y2="{height - 6}" stroke="#888888" stroke-width="1.3" stroke-dasharray="6 5"/>'
                for k, _, kind in self.parts]
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{height}" viewBox="0 0 {self.width} {height}" font-family="{FONT}">'
               f'<rect width="{self.width}" height="{height}" fill="#FFFFFF"/>' + "".join(life) + "".join(self.headers()) + "".join(self.body) + "</svg>")
        os.makedirs(OUT_DIR, exist_ok=True)
        svg_path = os.path.join(OUT_DIR, slug + ".svg")
        with open(svg_path, "w", encoding="utf-8") as fh:
            fh.write(svg)
        html = svg_path.replace(".svg", ".render.html")
        with open(html, "w", encoding="utf-8") as fh:
            fh.write(f'<html><body style="margin:0">{svg}</body></html>')
        chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
        if not os.path.exists(chrome):
            chrome = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
        subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=3",
                        f"--window-size={self.width},{height}", f"--screenshot={svg_path[:-4]}.png",
                        "file:///" + html.replace("\\", "/")], check=True, capture_output=True)
        os.remove(html)


def student():
    s = Seq([("S", "Student", "actor"), ("W", "Web App", "box"), ("G", "API Gateway", "box"),
             ("Q", "Queue &\nWorker", "box"), ("D", "Deterministic\nEvaluator", "box"),
             ("A", "AI Engine\n(Ollama)", "box"), ("B", "Database", "db")], 1500)
    s.msg("S", "W", "Select active Revalida exam")
    s.msg("W", "G", "GET exam details")
    s.msg("G", "B", "Query exams, exam_skills, rubric_criteria")
    s.msg("B", "G", "Exam and rubric data", ret=True)
    s.msg("G", "W", "Starter files, instructions", ret=True)
    s.msg("S", "W", "Upload deliverable\n(.docx, .xlsx, code, .sql)")
    s.self_msg("W", "Check file type and size (max 50 MB)")
    s.msg("W", "G", "POST /submissions")
    s.msg("G", "B", "Check deadline and attempt eligibility")
    s.msg("G", "B", "Insert submissions, submission_files")
    s.msg("G", "Q", "Dispatch grading job")
    s.msg("G", "W", "202 Accepted + submission ID", ret=True)
    s.msg("W", "S", "\"Submission queued\"", ret=True)
    s.msg("Q", "B", "Set submissions.status = processing")
    s.msg("Q", "D", "Run checks for skill area")
    s.frame("alt", "Skill area")
    s.guard("word", first=True)
    s.self_msg("D", "Validate headings, margins, layout")
    s.guard("spreadsheet")
    s.self_msg("D", "Parse formulas and charts")
    s.guard("programming")
    s.self_msg("D", "Run test_cases in Judge0 sandbox")
    s.guard("database")
    s.self_msg("D", "Verify DDL, keys, query output")
    s.end()
    s.msg("D", "B", "Insert deterministic_checks")
    s.msg("D", "Q", "Check summary, pass ratio", ret=True)
    s.msg("Q", "A", "Request rubric evaluation")
    s.frame("alt", "AI availability")
    s.guard("AI responds", first=True)
    s.msg("A", "Q", "Scores, confidence, feedback (JSON)", ret=True)
    s.guard("timeout / offline")
    s.self_msg("Q", "Fallback score = 60 + (passed / total × 35)")
    s.end()
    s.msg("Q", "B", "Insert ai_assessments")
    s.msg("Q", "B", "Insert final_scores (status = provisional)")
    s.msg("Q", "W", "Push status update", ret=True)
    s.msg("W", "S", "Provisional score (pending review)", ret=True)
    s.render("saras-sequence-student")


def admin_proctor():
    s = Seq([("AD", "Admin", "actor"), ("PR", "Proctor", "actor"), ("P", "Web Portal", "box"),
             ("V", "Admin & Proctor\nService", "box"), ("E", "Scoring\nEngine", "box"), ("B", "Database", "db")], 1500)
    s.msg("AD", "P", "Sign in, open Admin Console")
    s.msg("P", "V", "Create exam (date, deadline, skills)")
    s.msg("V", "B", "Insert exams, exam_skills")
    s.frame("loop", "For each skill area")
    s.msg("AD", "P", "Define rubric criteria, test cases")
    s.msg("P", "V", "Save rubric")
    s.msg("V", "B", "Insert rubrics, rubric_criteria, test_cases")
    s.end()
    s.msg("AD", "P", "Assign rooms, proctors, seats")
    s.msg("P", "V", "Save room assignments")
    s.msg("V", "B", "Insert room_assignments; exams.status = active")
    s.msg("P", "AD", "\"Exam published\"", ret=True)
    s.msg("PR", "P", "Open review queue")
    s.msg("P", "V", "GET provisional submissions")
    s.msg("V", "B", "Query submissions (status = provisional)")
    s.msg("B", "V", "Submissions with check and AI scores", ret=True)
    s.msg("V", "P", "Review queue", ret=True)
    s.msg("PR", "P", "Open a submission")
    s.msg("P", "E", "Get files, check results, AI feedback")
    s.msg("E", "B", "Read submission_files,\ndeterministic_checks, ai_assessments")
    s.msg("E", "P", "Audit view", ret=True)
    s.frame("alt", "Proctor decision")
    s.guard("confirm", first=True)
    s.msg("PR", "P", "Accept provisional score")
    s.msg("P", "V", "Confirm score")
    s.msg("V", "B", "final_scores.status = confirmed")
    s.guard("override")
    s.msg("PR", "P", "Enter new score and reason")
    s.msg("P", "V", "Submit override")
    s.msg("V", "B", "Update final_scores; insert score_audit_logs")
    s.guard("flag")
    s.msg("PR", "P", "Flag submission")
    s.msg("P", "V", "Submit flag")
    s.msg("V", "B", "submissions.status = flagged")
    s.end()
    s.msg("AD", "P", "Release grades")
    s.msg("P", "V", "POST /grades/release")
    s.msg("V", "B", "Lock final_scores (graded); insert audit_logs")
    s.msg("V", "B", "Insert revalida_certificates (passing students)")
    s.msg("P", "AD", "Release confirmed", ret=True)
    s.render("saras-sequence-admin-proctor")


if __name__ == "__main__":
    student()
    admin_proctor()
    print("written to", OUT_DIR)
