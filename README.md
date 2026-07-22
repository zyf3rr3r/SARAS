# SARAS Prototype

**SARAS — Skill-Based Automated Revalida Assessment System for Practical IT Competency Evaluation**

An interactive, high-fidelity UI/UX prototype for Saint Michael College of Caraga (SMCC), College of Computing and Information Sciences (CCIS). SARAS automatically evaluates BSIT students' practical revalida examination outputs — Word documents (DOCX), spreadsheets (XLSX), programming code (Code/ZIP), and database files (SQL/DB) — using deterministic checks plus AI-assisted rubric grading, with faculty reviewing and confirming final scores.

> This repository contains the **clickable frontend prototype** (React + TypeScript + Tailwind CSS) with realistic mock data. The production system is planned on Laravel 11 (backend), Judge0 (code sandbox), and locally hosted Ollama models (Llama 3.1 / Qwen3 / Qwen2.5-Coder).

## Researchers (Group 8, BSIT)

Frenzel RG T. Ferrer · Thomas Robert Torrejos · Bhryll Kent R. Brodith · Alken Jones Bacsarpa · Cherry Mae G. Tindugan

## Screens Implemented

| Module | Screen | Route |
|---|---|---|
| Auth | Login (role simulator: Student / Faculty / Admin) | `/` |
| Student | Dashboard — active exam, countdown, 4-segment tracker, competency radar | `/student` |
| Student | Submission Portal — DOCX / XLSX / Code/ZIP / SQL/DB tabs, dropzone, rubric brief, integrity modal | `/student/submit` |
| Student | Submission Tracking — 7-step grading pipeline stepper | `/student/tracking` |
| Student | Results & Feedback — score ring, rubric breakdown, evidence, AI feedback | `/student/results` |
| Faculty | Overview — KPIs, live review queue, Judge0/Ollama pipeline health | `/faculty` |
| Faculty | Review & Confirmation — blind preview, evidence, AI overrides, confirm/flag | `/faculty/review` |
| Faculty | Rubric Configuration — builder, weight validation, model assignment | `/faculty/rubrics` |
| Faculty | Analytics — histograms, AI-vs-faculty agreement, grading time, heatmap, pass-rate trend | `/faculty/analytics` |
| Admin | Exam Management — exam cards, create wizard | `/admin` |
| Admin | Audit Log — searchable event trail with filter chips | `/admin/audit` |

## Design System

The palette is derived from the SMCC school logo:

| Token | Hex | Usage |
|---|---|---|
| Primary (Royal Blue) | `#2A4AA8` | Buttons, links, active nav, charts |
| Primary Dark | `#1E3576` | Sidebar, hover states |
| Secondary (SMCC Yellow) | `#F5D000` | Highlights, CTA accents, Revalida badges |
| Mint Green | `#BFF5D9` | Success surfaces, Passed/Graded chips |
| Forest Green | `#0A6B0A` | Passing scores, success text |
| Flame Red | `#D92D20` | Errors, failed checks |
| Warning Amber | `#B45309` | Provisional / pending review |

Typography: **Inter** for UI text, **JetBrains Mono** for code, IDs, and SQL. See `ideas.md` for the complete design contract.

## Getting Started

```bash
pnpm install
pnpm run dev      # start dev server on :3000
pnpm run check    # typecheck
pnpm run build    # production build
```

Key paths: pages live in `client/src/pages/`, shared SARAS components in `client/src/components/saras/`, and all mock data in `client/src/lib/mockData.ts`.

## Prototype Flow

Sign in as **Student** → Dashboard → Continue Examination → upload (simulated) → Confirm → Tracking pipeline → Results. Sign in as **Faculty** → Overview → Review a queue row → adjust AI criterion scores → Confirm Final Score. Sign in as **Admin** → Exam cards / Create wizard → Audit Log.

## Notes

- All data is mock/demo data for design-validation purposes; no real student records are used.
- AI feedback shown in the prototype is illustrative of the planned Ollama-generated rubric feedback and is always labeled as AI-assisted, subject to faculty confirmation.

