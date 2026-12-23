# SARAS design brief

This brief records the original design requirements. See [DESIGN.md](../../DESIGN.md) for the current visual standards and the [project overview](../../README.md) for the scope of institutional preparation.

## System
The Skill-Based Automated Revalida Assessment System (SARAS) helps faculty at Saint Michael College of Caraga review practical IT work. Students submit Word documents, spreadsheets, source code and SQL scripts. Faculty review the evidence for each rubric item before they confirm and release grades.

## Brand & Palette (from SMCC logo)
| Token | Hex | Usage |
|---|---|---|
| primary (Royal Blue) | #2A4AA8 | headers, primary buttons, active nav, links, focus |
| primary-dark | #1E3576 | sidebar bg, footer, button hover |
| secondary (SMCC Yellow) | #F5D000 | highlights, CTA accents, progress, "Revalida" badges |
| olive gold | #A8A00A | secondary badges, dividers (sparing) |
| mint | #BFF5D9 | success tints, Passed/Graded chip bg |
| success (Forest Green) | #0A6B0A | success text/icons, passing scores |
| danger (Flame Red) | #D92D20 | errors, failed checks, destructive |
| warning (Amber) | #B45309 | pending review, provisional |
| neutrals | #FFFFFF surface, #F6F7FB bg, #E4E7EE borders, #667085 sec-text, #1D2433 text |

Accessibility: #F5D000 NEVER as text on white — fills/accents only, dark #1D2433 text on top. WCAG AA.

## Design System
- Fonts: Inter (30/24/20 semibold headings; 16 body; 14 secondary; 12 captions); JetBrains Mono for code/IDs/SQL.
- Layout: desktop 1440, 12-col grid, 24px gutters. Left sidebar 260px #1E3576 with white/yellow active states; topbar w/ search, bell, avatar.
- Components: 8px-radius cards + soft shadows, pill chips, solid blue primary buttons / outline secondary, sticky-header zebra tables, steppers, progress rings, toasts, modals, empty states, skeletons.
- Chips: Queued=gray, Processing=blue, Provisional=amber, Faculty Review=amber outline, Graded/Passed=green on mint, Failed=red, Flagged=red outline.
- Logo: SMCC seal + "SARAS" wordmark + tagline in sidebar header.

## Roles & Screens
Roles: Student, Faculty, Admin (role picked at login; auto-detect simulated).

Screens: A1 Login (split, dark-left with seal + 4 skill icons); B1 Student Dashboard (active exam card, countdown, 4-segment tracker, recent submissions, radar chart); B2 Submission Portal (4 tabs, dropzone, task brief w/ rubric, integrity modal); B3 Tracking (7-step pipeline: Submitted → Parsed → Deterministic → AI Assessment → Provisional → Faculty Review → Final); B4 Results (score ring 87/100, rubric breakdown table, evidence accordion, AI feedback panel, competency bars); C1 Faculty Overview (KPIs, review queue, Judge0/Ollama health); C2 Review & Confirmation (3-col: preview | evidence + overrides | sticky summary w/ Confirm + Flag); C3 Rubric Config (builder, eval-type toggle, weight=100% validation, model dropdowns Llama3.1/Qwen3/Qwen2.5-Coder); C4 Analytics (histogram, agreement scatter, time comparison, heatmap, pass-rate trend, exports); D1 Exam Management (exam cards, create wizard); D2 Audit Log (searchable, filter chips, score before→after).

## Flows
Login → role dashboards. Student: Dashboard → Submission → confirm modal → Tracking → Results. Faculty: Overview → queue Review → Review screen → confirm → back. Sidebar navigation per role. Smart transitions on stepper/score ring.

## Tone & Data
Clean, trustworthy, academic, modern; institutional not consumer. Realistic Filipino student names, BSIT course codes, real file names (e.g., FERRER_Revalida_DBTask.sql), plausible scores. No lorem ipsum.
