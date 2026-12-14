"""SARAS Ultra-Compact Sequence Diagrams (Student; Admin & Proctor)
Designed to match the reference guide in media_1791384401366.png:
- Tight vertical pitch eliminating whitespace while maintaining perfect legibility
- Clean visual hierarchy with zero element/text collisions
- Dynamic activation bars strictly aligned with request/response spans
- Pale yellow / cream database table callouts with amber borders
- Framed alt/loop blocks with blue tag badges and dashed separators
- Rendered at 300+ DPI (3x scale) via headless Chrome
"""

import os
import subprocess

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sequence-figures")
FONT = "Arial, Helvetica, sans-serif"
MONO = "Consolas, Monaco, monospace"

# Styling matching the user's reference guide
CLR_ACTOR = "#1e293b"
CLR_BOX_BG = "#eaf2fb"
CLR_BOX_STROKE = "#3b82f6"
CLR_BOX_TEXT = "#1e293b"
CLR_LINE = "#94a3b8"
CLR_MSG_TEXT = "#0f172a"
CLR_ARROW = "#1e293b"
CLR_BAR_BG = "#dbeafe"
CLR_BAR_STROKE = "#3b82f6"

# Database note boxes (pale yellow with amber border)
CLR_DB_BG = "#fef9c3"
CLR_DB_BORDER = "#d97706"
CLR_DB_TEXT = "#78350f"

# Frame colors
CLR_FRAME_BORDER = "#94a3b8"
CLR_FRAME_TAG_BG = "#bfdbfe"
CLR_FRAME_TAG_BORDER = "#3b82f6"
CLR_FRAME_TAG_TEXT = "#1e3a8a"

FS_MSG = 10.0
LH_MSG = 12.0
FS_DB = 9.0
LH_DB = 11.0


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class TightSeq:
    def __init__(self, parts, width=1100):
        self.width = width
        self.parts = parts  # (key, label, kind, x)
        self.x = {k: x for k, _, _, x in parts}
        self.y = 70
        self.step_num = 0
        self.body = []
        self.active_starts = {}  # k -> list of y_starts
        self.bars = []  # (k, y_top, y_bot)
        self.frames = []  # stack of [kind, title, y0, [separators]]

    def start_act(self, k, y=None):
        cur_y = y if y is not None else self.y
        if k not in self.active_starts:
            self.active_starts[k] = []
        self.active_starts[k].append(cur_y)

    def end_act(self, k, y=None):
        cur_y = y if y is not None else self.y
        if k in self.active_starts and self.active_starts[k]:
            y_start = self.active_starts[k].pop()
            self.bars.append((k, y_start, cur_y))

    def text(self, x, y, s, size=FS_MSG, weight="400", anchor="start", fill=CLR_MSG_TEXT, bg=True):
        if bg:
            w = len(s) * size * 0.54
            bx = x - (w if anchor == "end" else w / 2 if anchor == "middle" else 0)
            self.body.append(
                f'<rect x="{bx - 2:.1f}" y="{y - size + 1:.1f}" width="{w + 4:.1f}" height="{size + 2:.1f}" fill="#FFFFFF" opacity="0.95"/>'
            )
        self.body.append(
            f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" font-family="{FONT}">{esc(s)}</text>'
        )

    def msg(self, a, b, label, ret=False, db_table=None, step_label=None, extra_gap=0):
        if step_label:
            full_label = f"{step_label}. {label}"
        elif not ret:
            self.step_num += 1
            full_label = f"{self.step_num}. {label}"
        else:
            full_label = label

        lines = full_label.split("\n")
        x1, x2 = self.x[a], self.x[b]

        text_y = self.y
        tx = min(x1, x2) + 6
        for i, ln in enumerate(lines):
            self.text(tx, text_y + LH_MSG * i, ln, size=FS_MSG)

        arrow_y = text_y + LH_MSG * (len(lines) - 1) + 6

        d = 1 if x2 > x1 else -1
        is_actor_a = a in ("S", "AD", "PR")
        is_actor_b = b in ("S", "AD", "PR")

        start_x = x1 if is_actor_a else x1 + (4.5 if d > 0 else -4.5)
        end_x = x2 if is_actor_b else x2 - (4.5 if d > 0 else -4.5)

        dash = ' stroke-dasharray="4 3"' if ret else ""
        self.body.append(
            f'<line x1="{start_x:.1f}" y1="{arrow_y:.1f}" x2="{end_x:.1f}" y2="{arrow_y:.1f}" stroke="{CLR_ARROW}" stroke-width="1.1"{dash}/>'
        )

        if ret:
            self.body.append(
                f'<path d="M {end_x - d * 6:.1f} {arrow_y - 3.5:.1f} L {end_x:.1f} {arrow_y:.1f} L {end_x - d * 6:.1f} {arrow_y + 3.5:.1f}" fill="none" stroke="{CLR_ARROW}" stroke-width="1.1"/>'
            )
        else:
            self.body.append(
                f'<polygon points="{end_x:.1f},{arrow_y:.1f} {end_x - d * 7:.1f},{arrow_y - 3.5:.1f} {end_x - d * 7:.1f},{arrow_y + 3.5:.1f}" fill="{CLR_ARROW}"/>'
            )

        if db_table:
            self.draw_db_note(arrow_y, db_table)

        # Baseline spacing: 15px, plus extra gap if multi-line or consecutive DB notes
        db_lines = len(db_table.split("\n")) if db_table else 0
        base_gap = 18 if db_lines > 1 else 15
        self.y = arrow_y + base_gap + extra_gap
        return arrow_y

    def self_msg(self, a, label, step_label=None):
        if step_label:
            full_label = f"{step_label}. {label}"
        else:
            self.step_num += 1
            full_label = f"{self.step_num}. {label}"

        lines = full_label.split("\n")
        x = self.x[a]

        for i, ln in enumerate(lines):
            self.text(x + 10, self.y + LH_MSG * i, ln, size=FS_MSG)

        top_y = self.y + LH_MSG * (len(lines) - 1) + 4
        bot_y = top_y + 9

        self.body.append(
            f'<path d="M {x + 4.5} {top_y} H {x + 18} V {bot_y} H {x + 5}" fill="none" stroke="{CLR_ARROW}" stroke-width="1.1"/>'
        )
        self.body.append(
            f'<polygon points="{x + 5},{bot_y} {x + 10},{bot_y - 2.8} {x + 10},{bot_y + 2.8}" fill="{CLR_ARROW}"/>'
        )

        self.y = bot_y + 14
        return bot_y

    def draw_db_note(self, y_mid, text_str):
        db_x = self.x["B"]
        lines = text_str.split("\n")
        box_w = max(len(ln) for ln in lines) * (FS_DB * 0.58) + 10
        box_h = len(lines) * LH_DB + 5
        bx = db_x + 8
        by = y_mid - box_h / 2

        self.body.append(
            f'<line x1="{db_x}" y1="{y_mid:.1f}" x2="{bx}" y2="{y_mid:.1f}" stroke="{CLR_DB_BORDER}" stroke-width="0.9" stroke-dasharray="2 2"/>'
        )
        self.body.append(
            f'<rect x="{bx:.1f}" y="{by:.1f}" width="{box_w:.1f}" height="{box_h:.1f}" rx="2.5" ry="2.5" fill="{CLR_DB_BG}" stroke="{CLR_DB_BORDER}" stroke-width="0.9"/>'
        )
        for i, ln in enumerate(lines):
            self.body.append(
                f'<text x="{bx + 5:.1f}" y="{by + 9.5 + i * LH_DB:.1f}" font-size="{FS_DB}" font-family="{MONO}" fill="{CLR_DB_TEXT}">{esc(ln)}</text>'
            )

    def frame(self, kind, title):
        self.y += 3
        y0 = self.y
        self.frames.append([kind, title, y0, []])
        # 26px clearance so tag and title have generous breathing room from the first inner element
        self.y = y0 + 26

    def guard(self, g, first=False):
        f = self.frames[-1]
        if not first:
            f[3].append(self.y - 7)
            self.y += 7
        self.text(20, self.y, f"[{g}]", size=FS_MSG, weight="700", bg=False)
        self.y += 15

    def end(self):
        kind, title, y0, seps = self.frames.pop()
        y1 = self.y - 4
        x0, x1 = 10, self.width - 10

        self.body.append(
            f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{CLR_FRAME_BORDER}" stroke-width="1"/>'
        )

        tag_w = 26 if len(kind) <= 3 else 32
        self.body.append(
            f'<rect x="{x0}" y="{y0}" width="{tag_w}" height="15" rx="2" fill="{CLR_FRAME_TAG_BG}" stroke="{CLR_FRAME_TAG_BORDER}" stroke-width="1"/>'
        )
        self.body.append(
            f'<text x="{x0 + tag_w / 2:.1f}" y="{y0 + 10.5:.1f}" font-size="9" font-weight="700" fill="{CLR_FRAME_TAG_TEXT}" text-anchor="middle" font-family="{FONT}">{kind}</text>'
        )
        self.body.append(
            f'<text x="{x0 + tag_w + 6:.1f}" y="{y0 + 11:.1f}" font-size="10" font-weight="700" fill="{CLR_ACTOR}" font-family="{FONT}">{esc(title)}</text>'
        )

        for s in seps:
            self.body.append(
                f'<line x1="{x0}" y1="{s}" x2="{x1}" y2="{s}" stroke="{CLR_FRAME_BORDER}" stroke-width="0.9" stroke-dasharray="4 4"/>'
            )

        self.y += 8

    def headers(self):
        h = []
        for k, label, kind, x in self.parts:
            lines = label.split("\n")
            if kind == "actor":
                h.append(
                    f'<circle cx="{x}" cy="13" r="5" fill="#FFFFFF" stroke="{CLR_ACTOR}" stroke-width="1.3"/>'
                    f'<line x1="{x}" y1="18" x2="{x}" y2="31" stroke="{CLR_ACTOR}" stroke-width="1.3"/>'
                    f'<line x1="{x - 7}" y1="22" x2="{x + 7}" y2="22" stroke="{CLR_ACTOR}" stroke-width="1.3"/>'
                    f'<line x1="{x}" y1="31" x2="{x - 5.5}" y2="42" stroke="{CLR_ACTOR}" stroke-width="1.3"/>'
                    f'<line x1="{x}" y1="31" x2="{x + 5.5}" y2="42" stroke="{CLR_ACTOR}" stroke-width="1.3"/>'
                )
                h.append(
                    f'<text x="{x}" y="53" font-size="10" font-weight="700" text-anchor="middle" fill="{CLR_ACTOR}" font-family="{FONT}">{esc(label)}</text>'
                )
            elif kind == "db":
                h.append(
                    f'<path d="M {x - 24} 18 V 38 A 24 5.5 0 0 0 {x + 24} 38 V 18" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.2"/>'
                    f'<ellipse cx="{x}" cy="18" rx="24" ry="5.5" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.2"/>'
                )
                h.append(
                    f'<text x="{x}" y="33" font-size="9.5" font-weight="700" text-anchor="middle" fill="{CLR_BOX_TEXT}" font-family="{FONT}">{esc(label)}</text>'
                )
            else:
                w = max(len(l) for l in lines) * 7.0 + 16
                w = max(w, 80)
                box_h = 34
                by = 11
                h.append(
                    f'<rect x="{x - w / 2:.1f}" y="{by}" width="{w:.1f}" height="{box_h}" rx="5" ry="5" fill="{CLR_BOX_BG}" stroke="{CLR_BOX_STROKE}" stroke-width="1.2"/>'
                )
                for i, l in enumerate(lines):
                    yy = by + 16 - (len(lines) - 1) * 5.5 + i * 11
                    h.append(
                        f'<text x="{x}" y="{yy:.1f}" font-size="9.5" font-weight="600" text-anchor="middle" fill="{CLR_BOX_TEXT}" font-family="{FONT}">{esc(l)}</text>'
                    )
        return h

    def render(self, slug):
        for k, y_starts in self.active_starts.items():
            for y_s in y_starts:
                self.bars.append((k, y_s, self.y - 4))
        self.active_starts.clear()

        height = self.y + 8

        life = []
        for k, _, kind, x in self.parts:
            y_start = 57 if kind == "actor" else 47
            life.append(
                f'<line x1="{x}" y1="{y_start}" x2="{x}" y2="{height - 6}" stroke="{CLR_LINE}" stroke-width="1" stroke-dasharray="3 3"/>'
            )

        bar_svg = []
        for k, y_t, y_b in self.bars:
            bx = self.x[k]
            bh = max(y_b - y_t, 4)
            bar_svg.append(
                f'<rect x="{bx - 4.5:.1f}" y="{y_t:.1f}" width="9" height="{bh:.1f}" rx="1.5" ry="1.5" fill="{CLR_BAR_BG}" stroke="{CLR_BAR_STROKE}" stroke-width="1"/>'
            )

        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width}" height="{height:.1f}" viewBox="0 0 {self.width} {height:.1f}" font-family="{FONT}">'
            f'<rect width="{self.width}" height="{height:.1f}" fill="#FFFFFF"/>'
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
    s = TightSeq(
        [
            ("S", "Student", "actor", 45),
            ("W", "SARAS\nWeb App", "box", 175),
            ("G", "API\nGateway", "box", 320),
            ("Q", "Grading\nWorker", "box", 465),
            ("D", "Deterministic\nEvaluator", "box", 630),
            ("A", "AI Engine\n(Ollama)", "box", 790),
            ("B", "Database", "db", 940),
        ],
        width=1100,
    )

    # 1. Exam retrieval
    y1 = s.msg("S", "W", "Select active Revalida exam")
    s.start_act("W", y1)

    y2 = s.msg("W", "G", "GET /exams/{id}/details")
    s.start_act("G", y2)

    s.msg("G", "B", "Query exam details & rubric criteria", db_table="exams, exam_skills,\nrubric_criteria")
    s.msg("B", "G", "Return exam data & rubric criteria", ret=True)
    y5 = s.msg("G", "W", "Deliver starter files & rubric", ret=True)
    s.end_act("G", y5)
    s.end_act("W", y5)

    # 2. Submission upload
    y6 = s.msg("S", "W", "Upload deliverable (.docx, .xlsx, code, .sql)")
    s.start_act("W", y6)
    s.self_msg("W", "Validate file format & size (< 50 MB)")

    y8 = s.msg("W", "G", "POST /submissions (multipart upload)")
    s.start_act("G", y8)

    s.msg("G", "B", "Validate eligibility & store files", db_table="submissions,\nsubmission_files")

    y10 = s.msg("G", "Q", "Dispatch async grading job")
    s.start_act("Q", y10)

    y11 = s.msg("G", "W", "202 Accepted (submission queued)", ret=True)
    s.end_act("G", y11)

    y12 = s.msg("W", "S", "Display \"Submission Queued\"", ret=True)
    s.end_act("W", y12)

    # 3. Processing & Deterministic Evaluation
    s.msg("Q", "B", "Set status = 'processing'", db_table="submissions table")
    y14 = s.msg("Q", "D", "Execute deterministic evaluation")
    s.start_act("D", y14)

    # alt: Skill-Specific Automated Evaluation
    s.frame("alt", "Skill-Specific Automated Evaluation")
    s.guard("word", first=True)
    s.self_msg("D", "Validate heading hierarchy, margins & word count", step_label="11a")
    s.guard("spreadsheet")
    s.self_msg("D", "Parse formulas, sheet structures & numeric ranges", step_label="11b")
    s.guard("programming")
    s.self_msg("D", "Execute test_cases in Judge0 secure sandbox", step_label="11c")
    s.guard("database")
    s.self_msg("D", "Validate DDL schema, constraints & SQL queries", step_label="11d")
    s.end()

    s.msg("D", "B", "Store deterministic check results", db_table="deterministic_checks")
    y17 = s.msg("D", "Q", "Return pass ratio & AST metrics", ret=True)
    s.end_act("D", y17)

    # 4. Qualitative AI Assessment
    y18 = s.msg("Q", "A", "Request rubric-based qualitative assessment")
    s.start_act("A", y18)

    # alt: AI Engine Availability
    s.frame("alt", "AI Engine Availability")
    s.guard("AI responds", first=True)
    y19a = s.msg("A", "Q", "Return rubric scores, confidence & feedback (JSON)", ret=True, step_label="14a")
    s.end_act("A", y19a)
    s.guard("offline / timeout")
    s.self_msg("Q", "Heuristic fallback: score = 60 + (passed / total × 35)", step_label="14b")
    s.end()

    # 5. Result finalization
    s.msg("Q", "B", "Store AI assessment scores & feedback", db_table="ai_assessments", extra_gap=5)
    s.msg("Q", "B", "Insert provisional score (status = provisional)", db_table="final_scores table")

    y22 = s.msg("Q", "W", "Push completion status via WebSocket", ret=True)
    s.end_act("Q", y22)
    s.start_act("W", y22)

    y23 = s.msg("W", "S", "Display provisional score & rubric breakdown", ret=True)
    s.end_act("W", y23)

    s.render("saras-sequence-student")


def generate_admin_proctor():
    s = TightSeq(
        [
            ("AD", "Admin", "actor", 42),
            ("PR", "Proctor", "actor", 125),
            ("P", "SARAS\nWeb Portal", "box", 255),
            ("V", "Admin & Proctor\nAPI Service", "box", 445),
            ("E", "Scoring &\nAudit Engine", "box", 670),
            ("B", "Database", "db", 895),
        ],
        width=1100,
    )

    # Part 1: Admin Exam Configuration & Scheduling
    y1 = s.msg("AD", "P", "Sign in & open Admin Console")
    s.start_act("P", y1)
    y2 = s.msg("P", "V", "Create exam (date, deadline, target skills)")
    s.start_act("V", y2)
    s.msg("V", "B", "Insert exam configuration", db_table="exams, exam_skills")

    s.frame("loop", "For each skill area")
    s.msg("AD", "P", "Define rubric criteria & test cases")
    s.msg("P", "V", "POST /rubrics (criteria, weights, test cases)")
    s.msg("V", "B", "Store rubrics & criteria", db_table="rubrics, rubric_criteria,\ntest_cases")
    s.end()

    s.msg("AD", "P", "Assign lab rooms, proctors & seat rosters")
    s.msg("P", "V", "Save room assignments & publish exam")
    s.msg("V", "B", "Insert rosters & activate exam", db_table="room_assignments,\nexams table")
    y10 = s.msg("P", "AD", "Display \"Exam Published & Scheduled\"", ret=True)
    s.end_act("V", y10)
    s.end_act("P", y10)

    # Part 2: Proctor Review Queue & Verification
    y11 = s.msg("PR", "P", "Open Proctor Review Queue")
    s.start_act("P", y11)
    y12 = s.msg("P", "V", "GET /submissions?status=provisional")
    s.start_act("V", y12)
    s.msg("V", "B", "Query provisional submissions", db_table="submissions table\n(status = provisional)")
    s.msg("B", "V", "Return submissions with check & AI scores", ret=True)
    y15 = s.msg("V", "P", "Render review queue", ret=True)
    s.end_act("V", y15)
    s.end_act("P", y15)

    y16 = s.msg("PR", "P", "Open submission for verification")
    s.start_act("P", y16)
    y17 = s.msg("P", "E", "Fetch deliverable files, check results & AI reasoning")
    s.start_act("E", y17)
    s.msg("E", "B", "Query files, checks & AI analysis", db_table="submission_files,\ndeterministic_checks,\nai_assessments")
    y19 = s.msg("E", "P", "Deliver consolidated audit inspection view", ret=True)
    s.end_act("E", y19)

    # Part 3: Human-in-the-Loop Proctor Decision
    s.frame("alt", "Human-in-the-Loop Proctor Decision")
    s.guard("confirm score", first=True)
    s.msg("PR", "P", "Accept provisional score", step_label="16a")
    y21a = s.msg("P", "V", "Confirm score", step_label="17a")
    s.start_act("V", y21a)
    y22a = s.msg("V", "B", "Set final_scores.status = 'confirmed'", db_table="final_scores table", step_label="18a")
    s.end_act("V", y22a)

    s.guard("override score")
    s.msg("PR", "P", "Enter score override & justification", step_label="16b")
    y21b = s.msg("P", "V", "Submit score adjustment", step_label="17b")
    s.start_act("V", y21b)
    y22b = s.msg("V", "B", "Update score & log override audit trail", db_table="final_scores,\nscore_audit_logs", step_label="18b")
    s.end_act("V", y22b)

    s.guard("flag submission")
    s.msg("PR", "P", "Flag submission for disciplinary investigation", step_label="16c")
    y21c = s.msg("P", "V", "Submit flag", step_label="17c")
    s.start_act("V", y21c)
    y22c = s.msg("V", "B", "Set submissions.status = 'flagged'", db_table="submissions table", step_label="18c")
    s.end_act("V", y22c)
    s.end()
    s.end_act("P", y22c)

    # Part 4: Grade Finalization & Certification
    y23 = s.msg("AD", "P", "Trigger official grade release", step_label="19")
    s.start_act("P", y23)
    y24 = s.msg("P", "V", "POST /grades/release", step_label="20")
    s.start_act("V", y24)
    s.msg("V", "B", "Lock final scores & log release event", db_table="final_scores (graded),\naudit_logs", step_label="21", extra_gap=5)
    s.msg("V", "B", "Generate tamper-proof Revalida certificates", db_table="revalida_certificates", step_label="22")
    y27 = s.msg("P", "AD", "Display \"Grades Released & Certificates Generated\"", ret=True)
    s.end_act("V", y27)
    s.end_act("P", y27)

    s.render("saras-sequence-admin-proctor")


if __name__ == "__main__":
    generate_student()
    generate_admin_proctor()
    print("Done generating perfected sequence diagrams!")
