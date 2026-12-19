# Development phase status

Phase 3.2A preserved the Phase 3.2 implementation and restored its standing development references. Phase 3.3 completed isolated development integration and synthetic verification across local Qwen3 8B (`Q4_K_M`), MySQL 8.4.11, Redis 7 (`predis`), database-level audit triggers and restricted grants, isolated SQL execution, hardened Judge0 1.13.1 (Python, Java, C), full 4-competency synthetic evaluation through official PDF release, and Edge 158 browser/two-worker concurrency suites while preserving all fail-closed defaults and institutional boundaries (J-1 through J-8). See the [verification matrix](VERIFICATION_MATRIX.md) and [security findings](../security/SECURITY_FINDINGS.md).

## Checkpoints

| Phase | Local commit | Scope and evidence |
| --- | --- | --- |
| 1 | `d5eb68c` | Upload-to-grading dispatch, rubric permissions, submission deadlines and 20 MiB limit. |
| 2 | `0b1ef3f` | Scope controls, Qwen3 8B configuration, oversight audit scope and diagram synchronization. |
| 3.0 | `fb91a49` | Docker build exclusions and removal of unsafe host execution fallbacks. |
| 3.1 | `2575310` | Authentication and confidentiality, granular permissions, assessment governance and frontend workflow alignment. |
| 3.2 | `3452f1152a334a356a7f95cc88f404c3bb6464cc` | Session enforcement, bounded uploads, four-competency scope, immutable approved rubric versions, stale revision rejection and release protections. Partial verification. |
| 3.2A | `f17c7f1` | Original requirements and security identifiers restored. Open verification obligations retained. |
| 3.3 (milestone 1) | `22c2738` | `OllamaService` prompt-injection safeguards, strict JSON Schema validation, gated live identity checks, append-only `ai_evaluation_attempts` provenance, `Judge0Service` limits/allowlist, cross-exam session validation, and exploratory live `qwen3:8b` (`Q4_K_M`) CPU verification. |
| 3.3 (closeout ready) | Pending reviewed commit after `22c2738` | Hardened `docker-compose.yml` (`docker compose config --quiet` exit 0, zero warnings), `docker/judge0.Dockerfile` (`saras-judge0:1.13.1`), `docker/mysql/apply-audit-protection.sql`, `predis/predis` v3.8.2, `saras:reconcile-orphan-files`, `eval_mysql` and `DatabaseSandboxService` limits, TypeScript provenance types, and `tests/browser/run-phase33.ps1`. Live verified on MySQL 8.4.11 (46/46 + 12/12 audit checks), Redis 7, Judge0 1.13.1 (Python/Java/C), 18/18 Docker sandbox tests, 4-competency synthetic E2E + `%PDF-`, Edge 158 (3/3 + 4/4), SQLite PHPUnit (162/162 + 18 skipped), Vitest (23/23), `tsc`, `npm run build`, Python parsers (3/3), and PHP lint (178/178). |

## Current authorization

Phase 3.3 covers isolated development integration for Judge0, MySQL 8, Redis, deterministic evidence, local Qwen3 8B and Docker. Synthetic data, fail-closed execution defaults, scoped authorization and explicit academic confirmation and release continue to apply. Operator activation, primary database mutations, external push and deployment require separate authority. Phases 3.4 through 3.6 remain unauthorized. See [institutional decisions](../requirements/INSTITUTIONAL_DECISIONS.md).

## Persistent references

- [Requirements traceability](../requirements/TRACEABILITY_MATRIX.md) records each original requirement and its implementation and verification evidence.
- [Manuscript baseline](../requirements/MANUSCRIPT_BASELINE.md) identifies the available provisional references and unresolved manuscript comparisons.
- [Security findings](../security/SECURITY_FINDINGS.md) preserves the original priorities and tracks remediation against observed evidence.
- [Verification matrix](VERIFICATION_MATRIX.md) records the Phase 3.2 and Phase 3.3 runs and carries forward checks that remain open.

When recording a later result, retain the checkpoint, command or test name, fixtures, service versions, result counts, and any skipped or unavailable checks. A checkpoint records the development state at review time. Formal acceptance and authorization follow their own evidence.
