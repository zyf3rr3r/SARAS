# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

1. **Graduating BSIT Students (Examinees):** Take the practical Revalida examination, submit output files across five competency domains (Word, Spreadsheet, Programming, Database, Web Development), track grading progress, and review released evaluation results.
2. **Faculty Evaluators / Panelists (Academic Instructors):** Oversee student submissions, review deterministic check telemetry (Judge0 test results, formula/SQL syntax parsing), inspect local Ollama LLM provisional scores and rationale, override or confirm final grades, and track class analytics.
3. **Department Administrators (Dean / CCIS Program Chair):** Manage exam sessions and deadlines, configure room and lab seat assignments, conduct forensic audit reviews of scoring events, and manage user directories.

## Product Purpose

SARAS (Skill-Based Automated Revalida Assessment System) is an institutional assessment platform engineered specifically for Saint Michael College of Caraga (SMCC) — College of Computing and Information Sciences (CCIS). It replaces error-prone, subjective, and manual grading of graduation practical IT exams with deterministic technical assertions, offline LLM rubric grading (via Ollama), sandboxed code execution (via Judge0), and mandatory faculty verification.

## Positioning

SARAS supports five competency domains with domain-specific checks:
- **Word Processing:** Heading style hierarchy, font consistency, structural section validation.
- **Spreadsheets:** Multi-sheet data model inspection, advanced formula presence (`XLOOKUP`, `IF`, `SUMIF`), and dynamic range verification.
- **Programming:** Sandboxed compilation and automated test case execution via Judge0 with deterministic I/O assertions.
- **Database:** DDL schema verification (3NF, primary/foreign key integrity) and DML/analytical query evaluation in isolated database instances.
- **Web Development:** Source inspection of HTML, CSS, JavaScript, PHP syntax, and SQL files, plus optional isolated PHP request and SQLite checks configured in the approved rubric. Backend and database scores remain unresolved without those tests or proctor adjudication.
- **Exam setup:** New examinations remain drafts until an administrator approves rubric criteria for each enabled competency. Web Development and Spreadsheet criteria are prefilled for review.

## Operating Context

- Used in institutional computer laboratories (CL-1, CL-2, etc.) during supervised, time-locked exam sessions.
- High-stakes graduation exit requirement for BS Information Technology seniors.
- Academic, formal, rigorous, and trustworthy operating environment.

## Capabilities and Constraints

- Deterministic checks run immediately upon submission.
- AI evaluation performed via local LLM server (Ollama with models: `llama3.1`, `qwen3`, `qwen2.5-coder`).
- Faculty confirmation workflow: AI grades are provisional until confirmed or overridden by a certified faculty member.
- Room and seat management for lab physical proctoring.
- Forensic audit trail logging every score change, file download, and status transition.

## Brand Commitments

- **Institution:** Saint Michael College of Caraga (SMCC), Nasipit, Agusan del Norte.
- **College:** College of Computing and Information Sciences (CCIS).
- **Motto:** *For GOD, For MAN & COUNTRY* · Est. 1948.
- **Primary Colors:** Royal Blue (`#2A4AA8`), Primary Dark Navy (`#1E3576`).
- **Secondary Accent:** SMCC Yellow / Gold (`#F5D000`). Strict accessibility rule: Never used as text on white or light surfaces; paired with `#1D2433` dark text when used as a fill or badge.
- **Success / Status Tokens:** Forest Green (`#0A6B0A`), Mint (`#BFF5D9`), Flame Red (`#D92D20`), Amber (`#B45309`).

## Evidence on Hand

- Official SMCC Seal graphic asset (`client/public/images/smcc-logo.png` / `client/src/lib/constants.ts`).
- Realistic Filipino student records (e.g., Frenzel RG T. Ferrer, Maria Angelica P. Sabornido) and BSIT section naming conventions (`BSIT 4-A`, `BSIT 4-B`).
- Live backend API service definitions in `client/src/api/services.ts`.

## Product Principles

1. **Institutional Dignity Over Consumer Flash:** The UI must feel like an authoritative college academic system, not a generic SaaS startup or AI toy.
2. **Total Evaluative Transparency:** Every score presented to students and faculty must link directly to verifiable evidence (deterministic check logs, test case I/O, rubric criteria breakdown).
3. **Faculty As Final Authority:** AI never decides a student's grade autonomously; it suggests, assists, and provides provisional rationale.
4. **Resilient Offline-Capable Foundations:** Tailored for institutional intranet deployment with local Ollama and Judge0 nodes.

## Accessibility & Inclusion

- WCAG AA contrast compliance across all screens (minimum 4.5:1 for body copy, 3:1 for large display elements).
- No reliance on color alone for critical status indicators (status chips pair distinctive semantic tints with textual labels).
- Full keyboard focusability with visible high-contrast focus rings.
