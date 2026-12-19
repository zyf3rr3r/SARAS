# Development phase status

Phase 3.2A preserves the Phase 3.2 implementation and restores its standing development references. The December 10, 2026 authorization accepts Phase 3.2 as substantially implemented and partially verified. See the [Phase 3.2 report](../reports/SARAS_PHASE_3_2_VERIFICATION.md) and [verification matrix](VERIFICATION_MATRIX.md).

## Checkpoints

| Phase | Local commit | Scope and evidence |
| --- | --- | --- |
| 1 | `d5eb68c` | Upload-to-grading dispatch, rubric permissions, submission deadlines and 20 MiB limit. |
| 2 | `0b1ef3f` | Scope controls, Qwen3 8B configuration, oversight audit scope and diagram synchronization. |
| 3.0 | `fb91a49` | Docker build exclusions and removal of unsafe host execution fallbacks. |
| 3.1 | `2575310` | Authentication and confidentiality, granular permissions, assessment governance and frontend workflow alignment. |
| 3.2 | `3452f1152a334a356a7f95cc88f404c3bb6464cc` | Session enforcement, bounded uploads, four-competency scope, immutable approved rubric versions, stale revision rejection and release protections. Partial verification. |
| 3.2A | `f17c7f1` | Original requirements and security identifiers restored. Open verification obligations retained. |
| 3.3 (in progress) | Uncommitted after `d66a0d3` | `OllamaService` prompt-injection safeguards, strict JSON Schema validation, gated live identity checks, append-only `ai_evaluation_attempts` provenance, `Judge0Service` limits/allowlist, and exploratory live `qwen3:8b` (`Q4_K_M`) CPU verification. Docker-dependent MySQL 8, Redis, and Judge0 runs remain open. |

## Current authorization

Phase 3.3 covers isolated development integration for Judge0, MySQL 8, Redis, deterministic evidence, local Qwen3 8B and Docker. Synthetic data, fail-closed execution defaults, scoped authorization and explicit academic confirmation and release continue to apply. Operator activation, primary database mutations, external push and deployment require separate authority. Phases 3.4 through 3.6 remain unauthorized. See [institutional decisions](../requirements/INSTITUTIONAL_DECISIONS.md).

## Persistent references

- [Requirements traceability](../requirements/TRACEABILITY_MATRIX.md) records each original requirement and its implementation and verification evidence.
- [Manuscript baseline](../requirements/MANUSCRIPT_BASELINE.md) identifies the available provisional references and unresolved manuscript comparisons.
- [Security findings](../security/SECURITY_FINDINGS.md) preserves the original priorities and tracks remediation against observed evidence.
- [Verification matrix](VERIFICATION_MATRIX.md) records the Phase 3.2 runs and carries forward checks that remain open.

When recording a later result, retain the checkpoint, command or test name, fixtures, service versions, result counts, and any skipped or unavailable checks. A checkpoint records the development state at review time. Formal acceptance and authorization follow their own evidence.
