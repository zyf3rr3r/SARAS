# SARAS (Skill-Based Automated Revalida Assessment System)

SARAS is a web platform built for Saint Michael College of Caraga (SMCC) to standardize and assist the evaluation of practical IT competencies during graduating students' Revalida examinations. Automated checks produce provisional scores and evidence, while faculty retain final academic confirmation and official result release.

## Architecture

- Frontend: React 18, Vite, TypeScript, Tailwind CSS, and shadcn/ui (`client/`)
- Backend: Laravel 11 (PHP 8.3/8.4), MySQL 8 (in-memory SQLite for isolated tests), and Redis (`server-backend/`)
- Authentication and Authorization: JWT sessions with server-verified token checks and role-scoped access control (Student, Proctor/Faculty, Program Chair, Dean, EDP, Admin)
- Deterministic Evaluation: Python file parsers (`python-docx`, `openpyxl`) for DOCX and XLSX submissions, isolated SQL checks, and Judge0 sandbox execution for Python, Java, and C
- AI Engine: Local Ollama inference targeting Qwen3 8B (`Q4_K_M`), kept fail-closed by default unless explicitly enabled for isolated synthetic testing

## Core Capabilities

- Role-based portals for students, proctors/faculty, academic oversight (Program Chair and Dean), EDP, and administrators
- Four-competency assessment scope: Word Processing, Spreadsheets, Programming, and Databases
- Bounded file uploads (20 MiB limit) with active assessment session verification and archive/XML safety checks
- Rubric governance: exams start as drafts, require approved rubrics before activation, pin immutable approved rubric versions to submissions, and reject stale score revisions
- Provisional AI-assisted rubric scoring paired with deterministic parser evidence, keeping academic confirmation and official score release as separate actions
- Student progress tracking with strict pre-release redaction of unreleased scores, AI outputs, and checker data
- Scoped oversight analytics, audit logging, and printable PDF result generation

## Development Status

SARAS is in active development under **Phase 3.3 (Isolated Development Integration)**.

| Phase | Status | Summary |
| --- | --- | --- |
| Phase 1 | Completed | Upload-to-grading dispatch, rubric RBAC, submission deadlines, and 20 MiB upload limit |
| Phase 2 | Completed | Scope controls, Qwen3 8B configuration, oversight audit scoping, and synchronized architecture diagrams |
| Phase 3.0 - 3.1 | Completed | Docker build exclusions, removal of unsafe host execution fallbacks, authentication and confidentiality hardening, and granular permissions |
| Phase 3.2 & 3.2A | Accepted (partial verification) | Active session enforcement, bounded uploads, four-competency scope, immutable approved rubric versions, stale revision rejection, release protections, and restored traceability/security registers |
| Phase 3.3 | In progress | Isolated integration and verification for Docker services, MySQL 8, Redis workers, Judge0, deterministic parsers, and local Qwen3 8B |

For detailed verification runs, open obligations, and security tracking, see:
- [Development phase status](docs/development/PHASE_STATUS.md)
- [Verification matrix](docs/development/VERIFICATION_MATRIX.md)
- [Requirements traceability](docs/requirements/TRACEABILITY_MATRIX.md)
- [Security findings register](docs/security/SECURITY_FINDINGS.md)

## Local Setup (Docker)

1. Clone the repository:
   ```bash
   git clone https://github.com/zyf3rr3r/SARAS-PROTOYPE.git
   cd SARAS-PROTOYPE
   ```

2. Create local environment files from the examples:
   ```bash
   cp server-backend/.env.example server-backend/.env
   cp client/.env.example client/.env
   ```

3. Start the container stack:
   ```bash
   docker-compose up -d
   ```

4. Generate keys and run database migrations inside the backend container:
   ```bash
   docker-compose exec backend php artisan key:generate
   docker-compose exec backend php artisan jwt:secret
   docker-compose exec backend php artisan migrate
   ```

5. Access the application:
   - Frontend: `http://localhost` (or port `3000` in Vite dev mode)
   - API: `http://localhost/api`

Note: `SarasSeeder` is restricted to `APP_ENV=testing` on an empty isolated database and only creates synthetic fixtures. Do not use development or test fixtures in production environments.

## Running Tests

- Backend (Laravel / PHPUnit): run PHPUnit from `server-backend/` against an isolated SQLite or disposable MySQL/MariaDB test schema.
- Frontend (Vitest): run `npm test` (or `npx vitest run`) from the repository root.
- Python parsers: run `python -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## Researchers (Group 8, BSIT)

Frenzel RG T. Ferrer, Thomas Robert Torrejos, Bhryll Kent R. Brodith, Alken Jones Bacsarpa, Cherry Mae G. Tindugan
