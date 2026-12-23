# SARAS

**Skill-Based Automated Revalida Assessment System**

SARAS helps faculty at Saint Michael College of Caraga review practical IT exams. Students submit documents, spreadsheets, programs and SQL scripts. Faculty see the evidence for each rubric item, confirm or adjust the suggested scores, and choose when to release results.

[Run locally](#run-locally) · [Architecture](#architecture) · [Contribute](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md)

**Preparing for institutional use.** The [v1.0.0-rc.1 release candidate](docs/releases/v1.0.0-rc.1.md) is for local evaluation with synthetic work. Independent faculty validation and [institutional approval](docs/requirements/INSTITUTIONAL_DECISIONS.md) remain pending.

## A practical exam in SARAS

In this practice session, a student has submitted a Word document. The dashboard shows the file in the grading queue and the three tasks still due. All names, IDs and assignments in these screenshots come from the local practice environment.

![Student dashboard with Word Processing queued and three competencies pending](docs/screenshots/student-dashboard.png)

| [Track a submission](docs/screenshots/student-tracking.png) | [Review the assigned roster](docs/screenshots/proctor-roster.png) |
| --- | --- |
| [![A student can track the uploaded Word file before grades are available](docs/screenshots/student-tracking.png)](docs/screenshots/student-tracking.png) | [![A proctor sees five assigned practice students, their seats and the result controls](docs/screenshots/proctor-roster.png)](docs/screenshots/proctor-roster.png) |

### What the checker looks for

The sample exam uses four rubrics. A correct spreadsheet total, for instance, can come from a valid formula or a number typed by hand. When the rubric requires a formula, SARAS checks which cells it uses.

| Practical task | Accepted file | Example evidence |
| --- | --- | --- |
| Word processing | `.docx` | Heading styles, footer page field and word count |
| Spreadsheets | `.xlsx` | Referenced cells, line totals and equivalent formulas |
| Databases | `.sql` | Table definition, inserted rows and query results in a separate database |
| Programming | `.py`, `.java`, `.c` | Function signature and results for individual test inputs |

In a [grading retest](docs/reports/PRIORITY_9_1_RETEST.md), SARAS matched all **360 reference marks across 80 synthetic submissions**. These results cover two known sets of files. The [roadmap](ROADMAP.md) describes how the team plans to compare the results with independent faculty scoring.

## Run locally

### Preview the sign-in page

Use Node.js 22.12 or later and pnpm 10.4.1. Run these commands in a new checkout.

```sh
git clone https://github.com/zyf3rr3r/SARAS.git
cd SARAS
pnpm install --frozen-lockfile
pnpm exec vite --host 127.0.0.1
```

Open the address Vite prints, usually `http://127.0.0.1:3000`. Sign-in requires Laravel. If you already have a development database and keys, [start Laravel and Vite together](docs/guides/START_SARAS.md).

### Try a complete exam with sample accounts

First install the [practice environment prerequisites](docs/guides/ISOLATED_DEMO.md#local-requirements-and-isolation). These include PHP 8.4 and Composer dependencies, Python with `python-docx`, two Docker images and the pinned local Ollama model. The launcher uses temporary databases and generates its own credentials.

```sh
npm run demo
```

1. Wait for the launcher to print `http://127.0.0.1:43100`. Open it in a private browser window.
2. Follow the [sample account guide](docs/guides/ISOLATED_DEMO.md#choose-an-account) to submit work and review it as the assigned proctor.
3. Confirm the marks, release the results and sign back in as the student to download the PDF. The [acceptance walkthrough](docs/guides/PILOT_ACCEPTANCE.md) lists expected outcomes.
4. Run `npm run demo:stop` in a second terminal to discard the session and its temporary databases.

To test the grading rules without Ollama, run [the synthetic grading rehearsal](docs/guides/ISOLATED_DEMO.md#check-grading-accuracy) with `npm run demo:accuracy`. It uses the same local Docker images.

## Architecture

The React client sends submissions to the Laravel API. Laravel checks the active exam session, enforces the 20 MiB upload limit and records the approved rubric version with the file. A grading worker evaluates the submission and stores provisional evidence for faculty review.

```mermaid
flowchart TD
    UI["React client"] <--> API["Laravel API"]
    API --> Files["Private uploads"]
    API <--> DB[("App database")]
    API --> Queue["Grading queue"]
    Queue --> Worker["Laravel worker"]
    Worker -->|Scores| DB
    Worker --> Docs["File parsers"]
    Worker --> SQL["Isolated MySQL"]
    Worker --> Code["Program runner"]
    Worker -.-> AI["Local Ollama"]
```

The [Compose configuration](docker-compose.yml) uses MySQL for application records and Redis for the queue. It supports Judge0 for programming. The [local practice environment](docs/guides/ISOLATED_DEMO.md) uses a database queue and network-disabled runner containers. Its practice rubric assigns all points to deterministic checks. Local Ollama supplies feedback in the interactive demo. The grading rehearsal runs without it.

### When students can see results

```mermaid
sequenceDiagram
    participant S as Student
    participant A as SARAS
    participant F as Assigned reviewer
    S->>A: Submit a file
    A-->>S: Show receipt and processing status
    A-->>F: Show evidence and provisional marks
    F->>A: Confirm marks or explain adjustments
    A-->>F: Save the reviewed scores
    F->>A: Release completed results
    A-->>S: Show grades and provide the PDF
```

Confirmation and release are separate actions. Before release, students can track their work while marks and reviewer evidence remain private. See [score confirmation tests](docs/reports/BASELINE_SCORE_CONFIRMATION.md) and the [requirements matrix](docs/requirements/TRACEABILITY_MATRIX.md).

## Verify a checkout

```sh
npm run check
npm test
npm run build
python -B -m unittest discover -s server-backend/scripts/parsers -p "test_*.py" -v
```

The [test guide](docs/guides/RUN_SARAS.md#isolated-tests) covers PHP, Docker and browser checks. With Docker Compose available, `npm run check:readiness` checks configuration and the production build using temporary settings. See [development milestones](docs/development/PHASE_STATUS.md) and the [verification matrix](docs/development/VERIFICATION_MATRIX.md) for the scope of each check.

## Contributing and reporting issues

Read [CONTRIBUTING.md](CONTRIBUTING.md) to add a grading case, reproduce a bug or improve a guide. Use [private vulnerability reporting](SECURITY.md) for security concerns. Keep student records and assessment keys out of public issues.

## Researchers and license

Frenzel RG T. Ferrer, Thomas Robert Torrejos, Bhryll Kent R. Brodith, Alken Jones Bacsarpa and Cherry Mae G. Tindugan · Group 8, BSIT · Saint Michael College of Caraga

SARAS is available under the [MIT License](LICENSE).
