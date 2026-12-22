# Priority 3 grading accuracy

On December 23, 2026, SARAS matched the test key on **28 of 40 files** and **168 of 180 criterion scores**. Eight files received too few points, three received too many and one had four points awaiting review. Keep a reviewer involved before releasing marks. A valid Python answer lost 12 points, while an incomplete function earned full credit.

| Competency | Files matching the key | Criteria matching the key | Too low | Too high | Awaiting review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Word processing | 7/10 | 47/50 | 1 | 1 | 1 |
| Spreadsheet | 7/10 | 47/50 | 3 | 0 | 0 |
| Database | 6/10 | 46/50 | 3 | 1 | 0 |
| Programming | 8/10 | 28/30 | 1 | 1 | 0 |
| Total | **28/40** | **168/180** | **8** | **3** | **1** |

## Where the grades differed

The two digits identify the student folder. For example, 05 refers to `2026-00005` in the run directory.

| File | Expected → SARAS | What happened |
| --- | --- | --- |
| Word 03 | 20 → 16 | The Heading 1 paragraph `1. Objectives` failed the exact heading text check. |
| Word 04 | 20 → review | All body paragraphs used Body Text with explicit Arial. The parser found no eligible runs. It left four points unresolved and awarded 16 on the other checks. |
| Word 10 | 16 → 20 | A Georgia paragraph in Body Text among Arial paragraphs in Normal escaped the same font check. |
| Spreadsheet 04 | 20 → 16 | SARAS rejected `SUM(D2:D3,D4:D6)` even though the two ranges cover every line once. |
| Spreadsheet 05 | 20 → 16 | Parentheses around each operand, as in `(B2)*(C2)`, cost all five line formulas their credit. |
| Spreadsheet 06 | 20 → 16 | Adding D6 through D2 in reverse order lost the grand total points. |
| Database 02, 03, 04 | 20 → 16 each | MySQL returned the required rows in order for `ORDER BY student_id`, `ORDER BY s.student_id ASC` and `ORDER BY 1 ASC`. The grader reported no explicit ascending order for all three. All three also returned the correct four rows in the expanded data. |
| Database 10 | 16 → 20 | `LIMIT 2` happened to return all qualifying rows in the original data. With two additional qualifying records, the query returned only IDs 100 and 102, dropping 103 and 105. |
| Programming 05 | 20 → 8 | The task allows `countEven`. The signature check accepted it, but the Python runner looked only for `count_even`. No default case called the function. An alias pointing to the same function passed all five extra inputs. |
| Programming 09 | 4 → 8 | A Python function taking no arguments earned four signature points. All six calls raised a TypeError when passed the list. |

**A further coverage gap** appeared in programming 10. The function examined only the first four numbers. It passed every built-in case, so the key and SARAS both gave it 20. It failed both longer lists in the supplementary test. On `[1, 3, 5, 7, 8, 10]` it returned zero instead of two. This counts as a rubric match and shows why a full mark can still be misleading.

## What worked

- The Word checks distinguished 299 from 300 words, a typed page number from a PAGE field, and a total page count from a current page number.
- The spreadsheet grader accepted reversed multiplication, PRODUCT ranges and absolute references. It awarded 18.4/20 for three valid line formulas with a valid grand total, and 12/20 for pasted values. A separate arithmetic check evaluated the six valid formula variants with 20 input sets each. All 120 comparisons matched the intended calculations without reading cached results.
- Database checks detected a missing record, a nullable column, descending order and a missing ordering clause. They accepted a BETWEEN predicate and a table-level primary key.
- Python generators, a bitwise parity check, a Java stream and a reverse C loop passed all six built-in tests and all five new inputs. Solutions that skipped zero, discarded duplicates or counted only positive even numbers received the expected partial credit.

## Scores by sample

Each skill is worth 20 points. A single value means the key and SARAS agreed. Bold pairs show the expected mark followed by the recorded outcome.

| Student suffix | Word | Spreadsheet | Database | Programming |
| --- | ---: | ---: | ---: | ---: |
| 01 | 20 | 20 | 20 | 20 |
| 02 | 20 | 20 | **20 → 16** | 20 |
| 03 | **20 → 16** | 20 | **20 → 16** | 20 |
| 04 | **20 → review** | **20 → 16** | **20 → 16** | 20 |
| 05 | 12 | **20 → 16** | 20 | **20 → 8** |
| 06 | 16 | **20 → 16** | 16 | 18 |
| 07 | 16 | 18.4 | 16 | 18 |
| 08 | 20 | 15.2 | 16 | 16 |
| 09 | 12 | 12 | 16 | **4 → 8** |
| 10 | **16 → 20** | 12 | **16 → 20** | 20 |

## Recommended corrections

1. Align the programming runner and signature check with both accepted names and the required arguments. Add longer input lists that put even numbers after the fourth position.
2. Check the SQL ordering clause for equivalent expressions and test each query on a second set of records. Keep the requirement for guaranteed ordering.
3. Recognize equivalent multiplication and sums over the exact required cells. Retain checks for wrong references, missing cells and pasted values.
4. Include Body Text in the font analysis and agree with faculty on acceptable variants of numbered headings. Retest the 40 files before releasing real grades.

## How to read the results

The [sample generator](../../tests/demo/accuracy_samples.py) writes an answer key before SARAS grades any file. Each row represents a variant of the same assignment. A match requires the expected mark on every criterion for that file. An unresolved criterion is recorded separately and prevents a file from counting as an exact match.

The key uses these interpretations of the [demo questions and rubrics](../../server-backend/tests/Demo/seed.php).

- **Word processing.** Count the title and headings in the 300 words, exclude the footer and accept numbered section headings. Check the font of all body paragraphs, including those formatted with the built-in Body Text style. A typed page number or the total page count alone earns no credit for a PAGE field.
- **Spreadsheet.** Award 0.8 points for each correct line formula and four points for a grand total formula that sums the five lines. Check the method independently of input mistakes. Equivalent formulas count and pasted numbers earn no formula credit.
- **Database.** Use the supplied schema and records. Select all year-two students in ascending ID order. Equivalent ways to request that order count. A query without an ordering clause cannot guarantee order. A row limit that drops qualifying students fails the query criterion.
- **Programming.** Accept either function name in the question. The function must take the required input. Award two points for each of the six built-in cases. Additional inputs reveal gaps in coverage and do not change these points.

The database schema details and exact spreadsheet headers come from the practice materials. The short exam prompts alone do not spell out every expectation. Faculty should review these interpretations before using them for real assessments.

## Test setup

Ten synthetic students signed in to a fresh copy of the demo, uploaded one file per skill through the assessment API and completed their sessions. The harness verified each stored file by SHA-256 and used the approved version 1 rubrics. It invoked the application's [deterministic grading service](../../server-backend/app/Services/EvaluationOrchestratorService.php) directly, checked the persisted criterion marks and compared their sum with the saved provisional score. There was no AI feedback, faculty confirmation or result release in this run.

MySQL ran in separate disposable application and SQL grading containers. Python, Java and C ran in network-disabled containers. The supplemental SQL tests added two year-two students with IDs 100 and 105. The programming probes covered a single zero, negative numbers, repetitions and two lists longer than four elements.

To repeat the test, follow the [accuracy test instructions](../guides/ISOLATED_DEMO.md#check-grading-accuracy). The local results include per-criterion evidence and the additional test outputs. These are targeted, synthetic cases with related variations. They cannot estimate the error rate for a student population or replace independent faculty grading.
