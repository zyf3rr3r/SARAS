"""
SARAS Synchronized Academic Diagram Generator (Phase 2 Task 2.4)
Generates publication-grade SVG & 2x PNG figures aligned with the provisional
November 23, 2026 SARAS manuscript and the verified Phase 1 + Phase 2 codebase:
  - Figure 2:  saras-system-architecture.{svg,png}
  - Figure 3:  saras-ipo-diagram.{svg,png}
  - Figure 4:  saras-use-case-diagram.{svg,png}
  - Figure 13: saras-erd.{svg,png}
"""

import os
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.abspath(__file__))
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_browser():
    for path in CHROME_CANDIDATES:
        if os.path.exists(path):
            return path
    return None


def render_png(svg_path: str, png_path: str, width: int, height: int) -> bool:
    browser = find_browser()
    if not browser:
        return False

    html_content = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
html, body {{ margin: 0; padding: 0; background: #FFFFFF; overflow: hidden; }}
img {{ display: block; width: {width}px; height: {height}px; }}
</style></head><body><img src="file:///{svg_path.replace(os.sep, '/')}"></body></html>"""

    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tmp:
        tmp.write(html_content)
        tmp_path = tmp.name

    try:
        cmd = [
            browser,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--window-size={width},{height}",
            "--force-device-scale-factor=2",
            f"--screenshot={png_path}",
            f"file:///{tmp_path.replace(os.sep, '/')}",
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        return os.path.exists(png_path) and os.path.getsize(png_path) > 0
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


FIG2_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1040" width="1600" height="1040" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, sans-serif;">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0 1.5 L8 5 L0 8.5 z" fill="#1E293B"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="1600" height="1040" fill="#FFFFFF"/>
  <text x="800" y="46" text-anchor="middle" font-size="24" font-weight="700" fill="#0F172A">Figure 2. SARAS System Architecture</text>
  <text x="800" y="72" text-anchor="middle" font-size="13" fill="#475569">Skill-Based Automated Revalida Assessment System (SMCC — CCIS) | 4 Canonical Roles · 4 Official Competencies · Fail-Closed Evaluation</text>

  <!-- Tier 1: Four Canonical Account Categories -->
  <rect x="40" y="96" width="1520" height="132" rx="12" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="64" y="122" font-size="13" font-weight="700" fill="#1E3A8A">1. FOUR CANONICAL ACCOUNT CATEGORIES (7 PRESERVED INTERNAL DB ROLE IDENTIFIERS)</text>
  <g transform="translate(64,136)">
    <rect x="0" y="0" width="350" height="74" rx="8" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
    <text x="175" y="27" text-anchor="middle" font-size="14" font-weight="700" fill="#1E3A8A">Student Examinee</text>
    <text x="175" y="47" text-anchor="middle" font-size="11.5" fill="#334155">Internal: student · Single-Session JWT</text>
    <text x="175" y="63" text-anchor="middle" font-size="11" fill="#475569">Uploads (&lt;=20 MiB), Status, Released PDF</text>

    <rect x="374" y="0" width="350" height="74" rx="8" fill="#ECFDF5" stroke="#059669" stroke-width="1.5"/>
    <text x="549" y="27" text-anchor="middle" font-size="14" font-weight="700" fill="#065F46">Proctor Evaluator</text>
    <text x="549" y="47" text-anchor="middle" font-size="11.5" fill="#334155">Internal: proctor, faculty</text>
    <text x="549" y="63" text-anchor="middle" font-size="11" fill="#475569">Draft Rubric Approval, Review, Official Release</text>

    <rect x="748" y="0" width="350" height="74" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
    <text x="923" y="27" text-anchor="middle" font-size="14" font-weight="700" fill="#92400E">EDP System Administrator</text>
    <text x="923" y="47" text-anchor="middle" font-size="11.5" fill="#334155">Internal: edp, admin</text>
    <text x="923" y="63" text-anchor="middle" font-size="11" fill="#475569">Exams, Rooms, Rosters, Users (No Academic Approval)</text>

    <rect x="1122" y="0" width="350" height="74" rx="8" fill="#F5F3FF" stroke="#7C3AED" stroke-width="1.5"/>
    <text x="1297" y="27" text-anchor="middle" font-size="14" font-weight="700" fill="#5B21B6">Dean / Program Chair</text>
    <text x="1297" y="47" text-anchor="middle" font-size="11.5" fill="#334155">Internal: dean, program_chair</text>
    <text x="1297" y="63" text-anchor="middle" font-size="11" fill="#475569">Dept/Program-Scoped Read-Only (Writes Disabled by Default)</text>
  </g>

  <!-- Tier 2: Frontend -->
  <rect x="40" y="254" width="1520" height="96" rx="12" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="1.5"/>
  <text x="64" y="280" font-size="13" font-weight="700" fill="#1E3A8A">2. PRESENTATION TIER — REACT 19 + TYPESCRIPT + VITE SPA (HTTPS / JWT)</text>
  <text x="64" y="305" font-size="12.5" fill="#1E293B">Role-Scoped Dashboards · Official 4-Competency Submission Portal (20 MiB) · Proctor Evidence &amp; Criterion Review · Rubric Builder · Scoped Analytics &amp; Audit Viewer</text>
  <text x="64" y="328" font-size="11.5" fill="#475569">Attendance check-in mutations hidden/disabled (SARAS_ENABLE_ATTENDANCE=false); EDP blocked from rubric approval UI; backend policies remain authoritative.</text>

  <!-- Tier 3: Backend Application & Security -->
  <rect x="40" y="378" width="1520" height="170" rx="12" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.5"/>
  <text x="64" y="404" font-size="13" font-weight="700" fill="#0F172A">3. APPLICATION &amp; SECURITY TIER — LARAVEL 11 / PHP REST API</text>
  <g transform="translate(64,418)">
    <rect x="0" y="0" width="350" height="112" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2"/>
    <text x="16" y="24" font-size="13" font-weight="700" fill="#0F172A">Auth, RBAC &amp; Scope Policies</text>
    <text x="16" y="44" font-size="11.5" fill="#334155">• Single-Session JWT + RoleMiddleware</text>
    <text x="16" y="62" font-size="11.5" fill="#334155">• ProctorAccess conjunctive AND scoping</text>
    <text x="16" y="80" font-size="11.5" fill="#334155">• Granular default-false academic flags</text>
    <text x="16" y="98" font-size="11.5" fill="#334155">• Scoped read-only audit logs &amp; KPIs</text>

    <rect x="374" y="0" width="350" height="112" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2"/>
    <text x="390" y="24" font-size="13" font-weight="700" fill="#0F172A">Upload &amp; Deadline Enforcement</text>
    <text x="390" y="44" font-size="11.5" fill="#334155">• Server-side Exam deadline check (422)</text>
    <text x="390" y="62" font-size="11.5" fill="#334155">• Provisional 20 MiB byte boundary</text>
    <text x="390" y="80" font-size="11.5" fill="#334155">• OOXML zip-bomb / XXE / macro guards</text>
    <text x="390" y="98" font-size="11.5" fill="#334155">• SHA-256 hashing &amp; orphan cleanup</text>

    <rect x="748" y="0" width="350" height="112" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2"/>
    <text x="764" y="24" font-size="13" font-weight="700" fill="#0F172A">Backend-Controlled Grading Dispatch</text>
    <text x="764" y="44" font-size="11.5" fill="#334155">• lockForUpdate() + 409 duplicate guard</text>
    <text x="764" y="62" font-size="11.5" fill="#334155">• ProcessGradingJob::dispatch()-&gt;afterCommit()</text>
    <text x="764" y="80" font-size="11.5" fill="#334155">• Database Queue Worker + grading_failed</text>
    <text x="764" y="98" font-size="11.5" fill="#334155">• RecoverStrandedSubmissionsCommand</text>

    <rect x="1122" y="0" width="350" height="112" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2"/>
    <text x="1138" y="24" font-size="13" font-weight="700" fill="#0F172A">Human Validation, Release &amp; Audit</text>
    <text x="1138" y="44" font-size="11.5" fill="#334155">• OfficialResultService release gating</text>
    <text x="1138" y="62" font-size="11.5" fill="#334155">• Append-only ScoreAdjustmentHistory</text>
    <text x="1138" y="80" font-size="11.5" fill="#334155">• DomPDF Individual Revalida Rating Sheet</text>
    <text x="1138" y="98" font-size="11.5" fill="#334155">• Immutable AuditLog event trail</text>
  </g>

  <!-- Tier 4: Evaluation & AI Services -->
  <rect x="40" y="578" width="1020" height="220" rx="12" fill="#F0FDF4" stroke="#047857" stroke-width="1.5"/>
  <text x="64" y="604" font-size="13" font-weight="700" fill="#065F46">4. EVALUATION &amp; AI-ASSISTED ASSESSMENT TIER (DETERMINISTIC-FIRST · FAIL-CLOSED)</text>
  <g transform="translate(64,618)">
    <rect x="0" y="0" width="305" height="160" rx="8" fill="#FFFFFF" stroke="#059669" stroke-width="1.2"/>
    <text x="14" y="24" font-size="13" font-weight="700" fill="#065F46">Python Evidence Extraction</text>
    <text x="14" y="46" font-size="11.5" fill="#334155">• Word (.docx): python-docx</text>
    <text x="14" y="64" font-size="11.5" fill="#334155">• Spreadsheet (.xlsx): openpyxl</text>
    <text x="14" y="82" font-size="11.5" fill="#334155">• Database (.sql): sqlparse AST</text>
    <text x="14" y="104" font-size="11.5" font-weight="600" fill="#0F172A">Deterministic Rule Engine</text>
    <text x="14" y="122" font-size="11.5" fill="#334155">• Authoritative objective subtotals</text>
    <text x="14" y="140" font-size="11.5" fill="#334155">• Zero fabricated fallback scores</text>

    <rect x="326" y="0" width="320" height="160" rx="8" fill="#FFFFFF" stroke="#059669" stroke-width="1.2"/>
    <text x="340" y="24" font-size="13" font-weight="700" fill="#065F46">Isolated Execution Sandboxes</text>
    <text x="340" y="46" font-size="11.5" font-weight="600" fill="#0F172A">Implemented in Codebase:</text>
    <text x="340" y="64" font-size="11" fill="#334155">• ProgrammingSandboxService (saras-runner)</text>
    <text x="340" y="80" font-size="11" fill="#334155">• DatabaseSandboxService (eval_mariadb)</text>
    <text x="340" y="102" font-size="11.5" font-weight="600" fill="#92400E">Manuscript Planned Approach:</text>
    <text x="340" y="120" font-size="11" fill="#475569">• Judge0 API + MySQL Connector</text>
    <text x="340" y="140" font-size="10.5" fill="#B45309">(18 Docker sandbox tests unverified offline)</text>

    <rect x="668" y="0" width="305" height="160" rx="8" fill="#FFFFFF" stroke="#7C3AED" stroke-width="1.2"/>
    <text x="682" y="24" font-size="13" font-weight="700" fill="#5B21B6">Ollama AI Service (Fail-Closed)</text>
    <text x="682" y="46" font-size="11.5" fill="#334155">• Model: Qwen3 8B (Q4_K_M)</text>
    <text x="682" y="64" font-size="11.5" fill="#334155">• num_ctx=8192, temp=0, top_p=0.90</text>
    <text x="682" y="82" font-size="11.5" fill="#334155">• top_k=20, seed=42, predict=2048</text>
    <text x="682" y="102" font-size="11.5" fill="#334155">• Provisional rationale &amp; feedback only</text>
    <text x="682" y="122" font-size="11.5" fill="#334155">• Offline/invalid JSON -&gt; unresolved</text>
    <text x="682" y="142" font-size="10.5" fill="#B45309">(Live inference unverified on dev host)</text>
  </g>

  <!-- Tier 5: Storage -->
  <rect x="1084" y="578" width="476" height="220" rx="12" fill="#FFFBEB" stroke="#B45309" stroke-width="1.5"/>
  <text x="1108" y="604" font-size="13" font-weight="700" fill="#92400E">5. DATA &amp; PRIVATE ARTIFACT TIER</text>
  <g transform="translate(1108,618)">
    <rect x="0" y="0" width="428" height="74" rx="8" fill="#FFFFFF" stroke="#D97706" stroke-width="1.2"/>
    <text x="16" y="24" font-size="13" font-weight="700" fill="#92400E">MySQL 8.0 Relational Database</text>
    <text x="16" y="44" font-size="11.5" fill="#334155">Academic Hierarchy, Access Scopes, Exams, Rubrics,</text>
    <text x="16" y="61" font-size="11.5" fill="#334155">Submissions, Criterion Scores, Score History, Audit Logs</text>

    <rect x="0" y="86" width="428" height="74" rx="8" fill="#FFFFFF" stroke="#D97706" stroke-width="1.2"/>
    <text x="16" y="110" font-size="13" font-weight="700" fill="#92400E">Private Submission Storage</text>
    <text x="16" y="130" font-size="11.5" fill="#334155">Non-public artifact disk (storage/app/submissions)</text>
    <text x="16" y="147" font-size="11.5" fill="#334155">SHA-256 verified .docx, .xlsx, .sql, .py/.java/.c files</text>
  </g>

  <!-- Footer Note -->
  <rect x="40" y="830" width="1520" height="170" rx="10" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.2"/>
  <text x="64" y="858" font-size="13" font-weight="700" fill="#0F172A">Architectural Governance &amp; Synchronization Notes</text>
  <text x="64" y="884" font-size="12" fill="#334155">1. Official Scope Defaults: SARAS_ENABLE_WEB_DEV=false and SARAS_ENABLE_ATTENDANCE=false preserve historical data while enforcing the 4-competency manuscript scope on new assessments.</text>
  <text x="64" y="908" font-size="12" fill="#334155">2. Separation of Duties: EDP System Administrators provision exams/rosters/users but cannot approve academic rubrics, alter scores, or release results; Dean/Program Chair write flags default to false.</text>
  <text x="64" y="932" font-size="12" fill="#334155">3. Fail-Closed Integrity: No heuristic fallback formula exists. Unverified AI or sandbox states remain unresolved until adjudicated by an authorized Proctor Evaluator prior to explicit result release.</text>
  <text x="64" y="956" font-size="12" fill="#334155">4. Provisional Baseline: Aligned with the November 23, 2026 manuscript PDF (pending final institutional approval and verification of SARAS_Route2_Manuscript_v4_Corrected.docx).</text>

  <!-- Connectors -->
  <line x1="800" y1="228" x2="800" y2="254" stroke="#1E293B" stroke-width="2" marker-end="url(#arr)"/>
  <line x1="800" y1="350" x2="800" y2="378" stroke="#1E293B" stroke-width="2" marker-end="url(#arr)"/>
  <line x1="550" y1="548" x2="550" y2="578" stroke="#1E293B" stroke-width="2" marker-end="url(#arr)"/>
  <line x1="1322" y1="548" x2="1322" y2="578" stroke="#1E293B" stroke-width="2" marker-end="url(#arr)"/>
  <line x1="1060" y1="688" x2="1084" y2="688" stroke="#1E293B" stroke-width="2" marker-end="url(#arr)"/>
</svg>"""


FIG3_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1560 700" width="1560" height="700" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, sans-serif;">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 1.5 L8 5 L0 8.5 z" fill="#1E293B"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="1560" height="700" fill="#FFFFFF"/>
  <text x="780" y="48" text-anchor="middle" font-size="24" font-weight="700" fill="#0F172A">Figure 3. SARAS Input-Process-Output (IPO) Conceptual Model</text>
  <text x="780" y="74" text-anchor="middle" font-size="13" fill="#475569">Four Official Competencies · Backend-Controlled Grading Dispatch · Fail-Closed Evaluation · Authorized Human Release</text>

  <!-- INPUT -->
  <rect x="40" y="108" width="440" height="530" rx="12" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="1.8"/>
  <rect x="40" y="108" width="440" height="46" rx="12" fill="#1D4ED8"/>
  <text x="260" y="138" text-anchor="middle" font-size="16" font-weight="700" fill="#FFFFFF">INPUT</text>
  <g transform="translate(64,174)" font-size="13" fill="#1E293B">
    <text x="0" y="16" font-weight="700" fill="#1E3A8A">1. Approved Assessment Configuration</text>
    <text x="12" y="38">• Revalida cycles, academic hierarchy &amp; exams</text>
    <text x="12" y="58">• Proctor-approved rubric criteria (sum = 100%)</text>
    <text x="12" y="78">• Exam deadlines &amp; enabled official competencies</text>

    <text x="0" y="118" font-weight="700" fill="#1E3A8A">2. Student Practical Deliverables (&lt;= 20 MiB)</text>
    <text x="12" y="140">• Word Processing (.docx)</text>
    <text x="12" y="160">• Spreadsheet (.xlsx)</text>
    <text x="12" y="180">• Database (.sql)</text>
    <text x="12" y="200">• Programming (.py, .java, .c)</text>

    <text x="0" y="240" font-weight="700" fill="#1E3A8A">3. Authorization &amp; Roster Context</text>
    <text x="12" y="262">• Single-session JWT identity (4 canonical roles)</text>
    <text x="12" y="282">• Room, seat &amp; Proctor roster assignments</text>
    <text x="12" y="302">• Conjunctive department/program access scopes</text>
    <text x="12" y="322">• Proctor review remarks &amp; release authorization</text>
  </g>

  <!-- PROCESS -->
  <rect x="530" y="108" width="500" height="530" rx="12" fill="#F0FDF4" stroke="#047857" stroke-width="1.8"/>
  <rect x="530" y="108" width="500" height="46" rx="12" fill="#047857"/>
  <text x="780" y="138" text-anchor="middle" font-size="16" font-weight="700" fill="#FFFFFF">PROCESS</text>
  <g transform="translate(554,174)" font-size="13" fill="#1E293B">
    <rect x="0" y="0" width="452" height="72" rx="8" fill="#FFFFFF" stroke="#10B981"/>
    <text x="14" y="24" font-weight="700" fill="#065F46">Step 1: Validation &amp; Transaction-Safe Dispatch</text>
    <text x="14" y="44" font-size="12">Deadline, MIME, 20 MiB, OOXML zip-bomb/XXE checks,</text>
    <text x="14" y="60" font-size="12">SHA-256 hash, lockForUpdate, afterCommit queue dispatch</text>

    <rect x="0" y="88" width="452" height="72" rx="8" fill="#FFFFFF" stroke="#10B981"/>
    <text x="14" y="112" font-weight="700" fill="#065F46">Step 2: Evidence Extraction &amp; Deterministic Checks</text>
    <text x="14" y="132" font-size="12">Python parsers (python-docx, openpyxl, sqlparse) &amp;</text>
    <text x="14" y="148" font-size="12">isolated Programming/Database sandbox execution</text>

    <rect x="0" y="176" width="452" height="72" rx="8" fill="#FFFFFF" stroke="#7C3AED"/>
    <text x="14" y="200" font-weight="700" fill="#5B21B6">Step 3: Provisional Fail-Closed AI Evaluation</text>
    <text x="14" y="220" font-size="12">Ollama Qwen3 8B (Q4_K_M, temp=0) evidence rationale;</text>
    <text x="14" y="236" font-size="12">offline/invalid output marks unresolved (0 fabricated scores)</text>

    <rect x="0" y="264" width="452" height="72" rx="8" fill="#FFFFFF" stroke="#059669"/>
    <text x="14" y="288" font-weight="700" fill="#065F46">Step 4: Human Academic Review &amp; Approval</text>
    <text x="14" y="308" font-size="12">Proctor inspects evidence, confirms or overrides criteria</text>
    <text x="14" y="324" font-size="12">(mandatory internal remark -&gt; ScoreAdjustmentHistory)</text>

    <rect x="0" y="352" width="452" height="72" rx="8" fill="#FFFFFF" stroke="#0F172A"/>
    <text x="14" y="376" font-weight="700" fill="#0F172A">Step 5: Official Release Gate &amp; Audit Recording</text>
    <text x="14" y="396" font-size="12">OfficialResultService verifies all required competencies</text>
    <text x="14" y="412" font-size="12">confirmed &amp; unresolved=0 before unlocking student PDF</text>
  </g>

  <!-- OUTPUT -->
  <rect x="1080" y="108" width="440" height="530" rx="12" fill="#FFFBEB" stroke="#B45309" stroke-width="1.8"/>
  <rect x="1080" y="108" width="440" height="46" rx="12" fill="#B45309"/>
  <text x="1300" y="138" text-anchor="middle" font-size="16" font-weight="700" fill="#FFFFFF">OUTPUT</text>
  <g transform="translate(1104,174)" font-size="13" fill="#1E293B">
    <text x="0" y="16" font-weight="700" fill="#92400E">1. Official Assessment Results</text>
    <text x="12" y="38">• Explicitly released composite &amp; skill scores</text>
    <text x="12" y="58">• Itemized criterion-level score breakdowns</text>
    <text x="12" y="78">• Diagnostic remediation feedback</text>

    <text x="0" y="118" font-weight="700" fill="#92400E">2. Institutional Reports &amp; Documents</text>
    <text x="12" y="140">• Individual Revalida Result PDF (DomPDF)</text>
    <text x="12" y="160">• Exam Roster &amp; Door Signage PDFs</text>

    <text x="0" y="200" font-weight="700" fill="#92400E">3. Governance, Analytics &amp; Audits</text>
    <text x="12" y="222">• Department/program-scoped analytics &amp; trends</text>
    <text x="12" y="242">• Privacy-aware released competition rankings</text>
    <text x="12" y="262">• Append-only ScoreAdjustmentHistory trail</text>
    <text x="12" y="282">• Scoped AuditLog records &amp; KPI counters</text>
  </g>

  <line x1="480" y1="373" x2="530" y2="373" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arr)"/>
  <line x1="1030" y1="373" x2="1080" y2="373" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arr)"/>
</svg>"""


FIG4_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1560 920" width="1560" height="920" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, sans-serif;">
  <defs>
    <marker id="open-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L8 5 L1 8.5" fill="none" stroke="#6D28D9" stroke-width="1.6"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="1560" height="920" fill="#FFFFFF"/>
  <text x="780" y="42" text-anchor="middle" font-size="24" font-weight="700" fill="#0F172A">Figure 4. SARAS Use Case Diagram (Four Canonical Actors)</text>
  <text x="780" y="66" text-anchor="middle" font-size="13" fill="#475569">Saint Michael College of Caraga — CCIS | Provisional Nov 23 Manuscript Alignment (Obsolete 6-Actor / Finance / G Suite / 50 MB Removed)</text>

  <!-- System Boundary -->
  <rect x="300" y="90" width="960" height="790" rx="14" fill="#F8FAFC" stroke="#0F172A" stroke-width="2"/>
  <text x="780" y="120" text-anchor="middle" font-size="15" font-weight="700" fill="#0F172A">Skill-Based Automated Revalida Assessment System (SARAS)</text>

  <!-- Left Actors -->
  <!-- Student Examinee -->
  <g transform="translate(130,220)">
    <circle cx="0" cy="-34" r="18" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="2"/>
    <line x1="0" y1="-16" x2="0" y2="32" stroke="#1D4ED8" stroke-width="2"/>
    <line x1="-24" y1="2" x2="24" y2="2" stroke="#1D4ED8" stroke-width="2"/>
    <line x1="0" y1="32" x2="-20" y2="64" stroke="#1D4ED8" stroke-width="2"/>
    <line x1="0" y1="32" x2="20" y2="64" stroke="#1D4ED8" stroke-width="2"/>
    <text x="0" y="88" text-anchor="middle" font-size="14" font-weight="700" fill="#1E3A8A">Student Examinee</text>
    <text x="0" y="106" text-anchor="middle" font-size="11" fill="#475569">(student)</text>
  </g>

  <!-- Proctor Evaluator -->
  <g transform="translate(130,610)">
    <circle cx="0" cy="-34" r="18" fill="#ECFDF5" stroke="#047857" stroke-width="2"/>
    <line x1="0" y1="-16" x2="0" y2="32" stroke="#047857" stroke-width="2"/>
    <line x1="-24" y1="2" x2="24" y2="2" stroke="#047857" stroke-width="2"/>
    <line x1="0" y1="32" x2="-20" y2="64" stroke="#047857" stroke-width="2"/>
    <line x1="0" y1="32" x2="20" y2="64" stroke="#047857" stroke-width="2"/>
    <text x="0" y="88" text-anchor="middle" font-size="14" font-weight="700" fill="#065F46">Proctor Evaluator</text>
    <text x="0" y="106" text-anchor="middle" font-size="11" fill="#475569">(proctor, faculty)</text>
  </g>

  <!-- Right Actors -->
  <!-- EDP System Administrator -->
  <g transform="translate(1430,220)">
    <circle cx="0" cy="-34" r="18" fill="#FFFBEB" stroke="#B45309" stroke-width="2"/>
    <line x1="0" y1="-16" x2="0" y2="32" stroke="#B45309" stroke-width="2"/>
    <line x1="-24" y1="2" x2="24" y2="2" stroke="#B45309" stroke-width="2"/>
    <line x1="0" y1="32" x2="-20" y2="64" stroke="#B45309" stroke-width="2"/>
    <line x1="0" y1="32" x2="20" y2="64" stroke="#B45309" stroke-width="2"/>
    <text x="0" y="88" text-anchor="middle" font-size="14" font-weight="700" fill="#92400E">EDP System Admin</text>
    <text x="0" y="106" text-anchor="middle" font-size="11" fill="#475569">(edp, admin)</text>
    <text x="0" y="122" text-anchor="middle" font-size="10.5" fill="#B45309">No Rubric/Score Approval</text>
  </g>

  <!-- Dean / Program Chair -->
  <g transform="translate(1430,610)">
    <circle cx="0" cy="-34" r="18" fill="#F5F3FF" stroke="#6D28D9" stroke-width="2"/>
    <line x1="0" y1="-16" x2="0" y2="32" stroke="#6D28D9" stroke-width="2"/>
    <line x1="-24" y1="2" x2="24" y2="2" stroke="#6D28D9" stroke-width="2"/>
    <line x1="0" y1="32" x2="-20" y2="64" stroke="#6D28D9" stroke-width="2"/>
    <line x1="0" y1="32" x2="20" y2="64" stroke="#6D28D9" stroke-width="2"/>
    <text x="0" y="88" text-anchor="middle" font-size="14" font-weight="700" fill="#5B21B6">Dean / Program Chair</text>
    <text x="0" y="106" text-anchor="middle" font-size="11" fill="#475569">(dean, program_chair)</text>
    <text x="0" y="122" text-anchor="middle" font-size="10.5" fill="#6D28D9">Dept/Program Scoped</text>
  </g>

  <!-- Use Cases (Ellipses) -->
  <!-- Shared Auth -->
  <ellipse cx="780" cy="175" rx="220" ry="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.6"/>
  <text x="780" y="180" text-anchor="middle" font-size="13" font-weight="600" fill="#0F172A">Authenticate &amp; Manage Single-Session JWT</text>

  <!-- Student Use Cases -->
  <ellipse cx="540" cy="270" rx="205" ry="32" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
  <text x="540" y="266" text-anchor="middle" font-size="12.5" font-weight="600" fill="#1E3A8A">Upload Practical Deliverables</text>
  <text x="540" y="283" text-anchor="middle" font-size="11" fill="#334155">(4 Official Competencies, &lt;=20 MiB, Pre-Deadline)</text>

  <ellipse cx="540" cy="355" rx="205" ry="30" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
  <text x="540" y="360" text-anchor="middle" font-size="12.5" font-weight="600" fill="#1E3A8A">Track Status &amp; Download Released Result PDF</text>

  <!-- EDP Admin Use Cases -->
  <ellipse cx="1015" cy="270" rx="205" ry="32" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
  <text x="1015" y="266" text-anchor="middle" font-size="12.5" font-weight="600" fill="#92400E">Provision Cycles, Hierarchy &amp; Exams</text>
  <text x="1015" y="283" text-anchor="middle" font-size="11" fill="#475569">(Activation Blocked Until Rubric Approved)</text>

  <ellipse cx="1015" cy="355" rx="205" ry="30" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
  <text x="1015" y="360" text-anchor="middle" font-size="12.5" font-weight="600" fill="#92400E">Manage Users, Scopes, Rooms &amp; Rosters</text>

  <ellipse cx="1015" cy="440" rx="205" ry="30" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
  <text x="1015" y="445" text-anchor="middle" font-size="12.5" font-weight="600" fill="#92400E">View System Health &amp; Full Audit Logs</text>

  <!-- Proctor Use Cases -->
  <ellipse cx="540" cy="520" rx="205" ry="32" fill="#ECFDF5" stroke="#059669" stroke-width="1.5"/>
  <text x="540" y="516" text-anchor="middle" font-size="12.5" font-weight="600" fill="#065F46">Author &amp; Approve Draft Academic Rubrics</text>
  <text x="540" y="533" text-anchor="middle" font-size="11" fill="#334155">(Assigned Exams — Provisional Default)</text>

  <ellipse cx="540" cy="610" rx="205" ry="32" fill="#ECFDF5" stroke="#059669" stroke-width="1.5"/>
  <text x="540" y="606" text-anchor="middle" font-size="12.5" font-weight="600" fill="#065F46">Review Evidence &amp; Validate / Override Scores</text>
  <text x="540" y="623" text-anchor="middle" font-size="11" fill="#334155">(Mandatory Remarks -&gt; ScoreAdjustmentHistory)</text>

  <ellipse cx="540" cy="700" rx="205" ry="30" fill="#ECFDF5" stroke="#059669" stroke-width="1.5"/>
  <text x="540" y="705" text-anchor="middle" font-size="12.5" font-weight="600" fill="#065F46">Explicitly Release Official Student Results</text>

  <!-- Shared Oversight / Analytics -->
  <ellipse cx="1015" cy="575" rx="205" ry="32" fill="#F5F3FF" stroke="#7C3AED" stroke-width="1.5"/>
  <text x="1015" y="571" text-anchor="middle" font-size="12.5" font-weight="600" fill="#5B21B6">View Dept/Program-Scoped Analytics</text>
  <text x="1015" y="588" text-anchor="middle" font-size="11" fill="#475569">&amp; Read-Only Rubrics / Reviews / Audit Logs</text>

  <!-- Conditional Academic Approval -->
  <ellipse cx="1015" cy="700" rx="205" ry="36" fill="#FAF5FF" stroke="#7C3AED" stroke-width="1.6" stroke-dasharray="6,4"/>
  <text x="1015" y="694" text-anchor="middle" font-size="12.5" font-weight="700" fill="#5B21B6">Conditional Scoped Academic Approval</text>
  <text x="1015" y="712" text-anchor="middle" font-size="10.5" fill="#6D28D9">(Disabled by Default; Explicit SMCC Grant Only)</text>

  <!-- Legend inside bottom -->
  <text x="780" y="845" text-anchor="middle" font-size="11.5" fill="#475569">Solid Line = Default Authorized Association   |   Dashed Line = Conditional Capability (Disabled by Default in user_access_scopes)</text>

  <!-- Associations: Student -->
  <line x1="160" y1="205" x2="560" y2="175" stroke="#1D4ED8" stroke-width="1.5"/>
  <line x1="160" y1="225" x2="335" y2="270" stroke="#1D4ED8" stroke-width="1.5"/>
  <line x1="160" y1="245" x2="335" y2="355" stroke="#1D4ED8" stroke-width="1.5"/>

  <!-- Associations: Proctor -->
  <line x1="160" y1="580" x2="560" y2="185" stroke="#047857" stroke-width="1.3" stroke-opacity="0.65"/>
  <line x1="160" y1="595" x2="335" y2="520" stroke="#047857" stroke-width="1.5"/>
  <line x1="160" y1="610" x2="335" y2="610" stroke="#047857" stroke-width="1.5"/>
  <line x1="160" y1="628" x2="335" y2="700" stroke="#047857" stroke-width="1.5"/>

  <!-- Associations: EDP Admin -->
  <line x1="1400" y1="205" x2="1000" y2="175" stroke="#B45309" stroke-width="1.5"/>
  <line x1="1400" y1="225" x2="1220" y2="270" stroke="#B45309" stroke-width="1.5"/>
  <line x1="1400" y1="245" x2="1220" y2="355" stroke="#B45309" stroke-width="1.5"/>
  <line x1="1400" y1="265" x2="1220" y2="440" stroke="#B45309" stroke-width="1.5"/>

  <!-- Associations: Dean / Program Chair -->
  <line x1="1400" y1="580" x2="1000" y2="185" stroke="#6D28D9" stroke-width="1.3" stroke-opacity="0.65"/>
  <line x1="1400" y1="600" x2="1220" y2="575" stroke="#6D28D9" stroke-width="1.5"/>
  <line x1="1400" y1="630" x2="1220" y2="700" stroke="#6D28D9" stroke-width="1.6" stroke-dasharray="6,4" marker-end="url(#open-arr)"/>
</svg>"""


FIG13_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1680 1120" width="1680" height="1120" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, sans-serif;">
  <rect x="0" y="0" width="1680" height="1120" fill="#FFFFFF"/>
  <text x="840" y="42" text-anchor="middle" font-size="24" font-weight="700" fill="#0F172A">Figure 13. SARAS Entity Relationship Diagram (MySQL 8.0 Schema)</text>
  <text x="840" y="66" text-anchor="middle" font-size="13" fill="#475569">Academic Hierarchy, Granular Access Scopes, Exams, Versioned Rubrics, Submissions, Criterion Scores, Score History &amp; Audit Logs</text>

  <!-- Cluster 1: Identity & Academic Hierarchy -->
  <rect x="30" y="90" width="520" height="480" rx="10" fill="#F8FAFC" stroke="#1D4ED8" stroke-width="1.5"/>
  <text x="48" y="114" font-size="12.5" font-weight="700" fill="#1E3A8A">CLUSTER 1 — IDENTITY, ROLES &amp; ACADEMIC HIERARCHY</text>

  <g transform="translate(48,128)" font-size="11.5">
    <rect x="0" y="0" width="230" height="186" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="0" y="0" width="230" height="26" rx="6" fill="#1E3A8A"/>
    <text x="10" y="18" font-weight="700" fill="#FFFFFF">users</text>
    <text x="10" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id (bigint)</text>
    <text x="10" y="62" fill="#0F172A"><tspan font-weight="700">UQ</tspan> student_id, email</text>
    <text x="10" y="80" fill="#0F172A">role (7 internal -&gt; 4 canonical)</text>
    <text x="10" y="98" fill="#0F172A"><tspan font-weight="700">FK</tspan> department_id</text>
    <text x="10" y="116" fill="#0F172A"><tspan font-weight="700">FK</tspan> program_id</text>
    <text x="10" y="134" fill="#0F172A">active_session_id (JWT SID)</text>
    <text x="10" y="152" fill="#475569">name, password, timestamps</text>

    <rect x="250" y="0" width="236" height="226" rx="6" fill="#FFFFFF" stroke="#7C3AED"/>
    <rect x="250" y="0" width="236" height="26" rx="6" fill="#5B21B6"/>
    <text x="260" y="18" font-weight="700" fill="#FFFFFF">user_access_scopes</text>
    <text x="260" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> user_id</text>
    <text x="260" y="62" fill="#0F172A"><tspan font-weight="700">FK</tspan> department_id, program_id</text>
    <text x="260" y="80" fill="#0F172A"><tspan font-weight="700">FK</tspan> course_id, revalida_cycle_id</text>
    <text x="260" y="98" fill="#0F172A">scope_role (oversight/proctor)</text>
    <text x="260" y="118" font-weight="700" fill="#5B21B6">Granular Flags (DEFAULT false):</text>
    <text x="260" y="136" fill="#334155">• can_edit_rubrics</text>
    <text x="260" y="154" fill="#334155">• can_approve_rubrics</text>
    <text x="260" y="172" fill="#334155">• can_modify_scores</text>
    <text x="260" y="190" fill="#334155">• can_validate_scores</text>
    <text x="260" y="208" fill="#334155">• can_release_results</text>

    <rect x="0" y="206" width="230" height="106" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="0" y="206" width="230" height="26" rx="6" fill="#1E3A8A"/>
    <text x="10" y="224" font-weight="700" fill="#FFFFFF">departments / programs / courses</text>
    <text x="10" y="250" fill="#0F172A">departments (PK id, UQ code)</text>
    <text x="10" y="268" fill="#0F172A">programs (PK id, FK department_id)</text>
    <text x="10" y="286" fill="#0F172A">courses (PK id, FK program_id)</text>
    <text x="10" y="302" fill="#475569">is_active, year_level, semester</text>

    <rect x="250" y="244" width="236" height="176" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="250" y="244" width="236" height="26" rx="6" fill="#0F172A"/>
    <text x="260" y="262" font-weight="700" fill="#FFFFFF">audit_logs (Immutable)</text>
    <text x="260" y="288" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> user_id</text>
    <text x="260" y="306" fill="#0F172A">action, resource_type, resource_id</text>
    <text x="260" y="324" fill="#0F172A">old_values (json), new_values (json)</text>
    <text x="260" y="342" fill="#0F172A">ip_address, user_agent, created_at</text>
    <text x="260" y="366" font-size="10.5" fill="#5B21B6">Scoped via ProctorAccess::auditLogsFor()</text>
    <text x="260" y="382" font-size="10.5" fill="#5B21B6">for Dean / Program Chair read-only view</text>

    <rect x="0" y="328" width="230" height="92" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="0" y="328" width="230" height="26" rx="6" fill="#334155"/>
    <text x="10" y="346" font-weight="700" fill="#FFFFFF">active_assessment_sessions</text>
    <text x="10" y="372" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> user_id, exam_id</text>
    <text x="10" y="390" fill="#0F172A">session_token, status, heartbeat_at</text>
    <text x="10" y="408" fill="#475569">Single-session &amp; termination control</text>
  </g>

  <!-- Cluster 2: Exams, Cycles & Rosters -->
  <rect x="574" y="90" width="532" height="480" rx="10" fill="#F8FAFC" stroke="#047857" stroke-width="1.5"/>
  <text x="592" y="114" font-size="12.5" font-weight="700" fill="#065F46">CLUSTER 2 — REVALIDA CYCLES, EXAMS &amp; ROSTERS</text>

  <g transform="translate(592,128)" font-size="11.5">
    <rect x="0" y="0" width="240" height="136" rx="6" fill="#FFFFFF" stroke="#059669"/>
    <rect x="0" y="0" width="240" height="26" rx="6" fill="#065F46"/>
    <text x="10" y="18" font-weight="700" fill="#FFFFFF">revalida_cycles &amp; enrollments</text>
    <text x="10" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id, school_year_label</text>
    <text x="10" y="62" fill="#0F172A">status, is_active</text>
    <text x="10" y="86" font-weight="700" fill="#065F46">student_revalida_assignments</text>
    <text x="10" y="104" fill="#0F172A"><tspan font-weight="700">FK</tspan> student_id, revalida_cycle_id</text>
    <text x="10" y="122" fill="#475569">status, timestamps</text>

    <rect x="256" y="0" width="240" height="200" rx="6" fill="#FFFFFF" stroke="#059669"/>
    <rect x="256" y="0" width="240" height="26" rx="6" fill="#065F46"/>
    <text x="266" y="18" font-weight="700" fill="#FFFFFF">exams</text>
    <text x="266" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">UQ</tspan> code</text>
    <text x="266" y="62" fill="#0F172A"><tspan font-weight="700">FK</tspan> revalida_cycle_id, created_by</text>
    <text x="266" y="80" fill="#0F172A"><tspan font-weight="700">FK</tspan> department_id, program_id</text>
    <text x="266" y="98" fill="#0F172A"><tspan font-weight="700">FK</tspan> course_id</text>
    <text x="266" y="116" fill="#0F172A">name, year_level, semester</text>
    <text x="266" y="134" fill="#0F172A">date, deadline (server-enforced)</text>
    <text x="266" y="152" fill="#0F172A">status (draft/active/closed/archived)</text>
    <text x="266" y="170" fill="#475569">required_skills_count</text>

    <rect x="0" y="154" width="240" height="126" rx="6" fill="#FFFFFF" stroke="#059669"/>
    <rect x="0" y="154" width="240" height="26" rx="6" fill="#065F46"/>
    <text x="10" y="172" font-weight="700" fill="#FFFFFF">exam_skills</text>
    <text x="10" y="198" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> exam_id</text>
    <text x="10" y="216" fill="#0F172A">skill_type (4 official + historical)</text>
    <text x="10" y="234" fill="#0F172A">programming_language, enabled</text>
    <text x="10" y="252" fill="#475569">task_description, starter_file</text>

    <rect x="0" y="296" width="496" height="124" rx="6" fill="#FFFFFF" stroke="#059669"/>
    <rect x="0" y="296" width="496" height="26" rx="6" fill="#065F46"/>
    <text x="10" y="314" font-weight="700" fill="#FFFFFF">rooms &amp; room_assignments</text>
    <text x="10" y="340" fill="#0F172A">rooms: <tspan font-weight="700">PK</tspan> id, name, capacity | room_assignments: <tspan font-weight="700">PK</tspan> id, <tspan font-weight="700">FK</tspan> room_id, exam_id, student_user_id, proctor_user_id</text>
    <text x="10" y="360" fill="#0F172A">student_id, student_name, program, year_level, section, seat_number, time_slot, date</text>
    <text x="10" y="380" fill="#475569">attendance_status (historical column preserved; check-in mutations disabled when SARAS_ENABLE_ATTENDANCE=false)</text>
    <text x="10" y="400" fill="#065F46">Active exam visibility strictly requires room_id IS NOT NULL; draft rubric pre-assignment allowed when exam.status=draft.</text>
  </g>

  <!-- Cluster 3: Versioned Rubrics -->
  <rect x="1130" y="90" width="520" height="480" rx="10" fill="#F8FAFC" stroke="#B45309" stroke-width="1.5"/>
  <text x="1148" y="114" font-size="12.5" font-weight="700" fill="#92400E">CLUSTER 3 — VERSIONED RUBRICS &amp; TEST SUITES</text>

  <g transform="translate(1148,128)" font-size="11.5">
    <rect x="0" y="0" width="484" height="142" rx="6" fill="#FFFFFF" stroke="#D97706"/>
    <rect x="0" y="0" width="484" height="26" rx="6" fill="#92400E"/>
    <text x="10" y="18" font-weight="700" fill="#FFFFFF">rubrics (Versioned; Proctor / Authorized Oversight Approved)</text>
    <text x="10" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> exam_id, created_by, approved_by</text>
    <text x="10" y="64" fill="#0F172A">name, version (int), status (draft / approved / legacy), approved_at</text>
    <text x="10" y="84" fill="#475569">• Submission-linked rubrics cannot be deleted (422); bulkCriteria forks new version</text>
    <text x="10" y="102" fill="#475569">• Closed/archived exams freeze all rubric mutations and approvals (422)</text>
    <text x="10" y="120" fill="#92400E">• EDP Administrators excluded from independent rubric approval (403)</text>

    <rect x="0" y="158" width="484" height="122" rx="6" fill="#FFFFFF" stroke="#D97706"/>
    <rect x="0" y="158" width="484" height="26" rx="6" fill="#92400E"/>
    <text x="10" y="176" font-weight="700" fill="#FFFFFF">rubric_criteria</text>
    <text x="10" y="202" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> rubric_id</text>
    <text x="10" y="222" fill="#0F172A">skill_type, eval_type (deterministic / ai_assisted / hybrid / manual)</text>
    <text x="10" y="242" fill="#0F172A">criteria, weight (per-skill sum = 100%), max_points, rule_config (json), sort_order</text>

    <rect x="0" y="296" width="484" height="124" rx="6" fill="#FFFFFF" stroke="#D97706"/>
    <rect x="0" y="296" width="484" height="26" rx="6" fill="#92400E"/>
    <text x="10" y="314" font-weight="700" fill="#FFFFFF">test_cases</text>
    <text x="10" y="340" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> rubric_criterion_id</text>
    <text x="10" y="360" fill="#0F172A">input, expected_output, is_hidden (bool), points, description</text>
    <text x="10" y="382" fill="#475569">Executed in isolated ProgrammingSandboxService / Judge0 fallback</text>
  </g>

  <!-- Cluster 4 & 5: Submissions, Checks, AI, Itemized Scores & Append-Only History -->
  <rect x="30" y="596" width="1620" height="492" rx="10" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.5"/>
  <text x="48" y="620" font-size="12.5" font-weight="700" fill="#0F172A">CLUSTERS 4 &amp; 5 — SUBMISSIONS, EVIDENCE CHECKS, AI ASSESSMENTS, CRITERION SCORING &amp; APPEND-ONLY SCORE HISTORY</text>

  <g transform="translate(48,636)" font-size="11.5">
    <rect x="0" y="0" width="300" height="204" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="0" y="0" width="300" height="26" rx="6" fill="#0F172A"/>
    <text x="10" y="18" font-weight="700" fill="#FFFFFF">submissions</text>
    <text x="10" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> student_id, exam_id, rubric_id</text>
    <text x="10" y="64" fill="#0F172A">skill_area, submitted_at</text>
    <text x="10" y="84" fill="#0F172A">status (queued/checking/checked/</text>
    <text x="10" y="102" fill="#0F172A">ai_grading/provisional/graded/grading_failed)</text>
    <text x="10" y="124" fill="#475569">Auto-dispatched via ProcessGradingJob</text>
    <text x="10" y="142" fill="#475569">after transaction commit</text>

    <rect x="0" y="220" width="300" height="196" rx="6" fill="#FFFFFF" stroke="#334155"/>
    <rect x="0" y="220" width="300" height="26" rx="6" fill="#334155"/>
    <text x="10" y="238" font-weight="700" fill="#FFFFFF">submission_files</text>
    <text x="10" y="264" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> submission_id</text>
    <text x="10" y="284" fill="#0F172A">file_name, original_name, file_path</text>
    <text x="10" y="304" fill="#0F172A">file_type, mime_type, file_size (&lt;=20 MiB)</text>
    <text x="10" y="324" fill="#0F172A">file_hash (SHA-256 integrity digest)</text>
    <text x="10" y="346" fill="#475569">Stored in private non-public storage</text>

    <rect x="322" y="0" width="320" height="204" rx="6" fill="#FFFFFF" stroke="#059669"/>
    <rect x="322" y="0" width="320" height="26" rx="6" fill="#065F46"/>
    <text x="332" y="18" font-weight="700" fill="#FFFFFF">deterministic_checks (Tier 1)</text>
    <text x="332" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> submission_id, rubric_criterion_id</text>
    <text x="332" y="64" fill="#0F172A">criterion_code, check_type, passed (bool)</text>
    <text x="332" y="84" fill="#0F172A">score, max_score, details (json)</text>
    <text x="332" y="104" fill="#0F172A">evaluation_status (MET/PARTIAL/UNMET/</text>
    <text x="332" y="122" fill="#0F172A">NEEDS_REVIEW/UNVERIFIABLE)</text>

    <rect x="322" y="220" width="320" height="196" rx="6" fill="#FFFFFF" stroke="#7C3AED"/>
    <rect x="322" y="220" width="320" height="26" rx="6" fill="#5B21B6"/>
    <text x="332" y="238" font-weight="700" fill="#FFFFFF">ai_assessments (Tier 2 — Fail-Closed)</text>
    <text x="332" y="264" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> submission_id</text>
    <text x="332" y="284" fill="#0F172A">model_used (default qwen3:8b), prompt_version</text>
    <text x="332" y="304" fill="#0F172A">status (completed / unavailable / failed)</text>
    <text x="332" y="324" fill="#0F172A">justification, feedback, raw_response (json)</text>
    <text x="332" y="344" fill="#0F172A">duration_ms (telemetry)</text>

    <rect x="664" y="0" width="440" height="204" rx="6" fill="#FFFFFF" stroke="#1D4ED8"/>
    <rect x="664" y="0" width="440" height="26" rx="6" fill="#1E3A8A"/>
    <text x="674" y="18" font-weight="700" fill="#FFFFFF">submission_criterion_scores (Itemized)</text>
    <text x="674" y="44" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">FK</tspan> submission_id, rubric_id, rubric_criterion_id</text>
    <text x="674" y="64" fill="#0F172A">automated_points, awarded_points, max_points</text>
    <text x="674" y="84" fill="#0F172A">criterion_feedback, evaluation_status, is_overridden</text>
    <text x="674" y="104" fill="#0F172A"><tspan font-weight="700">FK</tspan> updated_by (Proctor Evaluator)</text>
    <text x="674" y="128" fill="#475569">Authoritative sum drives FinalScore &amp; student PDF breakdown</text>

    <rect x="664" y="220" width="440" height="196" rx="6" fill="#FFFFFF" stroke="#047857"/>
    <rect x="664" y="220" width="440" height="26" rx="6" fill="#065F46"/>
    <text x="674" y="238" font-weight="700" fill="#FFFFFF">final_scores (Tier 3 — Human Release Gate)</text>
    <text x="674" y="264" fill="#0F172A"><tspan font-weight="700">PK</tspan> id | <tspan font-weight="700">UQ,FK</tspan> submission_id</text>
    <text x="674" y="284" fill="#0F172A">automated_score, final_score, max_points, unresolved_points</text>
    <text x="674" y="304" fill="#0F172A">status (provisional / confirmed / overridden)</text>
    <text x="674" y="324" fill="#0F172A"><tspan font-weight="700">FK</tspan> reviewed_by, confirmed_at, proctor_feedback</text>
    <text x="674" y="344" fill="#0F172A">is_released (bool), <tspan font-weight="700">FK</tspan> released_by, released_at</text>

    <rect x="1126" y="0" width="458" height="416" rx="6" fill="#FFFFFF" stroke="#B45309"/>
    <rect x="1126" y="0" width="458" height="26" rx="6" fill="#92400E"/>
    <text x="1136" y="18" font-weight="700" fill="#FFFFFF">score_adjustment_histories (Append-Only)</text>
    <text x="1136" y="48" fill="#0F172A"><tspan font-weight="700">PK</tspan> id</text>
    <text x="1136" y="70" fill="#0F172A"><tspan font-weight="700">FK</tspan> submission_id</text>
    <text x="1136" y="92" fill="#0F172A"><tspan font-weight="700">FK</tspan> final_score_id</text>
    <text x="1136" y="114" fill="#0F172A"><tspan font-weight="700">FK</tspan> rubric_criterion_id (nullable for composite)</text>
    <text x="1136" y="136" fill="#0F172A"><tspan font-weight="700">FK</tspan> adjusted_by (Proctor Evaluator)</text>
    <text x="1136" y="158" fill="#0F172A">previous_score / new_score</text>
    <text x="1136" y="180" fill="#0F172A">internal_remark (mandatory on score change)</text>
    <text x="1136" y="202" fill="#0F172A">evidence_reference (json), created_at</text>
    <text x="1136" y="242" font-weight="700" fill="#92400E">Integrity Guarantees:</text>
    <text x="1136" y="264" fill="#334155">• Strictly append-only (no destructive edits)</text>
    <text x="1136" y="284" fill="#334155">• Mandatory remark enforced on override</text>
    <text x="1136" y="304" fill="#334155">• Full criterion-level revision auditability</text>
    <text x="1136" y="324" fill="#334155">• Linked to Proctor identity &amp; timestamps</text>
  </g>
</svg>"""


FIGURES = [
    ("saras-system-architecture", FIG2_SVG, 1600, 1040),
    ("saras-ipo-diagram", FIG3_SVG, 1560, 700),
    ("saras-use-case-diagram", FIG4_SVG, 1560, 920),
    ("saras-erd", FIG13_SVG, 1680, 1120),
]


def main():
    for base, svg, w, h in FIGURES:
        svg_path = os.path.join(ROOT, f"{base}.svg")
        png_path = os.path.join(ROOT, f"{base}.png")
        with open(svg_path, "w", encoding="utf-8") as f:
            f.write(svg)
        ok = render_png(svg_path, png_path, w, h)
        size_kb = os.path.getsize(png_path) / 1024 if ok else 0
        print(f"{base}: SVG written, PNG={'OK' if ok else 'SKIPPED'} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
