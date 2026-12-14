"""Build the SARAS ERD as separate module figures sized for a manuscript page.

Each figure is drawn at 1240 px wide so that, scaled to a 6.5 in text column,
column names print at roughly 8 pt. PNGs are rendered at 3x via headless Chrome.
"""
import os
import subprocess

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "erd-figures")
W_TABLE = 340
ROW = 30
HEAD = 44
FONT = "Arial, Helvetica, sans-serif"
INK = "#111111"
MUTED = "#555555"
LINE = "#222222"
HEAD_FILL = "#1F2937"
REF_FILL = "#E5E7EB"
COLS_X = [60, 465, 870]
CANVAS_W = 1260

# Table definitions: name -> list of (column, type, key) where key is "PK", "FK", "PK,FK", "UQ" or "".
T = {
    "users": [("id", "bigint", "PK"), ("name", "varchar", ""), ("email", "varchar", "UQ"),
              ("email_verified_at", "timestamp", ""), ("password", "varchar", ""),
              ("role", "varchar", ""), ("remember_token", "varchar", ""),
              ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "roles": [("id", "bigint", "PK"), ("name", "varchar", "UQ"), ("description", "text", ""),
              ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "password_reset_tokens": [("email", "varchar", "PK"), ("token", "varchar", ""),
                              ("created_at", "timestamp", "")],
    "personal_access_tokens": [("id", "bigint", "PK"), ("tokenable_id", "bigint", "FK"),
                               ("tokenable_type", "varchar", ""), ("name", "varchar", ""),
                               ("token", "varchar(64)", "UQ"), ("abilities", "text", ""),
                               ("last_used_at", "timestamp", ""), ("expires_at", "timestamp", ""),
                               ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "audit_logs": [("id", "bigint", "PK"), ("user_id", "bigint", "FK"), ("action", "varchar", ""),
                   ("resource_type", "varchar", ""), ("resource_id", "bigint", ""),
                   ("old_values", "jsonb", ""), ("new_values", "jsonb", ""),
                   ("ip_address", "varchar(45)", ""), ("user_agent", "text", ""),
                   ("created_at", "timestamp", "")],
    "exams": [("id", "bigint", "PK"), ("created_by", "bigint", "FK"), ("name", "varchar", ""),
              ("code", "varchar", "UQ"), ("year_level", "varchar", ""), ("date", "date", ""),
              ("deadline", "datetime", ""), ("status", "enum", ""),
              ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "exam_skills": [("id", "bigint", "PK"), ("exam_id", "bigint", "FK"), ("skill_type", "enum", ""),
                    ("task_description", "text", ""), ("enabled", "boolean", ""),
                    ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "rubrics": [("id", "bigint", "PK"), ("exam_id", "bigint", "FK"), ("created_by", "bigint", "FK"),
                ("name", "varchar", ""), ("version", "int", ""),
                ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "rubric_criteria": [("id", "bigint", "PK"), ("rubric_id", "bigint", "FK"),
                        ("skill_type", "enum", ""), ("eval_type", "varchar", ""),
                        ("criteria", "varchar", ""), ("description", "text", ""),
                        ("rule_config", "jsonb", ""), ("max_points", "decimal(5,2)", ""),
                        ("weight", "decimal(5,2)", ""), ("created_at", "timestamp", ""),
                        ("updated_at", "timestamp", "")],
    "test_cases": [("id", "bigint", "PK"), ("rubric_criterion_id", "bigint", "FK"),
                   ("input", "text", ""), ("expected_output", "text", ""),
                   ("is_hidden", "boolean", ""), ("points", "decimal(5,2)", ""),
                   ("description", "varchar", ""), ("created_at", "timestamp", ""),
                   ("updated_at", "timestamp", "")],
    "rooms": [("id", "bigint", "PK"), ("name", "varchar", ""), ("capacity", "int", ""),
              ("time_slot", "varchar", ""), ("created_at", "timestamp", ""),
              ("updated_at", "timestamp", "")],
    "instructors": [("id", "bigint", "PK"), ("name", "varchar", ""), ("department", "varchar", ""),
                    ("email", "varchar", "UQ"), ("created_at", "timestamp", ""),
                    ("updated_at", "timestamp", "")],
    "room_assignments": [("id", "bigint", "PK"), ("room_id", "bigint", "FK"),
                         ("instructor_id", "bigint", "FK"), ("student_id", "varchar", ""),
                         ("student_name", "varchar", ""), ("section", "varchar", ""),
                         ("attendance_status", "varchar", ""), ("seat_number", "varchar", ""),
                         ("time_slot", "varchar", ""), ("date", "date", ""),
                         ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "submissions": [("id", "bigint", "PK"), ("student_id", "bigint", "FK"),
                    ("exam_id", "bigint", "FK"), ("skill_area", "enum", ""),
                    ("status", "enum", ""), ("submitted_at", "timestamp", ""),
                    ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "submission_files": [("id", "bigint", "PK"), ("submission_id", "bigint", "FK"),
                         ("file_type", "varchar", ""), ("file_path", "varchar", ""),
                         ("original_name", "varchar", ""), ("file_size", "bigint", ""),
                         ("mime_type", "varchar", ""), ("created_at", "timestamp", ""),
                         ("updated_at", "timestamp", "")],
    "deterministic_checks": [("id", "bigint", "PK"), ("submission_id", "bigint", "FK"),
                             ("check_type", "varchar", ""), ("status", "enum", ""),
                             ("details", "jsonb", ""), ("score", "decimal(5,2)", ""),
                             ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "ai_assessments": [("id", "bigint", "PK"), ("submission_id", "bigint", "FK"),
                       ("model_used", "varchar", ""), ("score", "decimal(5,2)", ""),
                       ("confidence", "decimal(5,2)", ""), ("feedback", "text", ""),
                       ("rubric_breakdown", "jsonb", ""), ("assessed_at", "timestamp", ""),
                       ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "final_scores": [("id", "bigint", "PK"), ("submission_id", "bigint", "FK"),
                     ("reviewed_by", "bigint", "FK"), ("rubric_score", "decimal(5,2)", ""),
                     ("ai_score", "decimal(5,2)", ""), ("faculty_score", "decimal(5,2)", ""),
                     ("final_score", "decimal(5,2)", ""), ("faculty_feedback", "text", ""),
                     ("status", "enum", ""), ("confirmed_at", "timestamp", ""),
                     ("created_at", "timestamp", ""), ("updated_at", "timestamp", "")],
    "score_audit_logs": [("id", "bigint", "PK"), ("final_score_id", "bigint", "FK"),
                         ("proctor_id", "bigint", "FK"), ("previous_score", "decimal(5,2)", ""),
                         ("new_score", "decimal(5,2)", ""), ("override_reason", "text", ""),
                         ("created_at", "timestamp", "")],
    "revalida_certificates": [("id", "bigint", "PK"), ("student_id", "bigint", "FK"),
                              ("exam_id", "bigint", "FK"), ("certificate_number", "varchar", "UQ"),
                              ("composite_grade", "decimal(5,2)", ""), ("issued_at", "timestamp", ""),
                              ("verification_hash", "varchar(64)", "UQ")],
}

# Trimmed stand-ins for tables owned by another figure.
REF = {
    "users": [("id", "bigint", "PK"), ("name", "varchar", ""), ("role", "varchar", "")],
    "exams": [("id", "bigint", "PK"), ("code", "varchar", "UQ"), ("name", "varchar", "")],
}


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Fig:
    def __init__(self, title):
        self.title = title
        self.tables = {}
        self.parts = []
        self.lines = []

    def table(self, name, col, y, ref=False):
        cols = REF[name] if ref else T[name]
        x = COLS_X[col]
        self.tables[name] = dict(x=x, y=y, cols=cols, ref=ref)
        return y + HEAD + ROW * len(cols)

    def row_y(self, name, colname):
        t = self.tables[name]
        for i, c in enumerate(t["cols"]):
            if c[0] == colname:
                return t["y"] + HEAD + ROW * i + ROW / 2
        raise KeyError(f"{name}.{colname}")

    def draw_table(self, name):
        t = self.tables[name]
        x, y, cols, ref = t["x"], t["y"], t["cols"], t["ref"]
        h = HEAD + ROW * len(cols)
        p = self.parts
        dash = ' stroke-dasharray="7 5"' if ref else ""
        p.append(f'<rect x="{x}" y="{y}" width="{W_TABLE}" height="{h}" fill="#FFFFFF" stroke="{LINE}" stroke-width="1.6"{dash}/>')
        fill = REF_FILL if ref else HEAD_FILL
        tcol = INK if ref else "#FFFFFF"
        p.append(f'<rect x="{x}" y="{y}" width="{W_TABLE}" height="{HEAD}" fill="{fill}" stroke="{LINE}" stroke-width="1.6"{dash}/>')
        p.append(f'<text x="{x + 14}" y="{y + 29}" font-size="21" font-weight="700" fill="{tcol}">{esc(name)}</text>')
        if ref:
            p.append(f'<text x="{x + W_TABLE - 12}" y="{y + 28}" font-size="14" font-style="italic" fill="{MUTED}" text-anchor="end">reference</text>')
        for i, (cn, ct, key) in enumerate(cols):
            ry = y + HEAD + ROW * i
            if i % 2 == 1:
                p.append(f'<rect x="{x + 0.8}" y="{ry}" width="{W_TABLE - 1.6}" height="{ROW}" fill="#F4F4F5"/>')
            weight = "700" if "PK" in key else "400"
            if key:
                p.append(f'<text x="{x + 12}" y="{ry + 21}" font-size="14" font-weight="700" fill="{INK}">{key}</text>')
            deco = ' text-decoration="underline"' if "PK" in key else ""
            p.append(f'<text x="{x + 62}" y="{ry + 21}" font-size="18" font-weight="{weight}" fill="{INK}"{deco}>{esc(cn)}</text>')
            p.append(f'<text x="{x + W_TABLE - 12}" y="{ry + 21}" font-size="15" fill="{MUTED}" text-anchor="end">{esc(ct)}</text>')
        p.append(f'<line x1="{x + 52}" y1="{y + HEAD}" x2="{x + 52}" y2="{y + h}" stroke="#BBBBBB" stroke-width="1"/>')

    def side(self, name, which):
        t = self.tables[name]
        return t["x"] + (W_TABLE if which == "R" else 0)

    def rel(self, parent, pcol, child, ccol, via, card="0..*", label=None, dashed=False, psid="R", csid="L", chan=None):
        """Orthogonal connector. `via` is the x of the vertical segment.

        `chan=(y, x)` routes over the tables: up to channel y, across, then down at x.
        """
        x1, y1 = self.side(parent, psid), self.row_y(parent, pcol)
        x2, y2 = self.side(child, csid), self.row_y(child, ccol)
        if chan:
            cy, cx = chan
            pts = [(x1, y1), (via, y1), (via, cy), (cx, cy), (cx, y2), (x2, y2)]
        else:
            pts = [(x1, y1), (via, y1), (via, y2), (x2, y2)]
        d = "M " + " L ".join(f"{a:.1f} {b:.1f}" for a, b in pts)
        dash = ' stroke-dasharray="8 6"' if dashed else ""
        self.lines.append(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="1.8"{dash}/>')
        self.lines.append(self.marker_one(x1, y1, 1 if psid == "R" else -1))
        self.lines.append(self.marker_child(x2, y2, 1 if csid == "R" else -1, card))

    @staticmethod
    def marker_one(x, y, dirn):
        a, b = x + dirn * 10, x + dirn * 16
        return (f'<line x1="{a}" y1="{y - 8}" x2="{a}" y2="{y + 8}" stroke="{LINE}" stroke-width="1.8"/>'
                f'<line x1="{b}" y1="{y - 8}" x2="{b}" y2="{y + 8}" stroke="{LINE}" stroke-width="1.8"/>')

    @staticmethod
    def marker_child(x, y, dirn, card):
        out = []
        if card.endswith("*"):
            fx = x + dirn * 16
            out.append(f'<path d="M {fx} {y} L {x} {y - 9} M {fx} {y} L {x} {y + 9}" fill="none" stroke="{LINE}" stroke-width="1.8"/>')
        else:
            out.append(f'<line x1="{x + dirn * 10}" y1="{y - 8}" x2="{x + dirn * 10}" y2="{y + 8}" stroke="{LINE}" stroke-width="1.8"/>')
        ox = x + dirn * 24
        if card.startswith("0"):
            out.append(f'<circle cx="{ox}" cy="{y}" r="5.5" fill="#FFFFFF" stroke="{LINE}" stroke-width="1.8"/>')
        else:
            out.append(f'<line x1="{ox}" y1="{y - 8}" x2="{ox}" y2="{y + 8}" stroke="{LINE}" stroke-width="1.8"/>')
        return "".join(out)

    def render(self, height, slug):
        legend_y = height - 70
        body = []
        body.append(f'<rect width="{CANVAS_W}" height="{height}" fill="#FFFFFF"/>')
        body += self.lines
        for n in self.tables:
            self.draw_table(n)
        body += self.parts
        body.append(self.legend(legend_y, getattr(self, "note", "dashed box = defined in another figure")))
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{CANVAS_W}" height="{height}" '
               f'viewBox="0 0 {CANVAS_W} {height}" font-family="{FONT}">' + "".join(body) + "</svg>")
        os.makedirs(OUT_DIR, exist_ok=True)
        svg_path = os.path.join(OUT_DIR, f"{slug}.svg")
        with open(svg_path, "w", encoding="utf-8") as f:
            f.write(svg)
        render_png(svg_path, os.path.join(OUT_DIR, f"{slug}.png"), height)

    @staticmethod
    def legend(y, note):
        x = 40
        g = [f'<line x1="{x}" y1="{y - 22}" x2="{CANVAS_W - 40}" y2="{y - 22}" stroke="#CCCCCC"/>']
        items = [("one", "exactly one"), ("0..*", "zero or many"), ("1..*", "one or many"), ("0..1", "zero or one")]
        cx = x
        for kind, text in items:
            g.append(f'<line x1="{cx}" y1="{y}" x2="{cx + 44}" y2="{y}" stroke="{LINE}" stroke-width="1.8"/>')
            if kind == "one":
                g.append(Fig.marker_one(cx + 44, y, -1))
            else:
                g.append(Fig.marker_child(cx + 44, y, -1, kind))
            g.append(f'<text x="{cx + 56}" y="{y + 6}" font-size="17" fill="{INK}">{text}</text>')
            cx += 200
        g.append(f'<text x="{x}" y="{y + 40}" font-size="17" fill="{INK}">PK primary key · FK foreign key · UQ unique · {note}</text>')
        return "".join(g)


def render_png(svg_path, png_path, height):
    html = svg_path.replace(".svg", ".render.html")
    with open(svg_path, encoding="utf-8") as f:
        svg = f.read()
    with open(html, "w", encoding="utf-8") as f:
        f.write(f'<html><body style="margin:0">{svg}</body></html>')
    chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if not os.path.exists(chrome):
        chrome = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--force-device-scale-factor=3", f"--window-size={CANVAS_W},{height}",
                    f"--screenshot={png_path}", "file:///" + html.replace("\\", "/")],
                   check=True, capture_output=True)
    os.remove(html)


def fig_access():
    f = Fig("Users and Access")
    f.table("users", 1, 40)
    f.table("roles", 0, 40)
    f.table("password_reset_tokens", 0, 290)
    f.table("personal_access_tokens", 2, 40)
    f.table("audit_logs", 2, 420)
    f.rel("users", "id", "personal_access_tokens", "tokenable_id", 840)
    f.rel("users", "id", "audit_logs", "user_id", 840)
    f.rel("roles", "name", "users", "role", 432, card="0..*", dashed=True)
    f.rel("users", "email", "password_reset_tokens", "email", 445, card="0..1", dashed=True, psid="L", csid="R")
    f.render(860, "fig-a-users-access")


def fig_exams():
    f = Fig("Exams and Rubrics")
    f.table("users", 0, 40, ref=True)
    f.table("exams", 0, 250)
    f.table("exam_skills", 0, 640)
    f.table("rubrics", 1, 40)
    f.table("rubric_criteria", 2, 40)
    f.table("test_cases", 2, 470)
    f.rel("users", "id", "exams", "created_by", 30, psid="L", csid="L")
    f.rel("users", "id", "rubrics", "created_by", 432)
    f.rel("exams", "id", "rubrics", "exam_id", 448, card="1..*")
    f.rel("exams", "id", "exam_skills", "exam_id", 30, card="1..*", psid="L", csid="L")
    f.rel("rubrics", "id", "rubric_criteria", "rubric_id", 840, card="1..*")
    f.rel("rubric_criteria", "id", "test_cases", "rubric_criterion_id", 1238, psid="R", csid="R")
    f.render(1020, "fig-b-exams-rubrics")


def fig_rooms():
    f = Fig("Laboratory Scheduling")
    f.table("rooms", 0, 40)
    f.table("instructors", 0, 290)
    f.table("room_assignments", 1, 40)
    f.rel("rooms", "id", "room_assignments", "room_id", 432)
    f.rel("instructors", "id", "room_assignments", "instructor_id", 448)
    f.render(680, "fig-c-lab-scheduling")


def fig_scoring():
    f = Fig("Submissions and Scoring")
    f.table("users", 0, 40, ref=True)
    f.table("exams", 0, 230, ref=True)
    f.table("revalida_certificates", 0, 470)
    f.table("submissions", 1, 40)
    f.table("final_scores", 1, 370)
    f.table("score_audit_logs", 1, 840)
    f.table("submission_files", 2, 40)
    f.table("deterministic_checks", 2, 400)
    f.table("ai_assessments", 2, 700)
    f.rel("users", "id", "submissions", "student_id", 425)
    f.rel("exams", "id", "submissions", "exam_id", 448)
    f.rel("users", "id", "final_scores", "reviewed_by", 425)
    f.rel("users", "id", "score_audit_logs", "proctor_id", 425)
    f.rel("users", "id", "revalida_certificates", "student_id", 26, psid="L", csid="L")
    f.rel("exams", "id", "revalida_certificates", "exam_id", 38, psid="L", csid="L")
    f.rel("submissions", "id", "submission_files", "submission_id", 845, card="1..*")
    f.rel("submissions", "id", "deterministic_checks", "submission_id", 845, card="1..*")
    f.rel("submissions", "id", "ai_assessments", "submission_id", 845, card="0..1")
    f.rel("submissions", "id", "final_scores", "submission_id", 825, card="1..1", psid="R", csid="R")
    f.rel("final_scores", "id", "score_audit_logs", "final_score_id", 825, psid="R", csid="R")
    f.render(1220, "fig-d-submissions-scoring")


def fig_combined():
    """Whole schema on one landscape page. created_at/updated_at are omitted and noted in the legend."""
    global COLS_X, W_TABLE, CANVAS_W
    saved = (COLS_X, W_TABLE, CANVAS_W)
    W_TABLE, CANVAS_W = 300, 2160
    COLS_X = [40 + 356 * i for i in range(6)]
    for k in T:
        T[k] = [c for c in T[k] if c[0] not in ("created_at", "updated_at") or k in ("password_reset_tokens",)]

    f = Fig("SARAS")
    f.note = "created_at / updated_at timestamps omitted from tables for space"
    def stack(col, names, y=110):
        for n in names:
            y = f.table(n, col, y) + 40
    stack(0, ["roles", "password_reset_tokens", "personal_access_tokens", "audit_logs"])
    stack(1, ["users", "rooms", "instructors"])
    stack(2, ["exams", "exam_skills", "room_assignments"])
    stack(3, ["rubrics", "rubric_criteria", "test_cases", "revalida_certificates"])
    stack(4, ["submissions", "final_scores", "score_audit_logs"])
    stack(5, ["submission_files", "deterministic_checks", "ai_assessments"])

    # Users and access (gap 0)
    f.rel("users", "id", "personal_access_tokens", "tokenable_id", 355, psid="L", csid="R")
    f.rel("users", "id", "audit_logs", "user_id", 355, psid="L", csid="R")
    f.rel("roles", "name", "users", "role", 370, dashed=True)
    f.rel("users", "email", "password_reset_tokens", "email", 382, card="0..1", dashed=True, psid="L", csid="R")
    # Gap 1
    f.rel("users", "id", "exams", "created_by", 708)
    f.rel("instructors", "id", "room_assignments", "instructor_id", 714)
    f.rel("rooms", "id", "room_assignments", "room_id", 724)
    f.rel("exams", "id", "exam_skills", "exam_id", 740, card="1..*", psid="L", csid="L")
    # Overhead channels: users at y=50, exams at y=75
    f.rel("users", "id", "rubrics", "created_by", 708, chan=(50, 1090))
    f.rel("users", "id", "revalida_certificates", "student_id", 708, chan=(50, 1090))
    f.rel("users", "id", "submissions", "student_id", 708, chan=(50, 1440))
    f.rel("users", "id", "final_scores", "reviewed_by", 708, chan=(50, 1440))
    f.rel("users", "id", "score_audit_logs", "proctor_id", 708, chan=(50, 1440))
    f.rel("exams", "id", "rubrics", "exam_id", 1064, card="1..*")
    f.rel("exams", "id", "revalida_certificates", "exam_id", 1064)
    f.rel("exams", "id", "submissions", "exam_id", 1064, chan=(75, 1455))
    f.rel("rubrics", "id", "rubric_criteria", "rubric_id", 1428, card="1..*", psid="R", csid="R")
    f.rel("rubric_criteria", "id", "test_cases", "rubric_criterion_id", 1418, psid="R", csid="R")
    # Scoring (gap 4)
    f.rel("submissions", "id", "submission_files", "submission_id", 1800, card="1..*")
    f.rel("submissions", "id", "deterministic_checks", "submission_id", 1800, card="1..*")
    f.rel("submissions", "id", "ai_assessments", "submission_id", 1800, card="0..1")
    f.rel("submissions", "id", "final_scores", "submission_id", 1785, card="1..1", psid="R", csid="R")
    f.rel("final_scores", "id", "score_audit_logs", "final_score_id", 1775, psid="R", csid="R")
    f.render(1360, "saras-erd-combined")
    COLS_X, W_TABLE, CANVAS_W = saved


if __name__ == "__main__":
    fig_access()
    fig_exams()
    fig_rooms()
    fig_scoring()
    fig_combined()
    print("written to", OUT_DIR)
