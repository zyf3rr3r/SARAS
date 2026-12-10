# SARAS institutional decisions

The Phase 3.2A closeout and Phase 3.3 authorization carries forward J-1 through J-8. The decisions apply to development, synthetic verification, and any later request to activate institutional use. [Requirements traceability](TRACEABILITY_MATRIX.md) and [provisional manuscript baseline](MANUSCRIPT_BASELINE.md).

| ID | Binding decision | Development consequence |
|---|---|---|
| J-1 | Retain Student Examinee, Proctor Evaluator, EDP System Administrator, and Dean/Program Chair as the four canonical roles. EDP administrators are prohibited from independently scoring, validating, and releasing academic results. | Keep `SARAS_ENABLE_EXPANDED_OVERSIGHT_AUTHORITY=false`. Conditional privileges require institutional activation and individual scoped authorization. Existing accounts receive no expansion. |
| J-2 | Judge0 is the intended authoritative programming execution engine. Supported assessments use a single Python, Java, or C source file. | Compiler and runtime evidence must come from the verified isolated evaluator. Missing execution evidence remains unresolved. |
| J-3 | Use a separate isolated MySQL 8 assessment environment for submitted SQL. | The operational database stores application records. SQL assessment execution uses its own service, schema, data, and credentials. The disposable MySQL 8 migration verification environment serves a separate purpose. |
| J-4 | Passing thresholds, composite weighting, ranking eligibility, late submissions, resubmission entitlements, and retake policies require institutional confirmation. | Preserve raw points and approved rubric maxima. Keep unapproved academic policies unconfigured. |
| J-5 | Preserve historical Web Development and attendance data. Exclude both from new ordinary assessment workflows and exclude automated attendance functionality. | Preserve authorized access to historical records. Assessment sessions verify access and integrity for assigned examinations. |
| J-6 | Use Qwen3 8B, quantized as Q4_K_M, through local Ollama. | Exploratory CPU smoke tests may use synthetic inputs. Verify the running model identifier, digest, and quantization. Formal performance measurements require the documented target hardware. |
| J-7 | Development and testing use synthetic fixtures until formal institutional and ethics clearance. | Research participant recruitment, actual student data collection, and research analysis of institutional records require separate authorization. |
| J-8 | Preserve historical records, previous Git checkpoints, and the primary database. | Create reviewed local checkpoints. External push, deployment, destructive database operations, and unauthorized history rewriting are prohibited. |

## Decisions still pending

Institutional personnel must approve any expanded oversight permissions and define the scope of authorized users, departments, programs, and examinations. They must also confirm the academic policies in J-4 and how student identity will be independently established through an approved enrollment or activation process. Synthetic verification of an authorized path provides technical evidence for that decision.

The researcher must authorize any work beyond Phase 3.3. Formal Objective 4 and Objective 5 work depends on the approved research design, institutional and ethics clearance, qualified reference evaluators, and documented target hardware. The active authorization covers development and synthetic verification only.
