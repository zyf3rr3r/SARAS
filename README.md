# SARAS (Skill-Based Automated Revalida Assessment System)

SARAS is a web platform built for Saint Michael College of Caraga (SMCC) to standardize and assist the evaluation of practical IT competencies during graduating students' Revalida examinations. Automated checks produce provisional scores and evidence, while faculty retain final academic confirmation and official result release.

## Architecture

| Component | Implementation |
| --- | --- |
| Frontend (`client/`) | React 19, Vite, TypeScript, Tailwind CSS and shadcn/ui |
| Backend (`server-backend/`) | Laravel 11 on PHP 8.3/8.4, MySQL 8 and Redis. Local regression tests use in-memory SQLite. |
| Access control | Laravel verifies JWT sessions and limits actions by role and assignment. |
| Deterministic evaluation | Python parses DOCX with `python-docx` and XLSX with ZIP and XML. SQL runs in a separate MySQL service. Judge0 handles Python, Java and C. |
| AI evaluation | Local Ollama uses Qwen3 8B (`Q4_K_M`). Live inference and sandbox execution default to off. |

## Core Capabilities

- Role-based portals for students, proctors/faculty, academic oversight (Program Chair and Dean), EDP, and administrators
- Four-competency assessment scope: Word Processing, Spreadsheets, Programming, and Databases
- Bounded file uploads (20 MiB limit) with active assessment session verification and archive/XML safety checks
- Rubric governance: exams start as drafts, require approved rubrics before activation, pin immutable approved rubric versions to submissions, and reject stale score revisions
- Provisional AI-assisted rubric scoring paired with deterministic parser evidence, keeping academic confirmation and official score release as separate actions
- Student progress tracking with strict pre-release redaction of unreleased scores, AI outputs, and checker data
- Scoped oversight analytics, audit logging, and printable PDF result generation

## Development Status

**Phase 3.3 closed on December 19, 2026** at commit `50bd31a`. The team verified all four competencies with synthetic submissions through faculty confirmation and PDF release. [Institutional approval and research requirements](docs/requirements/INSTITUTIONAL_DECISIONS.md) still apply before operational use.

| Phase | Status | Summary |
| --- | --- | --- |
| Phase 1 | Completed | Upload-to-grading dispatch, rubric RBAC, submission deadlines, and 20 MiB upload limit |
| Phase 2 | Completed | Scope controls, Qwen3 8B configuration, oversight audit scoping, and synchronized architecture diagrams |
| Phase 3.0 - 3.1 | Completed | Docker build exclusions, removal of unsafe host execution fallbacks, authentication and confidentiality hardening, and granular permissions |
| Phase 3.2 & 3.2A | Accepted (partial verification) | Active session enforcement, bounded uploads, four-competency scope, immutable approved rubric versions, stale revision rejection, release protections, and restored traceability/security registers |
| Phase 3.3 | Completed for isolated development | Verified MySQL 8, Redis workers, Judge0, document parsers, local Qwen3 8B on CPU, and browser workflows |

The [phase history](docs/development/PHASE_STATUS.md) lists checkpoints. The [requirements matrix](docs/requirements/TRACEABILITY_MATRIX.md) and [security register](docs/security/SECURITY_FINDINGS.md) track remaining work.

## Try SARAS with sample accounts

Start Docker Desktop and run `npm run demo` from the repository root. Open [SARAS Demo](http://127.0.0.1:43100) when the launcher prints the address. The [demo guide](docs/guides/ISOLATED_DEMO.md) lists the accounts, local prerequisites, upload files and grading checks.

The demo uses two disposable MySQL containers and skips the project's `.env` files. Run `npm run demo:stop` to discard this session.

See the [Priorities 4–8 verification report](docs/reports/PRIORITY_4_TO_8.md) for the ten-student run, score visibility checks and remaining launch blockers. The [acceptance walkthrough](docs/guides/PILOT_ACCEPTANCE.md) covers a student and a faculty reviewer using sample work.

## Run SARAS locally

Clone [SARAS](https://github.com/zyf3rr3r/SARAS-PROTOYPE) or open your existing checkout. For a frontend preview, use Node.js 22.12+ and pnpm 10.4.1. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec vite --host 127.0.0.1
```

Open the URL Vite prints, normally [http://127.0.0.1:3000](http://127.0.0.1:3000). Sign-in requires the Laravel API. If you already have a configured development database, [start Laravel and Vite locally](docs/guides/RUNNING_ONLY_PROTOTYPE.md). By default, Vite forwards `/api` to port `8000`.

The [Docker setup](docs/guides/RUN_SARAS.md#docker-setup) requires seven private settings before Compose can render. Use `npm run check:readiness` to check the build and configuration with temporary values and no running stack. Use the [isolated rehearsals](docs/guides/ISOLATED_DEMO.md#rehearse-without-changing-the-open-practice-session) for synthetic grading, access checks and recovery. See the [verification report](docs/reports/PRIORITY_12_TO_16.md) for deployment limits.

## Run local checks

With frontend dependencies installed and Python 3 available, run these from the repository root.

```sh
npm run check
npm test
npm run build
python -B -m unittest discover -s server-backend/scripts/parsers -p "test_*.py" -v
```

Follow the [Laravel and browser test guide](docs/guides/RUN_SARAS.md#isolated-tests) for in-memory SQLite, DOCX coverage and the Windows Edge workflows. The [verification matrix](docs/development/VERIFICATION_MATRIX.md) separates local checks from the live service tests.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## Researchers (Group 8, BSIT)

Frenzel RG T. Ferrer, Thomas Robert Torrejos, Bhryll Kent R. Brodith, Alken Jones Bacsarpa, Cherry Mae G. Tindugan
