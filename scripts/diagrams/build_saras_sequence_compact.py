"""SARAS Sequence Diagrams (Student; Admin & Proctor)
Compact manuscript style matching the reference guide:
- Soft blue/slate rounded headers and database cylinder
- Slender activation bars
- Yellow/amber database table callout boxes on the right
- Tight vertical pitch (23-25px per step) to eliminate whitespace
- Crisp SVG vector + 300+ DPI high-resolution PNG
"""

import os
import subprocess

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sequence-figures")
FONT = "Arial, Helvetica, sans-serif"
MONO = "Consolas, Monaco, monospace"

# Colors matching the reference guide
CLR_ACTOR = "#1e293b"
CLR_BOX_BG = "#e6f0fa"
CLR_BOX_STROKE = "#3b82f6"
CLR_BOX_TEXT = "#1e293b"
CLR_LINE = "#94a3b8"
CLR_MSG_TEXT = "#1e293b"
CLR_ARROW = "#1e293b"
CLR_BAR_BG = "#dbeafe"
CLR_BAR_STROKE = "#3b82f6"

# DB note box colors (pale yellow with amber border)
CLR_DB_BG = "#fef9c3"
CLR_DB_BORDER = "#eab308"
CLR_DB_TEXT = "#78350f"

# Frame colors
CLR_FRAME_BORDER = "#94a3b8"
CLR_FRAME_TAG_BG = "#bfdbfe"
CLR_FRAME_TAG_BORDER = "#3b82f6"
CLR_FRAME_TAG_TEXT = "#1e3a8a"

FS_MSG = 11.0
LH_MSG = 13.5
FS_DB = 9.5
LH_DB = 11.5


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class CompactSeq:
    def __init__(self, parts, width=1160):
        self.width = width
        self.parts = parts  # list of (key, label, kind, x)
        self.x = {k: x for k, _, _, x in parts}
        self.y = 90
        self.step_num = 0
        self.body = []
        self.bars = []  # (k, y_top, y_bot)
        self.frames = []  # stack of (kind, title, y0, [separators])
        self.db_notes = []

    def add_bar(self, k, y_top, y_bot):
        self.bars.append((k, y_top, y_bot))

    def text(self, x, y, s, size=FS_MSG, weight="400", anchor="start", fill=CLR_MSG_TEXT, bg=True):
        if bg:
            w = len(s) * size * 0.55
            bx = x - (w if anchor == "end" else w / 2 if anchor == "middle" else 0)
            self.body.append(
                f'<rect x="{bx - 2:.1f}" y="{y - size + 1.5:.1f}" width="{w + 4:.1f}" height="{size + 2:.1f}" fill="#FFFFFF" opacity="0.95"/>'
            )
        self.body.append(
            f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" font-family="{FONT}">{esc(s)}</text>'
        )

    def msg(self, a, b, label, ret=False, db_table=None, active_span=None):
        if not ret:
            self.step_num += 1
            label = f"{self.step_num}. {label}"

        lines = label.split("\n")
        x1, x2 = self.x[a], self.x[b]

        # Calculate text position
        text_y = self.y
        tx = min(x1, x2) + 8
        for i, ln in enumerate(lines):
            self.text(tx, text_y + LH_MSG * i, ln, size=FS_MSG)

        arrow_y = text_y + LH_MSG * (len(lines) - 1) + 8

        # Arrow line coordinates (touch activation bar edge if applicable)
        d = 1 if x2 > x1 else -1
        # Start coordinate
        start_x = x1 + (5 if d > 0 else -5) if a != "S" and a != "AD" and a != "PR" else x1
        # End coordinate
        end_x = x2 - (5 if d > 0 else -5) if b != "S" and b != "AD" and b != "PR" else x2

        dash = ' stroke-dasharray="4 3"' if ret else ""
        self.body.append(
            f'<line x1="{start_x:.1f}" y1="{arrow_y:.1f}" x2="{end_x:.1f}" y2="{arrow_y:.1f}" stroke="{CLR_ARROW}" stroke-width="1.2"{dash}/>'
        )

        # Arrowhead
        if ret:
            # Open arrowhead
            self.body.append(
                f'<path d="M {end_x - d * 7:.1f} {arrow_y - 4:.1f} L {end_x:.1f} {arrow_y:.1f} L {end_x - d * 7:.1f} {arrow_y + 4:.1f}" fill="none" stroke="{CLR_ARROW}" stroke-width="1.2"/>'
            )
        else:
            # Filled triangle arrowhead
            self.body.append(
                f'<polygon points="{end_x:.1f},{arrow_y:.1f} {end_x - d * 8:.1f},{arrow_y - 4:.1f} {end_x - d * 8:.1f},{arrow_y + 4:.1f}" fill="{CLR_ARROW}"/>'
            )

        # If there is a database table note
        if db_table:
            self.draw_db_note(arrow_y, db_table)

        self.y = arrow_y + 20

    def self_msg(self, a, label, is_step=True):
        if is_step:
            self.step_num += 1
            label = f"{self.step_num}. {label}"

        lines = label.split("\n")
        x = self.x[a]

        for i, ln in enumerate(lines):
            self.text(x + 12, self.y + LH_MSG * i, ln, size=FS_MSG)

        top_y = self.y + LH_MSG * (len(lines) - 1) + 6
        bot_y = top_y + 12

        # Elbow loop
        self.body.append(
            f'<path d="M {x + 5} {top_y} H {x + 24} V {bot_y} H {x + 6}" fill="none" stroke="{CLR_ARROW}" stroke-width="1.2"/>'
        )
        self.body.append(
            f'<polygon points="{x + 6},{bot_y} {x + 12},{bot_y - 3.5} {x + 12},{bot_y + 3.5}" fill="{CLR_ARROW}"/>'
        )

        self.y = bot_y + 20

    def draw_db_note(self, y_mid, text_str):
        # Pale yellow note box on the right of DB lifeline
        db_x = self.x["B"]
        lines = text_str.split("\n")
        box_w = max(len(ln) for ln in lines) * (FS_DB * 0.58) + 14
        box_h = len(lines) * LH_DB + 6
        bx = db_x + 9
        by = y_mid - box_h / 2

        # Connector dotted line from DB lifeline to box
        self.body.append(
            f'<line x1="{db_x}" y1="{y_mid:.1f}" x2="{bx}" y2="{y_mid:.1f}" stroke="{CLR_DB_BORDER}" stroke-width="1" stroke-dasharray="2 2"/>'
        )

        # Note box
        self.body.append(
            f'<rect x="{bx:.1f}" y="{by:.1f}" width="{box_w:.1f}" height="{box_h:.1f}" rx="3" ry="3" fill="{CLR_DB_BG}" stroke="{CLR_DB_BORDER}" stroke-width="1"/>'
        )

        # Text inside note box
        for i, ln in enumerate(lines):
            self.body.append(
                f'<text x="{bx + 6:.1f}" y="{by + 10.5 + i * LH_DB:.1f}" font-size="{FS_DB}" font-family="{MONO}" fill="{CLR_DB_TEXT}">{esc(ln)}</text>'
            )

    def frame(self, kind, title):
        self.y += 4
        self.frames.append([kind, title, self.y, []])
        self.y += 24

    def guard(self, g, first=False):
        f = self.frames[-1]
        if not first:
            f[3].append(self.y - 8)
            self.y += 10
        self.text(26, self.y, f"[{g}]", size=FS_MSG, weight="700", bg=False)
        self.y += 16

    def end(self):
        kind, title, y0, seps = self.frames.pop()
        y1 = self.y - 6
        x0, x1 = 14, self.width - 14

        # Outer border
        self.body.append(
            f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{CLR_FRAME_BORDER}" stroke-width="1.1"/>'
        )

        # Top-left tag box
        tag_w = 28 if len(kind) <= 3 else 36
        self.body.append(
            f'<rect x="{x0}" y="{y0}" width="{tag_w}" height="17" rx="2" fill="{CLR_FRAME_TAG_BG}" stroke="{CLR_FRAME_TAG_BORDER}" stroke-width="1.1"/>'
        )
        self.body.append(
            f'<text x="{x0 + tag_w / 2:.1f}" y="{y0 + 12:.1f}" font-size="10" font-weight="700" fill="{CLR_FRAME_TAG_TEXT}" text-anchor="middle" font-family="{FONT}">{kind}</text>'
        )

        # Title next to tag
        self.body.append(
            f'<text x="{x0 + tag_w + 8:.1f}" y="{y0 + 12.5:.1f}" font-size="11" font-weight="700" fill="{CLR_ACTOR}" font-family="{FONT}">{esc(title)}</text>'
        )

        # Dashed dividers
        for s in seps:
            self.body.append(
                f'<line x1="{x0}" y1="{s}" x2="{x1}" y2="{s}" stroke="{CLR_FRAME_BORDER}" stroke-width="1" stroke-dasharray="4 4"/>'
            )

        self.y += 10

    def headers(self):
        h = []
        for k, label, kind, x in self.parts:
            lines = label.split("\n")
            if kind == "actor":
                # Actor stick figure matching reference guide
                h.append(
                    f'<circle cx="{x}" cy="16" r="6" fill="#FFFFFF" stroke="{CLR_ACTOR}" stroke-width="1.4"/>'
                    f'<line x1="{x}" y1="22" x2="{x}" y2="38" stroke="{CLR_ACTOR}" stroke-width="1.4"/>'
                    f'<line x1="{x - 10}" y1="28" x2="{x + 10}" y2="28" stroke="{CLR_ACTOR}" stroke-width="1.4"/>'
                    f'<line x1="{x}" y1="38" x2="{x - 7}" y2="52" stroke="{CLR_ACTOR}" stroke-width="1.4"/>'
                    f'<line x1="{x}" y1="38" x2="{x + 7}" y2="52" stroke="{CLR_ACTOR}" stroke-width="1.4"/>'
                )
                h.append(
                    f'<text x="{x}" y="67" font-size="11" font-weight="700" text-anchor="middle" fill="{CLR_ACTOR}" font-family="{FONT}">{esc(label)}</text>'
                )
            elif kind == "db":
                # Database cylinder matching guide
                h.append(
                    f'<path d="M {x - 30} 22 V 48 A 30 7 0 0 0 {x + 30} 48 V 22" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.3"/>'
                    f'<ellipse cx="{x}" cy="22" rx="30" ry="7" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.3"/>'
                )
                h.append(
                    f'<text x="{x}" y="42" font-size="11" font-weight="700" text-anchor="middle" fill="{CLR_BOX_TEXT}" font-family="{FONT}">{esc(label)}</text>'
                )
            else:
                # Rounded soft-blue module box
                w = max(len(l) for l in lines) * 7.5 + 20
                w = max(w, 88)
                box_h = 42
                by = 14
                h.append(
                    f'<rect x="{x - w / 2:.1f}" y="{by}" width="{w:.1f}" height="{box_h}" rx="6" ry="6" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.3"/>'
                )
                # Multiline text inside box
                for i, l in enumerate(lines):
                    yy = by + 20 - (len(lines) - 1) * 6.5 + i * 13
                    h.append(
                        f'<text x="{x}" y="{yy:.1f}" font-size="10.5" font-weight="600" text-anchor="middle" fill="{CLR_BOX_TEXT}" font-family="{FONT}">{esc(l)}</text>'
                    )
        return h

    def render(self, slug):
        height = self.y + 12

        # Lifelines
        life = []
        for k, _, kind, x in self.parts:
            y_start = 72 if kind == "actor" else 58
            life.append(
                f'<line x1="{x}" y1="{y_start}" x2="{x}" y2="{height - 8}" stroke="{CLR_LINE}" stroke-width="1.1" stroke-dasharray="4 4"/>'
            )

        # Activation bars
        bar_svg = []
        for k, y_t, y_b in self.bars:
            bx = self.x[k]
            bar_svg.append(
                f'<rect x="{bx - 5}" y="{y_t}" width="10" height="{y_b - y_t}" rx="2" ry="2" fill="{CLR_BAR_BG}" stroke="{CLR_BAR_STROKE}" stroke-width="1.1"/>'
            )

        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{height}" viewBox="0 0 {self.width} {height}" font-family="{FONT}">'
            f'<rect width="{self.width}" height="{height}" fill="#FFFFFF"/>'
            + "".join(life)
            + "".join(bar_svg)
            + "".join(self.headers())
            + "".join(self.body)
            + "</svg>"
        )

        os.makedirs(OUT_DIR, exist_ok=True)
        svg_path = os.path.join(OUT_DIR, slug + ".svg")
        with open(svg_path, "w", encoding="utf-8") as fh:
            fh.write(svg)

        html = svg_path.replace(".svg", ".render.html")
        with open(html, "w", encoding="utf-8") as fh:
            fh.write(f'<html><body style="margin:0; background:#fff">{svg}</body></html>')

        chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
        if not os.path.exists(chrome):
            chrome = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

        iw = int(round(self.width))
        ih = int(round(height))
        subprocess.run(
            [
                chrome,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--force-device-scale-factor=3",
                f"--window-size={iw},{ih}",
                f"--screenshot={svg_path[:-4]}.png",
                "file:///" + html.replace("\\", "/"),
            ],
            check=True,
            capture_output=True,
        )
        os.remove(html)


def generate_student():
    # 7 lifelines matching guide layout
    # S=Student, W=Web App, G=API Gateway, Q=Queue Worker, D=Deterministic Evaluator, A=AI Engine, B=Database
    s = CompactSeq(
        [
            ("S", "Student", "actor", 50),
            ("W", "SARAS\nWeb App", "box", 185),
            ("G", "API\nGateway", "box", 330),
            ("Q", "Grading\nWorker", "box", 480),
            ("D", "Deterministic\nEvaluator", "box", 645),
            ("A", "AI Engine\n(Ollama)", "box", 810),
            ("B", "Database", "db", 965),
        ],
        width=1160,
    )

    # Activation bars
    s.add_bar("W", 88, 190)
    s.add_bar("G", 108, 172)
    s.add_bar("W", 205, 345)
    s.add_bar("G", 245, 325)
    s.add_bar("Q", 290, 680)
    s.add_bar("D", 365, 535)
    s.add_bar("A", 555, 600)
    s.add_bar("W", 665, 715)

    # Workflow steps
    s.msg("S", "W", "Select active Revalida exam")
    s.msg("W", "G", "GET /exams/{id}/details")
    s.msg("G", "B", "Query exam details & rubric criteria", db_table="exams, exam_skills,\nrubric_criteria")
    s.msg("B", "G", "Return exam data & rubric criteria", ret=True)
    s.msg("G", "W", "Deliver instructions & rubric", ret=True)

    s.msg("S", "W", "Upload deliverable (.docx, .xlsx, code, .sql)")
    s.self_msg("W", "Validate file format & size (< 50 MB)")
    s.msg("W", "G", "POST /submissions (multipart upload)")
    s.msg("G", "B", "Validate eligibility & store files", db_table="submissions,\nsubmission_files")
    s.msg("G", "Q", "Dispatch async grading job")
    s.msg("G", "W", "202 Accepted (submission queued)", ret=True)
    s.msg("W", "S", "Display \"Submission Queued\"", ret=True)

    s.msg("Q", "B", "Set status = 'processing'", db_table="submissions table")
    s.msg("Q", "D", "Execute deterministic evaluation")

    # Frame: alt Skill-Specific Automated Evaluation
    s.frame("alt", "Skill-Specific Automated Evaluation")
    s.guard("word", first=True)
    s.self_msg("D", "Validate heading hierarchy, margins & word count")
    s.guard("spreadsheet")
    s.self_msg("D", "Parse formulas, sheet structures & numeric ranges")
    s.guard("programming")
    s.self_msg("D", "Execute test_cases in Judge0 secure sandbox")
    s.guard("database")
    s.self_msg("D", "Validate DDL schema, constraints & SQL queries")
    s.end()

    s.msg("D", "B", "Store deterministic check results", db_table="deterministic_checks")
    s.msg("D", "Q", "Return pass ratio & AST metrics", ret=True)

    s.msg("Q", "A", "Request rubric-based qualitative assessment")

    # Frame: alt AI Engine Availability
    s.frame("alt", "AI Engine Availability")
    s.guard("AI responds", first=True)
    s.msg("A", "Q", "Return rubric scores, confidence & feedback (JSON)", ret=True)
    s.guard("offline / timeout")
    s.self_msg("Q", "Heuristic fallback: score = 60 + (passed / total × 35)")
    s.end()

    s.msg("Q", "B", "Store AI assessment scores & feedback", db_table="ai_assessments")
    s.msg("Q", "B", "Insert provisional score (status = provisional)", db_table="final_scores table")
    s.msg("Q", "W", "Push completion status via WebSocket", ret=True)
    s.msg("W", "S", "Display provisional score & rubric breakdown", ret=True)

    s.render("saras-sequence-student")


def generate_admin_proctor():
    # 6 lifelines matching guide layout
    # AD=Admin, PR=Proctor, P=Web Portal, V=Admin & Proctor API, E=Scoring & Audit Engine, B=Database
    s = CompactSeq(
        [
            ("AD", "Admin", "actor", 50),
            ("PR", "Proctor", "actor", 145),
            ("P", "SARAS\nWeb Portal", "box", 285),
            ("V", "Admin & Proctor\nAPI Service", "box", 485),
            ("E", "Scoring &\nAudit Engine", "box", 715),
            ("B", "Database", "db", 945),
        ],
        width=1160,
    )

    # Activation bars
    s.add_bar("P", 88, 140)
    s.add_bar("V", 108, 135)
    s.add_bar("P", 155, 235)
    s.add_bar("V", 195, 230)
    s.add_bar("P", 250, 310)
    s.add_bar("V", 270, 305)
    s.add_bar("P", 330, 410)
    s.add_bar("V", 350, 400)
    s.add_bar("P", 425, 495)
    s.add_bar("E", 445, 490)
    s.add_bar("P", 515, 755)
    s.add_bar("V", 550, 580)
    s.add_bar("V", 625, 655)
    s.add_bar("V", 700, 730)
    s.add_bar("P", 770, 860)
    s.add_bar("V", 790, 855)

    # Admin configuration
    s.msg("AD", "P", "Sign in & open Admin Console")
    s.msg("P", "V", "Create exam (date, deadline, target skills)")
    s.msg("V", "B", "Insert exam configuration", db_table="exams, exam_skills")

    # Loop: For each skill area
    s.frame("loop", "For each skill area")
    s.msg("AD", "P", "Define rubric criteria & test cases")
    s.msg("P", "V", "POST /rubrics (criteria, weights, test cases)")
    s.msg("V", "B", "Store rubrics & criteria", db_table="rubrics, rubric_criteria,\ntest_cases")
    s.end()

    s.msg("AD", "P", "Assign lab rooms, proctors & seat rosters")
    s.msg("P", "V", "Save room assignments & publish exam")
    s.msg("V", "B", "Insert rosters & activate exam", db_table="room_assignments,\nexams table")
    s.msg("P", "AD", "Display \"Exam Published & Scheduled\"", ret=True)

    # Proctor review queue
    s.msg("PR", "P", "Open Proctor Review Queue")
    s.msg("P", "V", "GET /submissions?status=provisional")
    s.msg("V", "B", "Query provisional submissions", db_table="submissions table\n(status = provisional)")
    s.msg("B", "V", "Return submissions with check & AI scores", ret=True)
    s.msg("V", "P", "Render review queue", ret=True)

    s.msg("PR", "P", "Open submission for verification")
    s.msg("P", "E", "Fetch deliverable files, check results & AI reasoning")
    s.msg("E", "B", "Query files, checks & AI analysis", db_table="submission_files,\ndeterministic_checks,\nai_assessments")
    s.msg("E", "P", "Deliver consolidated audit inspection view", ret=True)

    # Human-in-the-loop Proctor decision
    s.frame("alt", "Human-in-the-Loop Proctor Decision")
    s.guard("confirm score", first=True)
    s.msg("PR", "P", "Accept provisional score")
    s.msg("P", "V", "Confirm score")
    s.msg("V", "B", "Set final_scores.status = 'confirmed'", db_table="final_scores table")

    s.guard("override score")
    s.msg("PR", "P", "Enter score override & justification")
    s.msg("P", "V", "Submit score adjustment")
    s.msg("V", "B", "Update score & log override audit trail", db_table="final_scores,\nscore_audit_logs")

    s.guard("flag submission")
    s.msg("PR", "P", "Flag submission for disciplinary investigation")
    s.msg("P", "V", "Submit flag")
    s.msg("V", "B", "Set submissions.status = 'flagged'", db_table="submissions table")
    s.end()

    # Grade finalization & certification
    s.msg("AD", "P", "Trigger official grade release")
    s.msg("P", "V", "POST /grades/release")
    s.msg("V", "B", "Lock final scores & log release event", db_table="final_scores (graded),\naudit_logs")
    s.msg("V", "B", "Generate tamper-proof Revalida certificates", db_table="revalida_certificates")
    s.msg("P", "AD", "Display \"Grades Released & Certificates Generated\"", ret=True)

    s.render("saras-sequence-admin-proctor")


if __name__ == "__main__":
    generate_student()
    generate_admin_proctor()
    print("Successfully generated compact sequence diagrams!")
