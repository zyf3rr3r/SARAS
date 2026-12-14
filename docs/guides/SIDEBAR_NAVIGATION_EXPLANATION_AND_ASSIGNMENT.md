# SARAS Sidebar Navigation Explanation and Group Assignment

## What the sidebar is for

The sidebar is the main navigation area of SARAS, the Skill-Based Automated Revalida Assessment System. It changes according to the account role because students, proctors, and administrators have different responsibilities. This role-based design also protects sensitive functions. A student cannot edit a rubric or manage accounts, while a proctor cannot change institution-wide room and user records unless the account also has administrator access.

SARAS has three sidebar views:

1. **Student:** Used by examinees to view an assigned Revalida examination, upload outputs, monitor evaluation progress, and read released results.
2. **Proctor or Faculty Evaluator:** Used by authorized evaluators to supervise assigned students, inspect automated evidence, confirm or override provisional scores, configure scoring rules, and review class performance.
3. **Administrator:** Used by the dean, program chair, or authorized staff to manage examination cycles, laboratory assignments, audit records, and user accounts.

The explanations below are divided into five presentation parts. Together, the five parts cover all 13 sidebar entries.

---

## Part 1: Student examination workflow

**Assigned presenter: Thomas Torrejos**  
**Navigation covered: Dashboard, Submit Output, Track Submission, Results & Feedback**

### 1. Dashboard

The Dashboard is the student's starting page. It gives the examinee a summary of the current Revalida cycle and shows what must be completed. Instead of opening several pages to check progress, the student can see the assigned examination, competency areas, submission count, current status, and released-result state in one place.

The competency cards show whether an output has already been submitted for each assigned skill area. The student can use a card to proceed to the submission screen or submit an updated file when resubmission is allowed. The dashboard also shows whether the assessment is still in progress, waiting for evaluation, or already released. If the complete result is officially released, the student can download the Individual Revalida Result PDF.

**Main uses:**

- Confirm the active Revalida cycle and assigned examination.
- Check which competency outputs have or have not been submitted.
- Continue an unfinished assessment from the correct skill area.
- View the general evaluation and release status.
- Download the official individual result once release requirements are met.

**Why it matters:** The Dashboard prevents the student from losing track of required outputs. It works as a summary and decision page, while the other student navigation items handle specific tasks.

### 2. Submit Output

Submit Output is the student's file-submission workspace. The student selects an assigned competency area and uploads the required deliverable. Depending on the task, the accepted output may be a Word document, spreadsheet, source code, database file, or a group of web-development files.

The page validates the selected files before upload. It checks file type and size, warns about duplicate files, and supports multiple direct files for web-development tasks. The student may rename a file before submission and can download a starter template when the examination provides one. Before the final upload, the student must acknowledge the submission conditions.

After upload, SARAS sends the output into the evaluation pipeline. Automated checks inspect the file's format, structure, formulas, code behavior, database content, or other domain-specific requirements. The score remains provisional until a proctor reviews it.

**Main uses:**

- Select the correct examination and competency area.
- Upload one or more required output files.
- Check accepted formats and maximum file size.
- Rename, remove, or restore a selected file before upload.
- Download an instructor-provided starter file.
- Send the work for automated checking and proctor evaluation.

**Why it matters:** This page is the official handoff point between the examinee and the assessment process. Correct files, correct task selection, and a successful upload are necessary before grading can begin.

### 3. Track Submission

Track Submission lets the student follow each uploaded output through the grading process. It displays a seven-stage pipeline: File Received, Deterministic Checks, Checks Complete, AI Assessment, Provisional Score Ready, Proctor Review, and Score Confirmed.

The page can receive live updates and can also poll for updates when a live connection is unavailable. Students may filter their submissions by competency area, open a specific submission, inspect automated check results, and see whether each check passed or failed. A confirmed score can appear here, but the complete official result still depends on final release by an authorized proctor.

**Main uses:**

- Verify that SARAS received the uploaded file.
- See which stage of processing is active.
- Review passed and failed deterministic checks.
- Distinguish a provisional AI score from a proctor-confirmed score.
- Detect a failed or delayed evaluation that may need proctor assistance.

**Why it matters:** Uploading a file does not mean that grading is complete. This screen makes the processing stages visible and gives the student evidence that the system is working on the correct submission.

### 4. Results & Feedback

Results & Feedback contains the student's official evaluation record. It separates unreleased work from officially released results. Before release, it only communicates the assessment state. After release, it can show competency scores, rubric details, proctor feedback, and assessment records for the assigned examination.

The student can select a competency to inspect its evaluation. The page can also provide an official assessment-sheet PDF for an individual output and a complete Individual Revalida Result PDF when all release conditions are satisfied.

**Main uses:**

- View officially released competency scores.
- Read rubric-level findings and formal proctor feedback.
- Compare results across assigned competency areas.
- Download an assessment sheet for a specific submission.
- Download the complete official result for institutional use.

**Why it matters:** This page is the student's final academic record inside SARAS. It makes clear that automated scoring is advisory and that the proctor-approved, released result is the official result.

---

## Part 2: Proctor monitoring and roster control

**Assigned presenter: Bhryll Brodith**  
**Navigation covered: Overview, My Roster**

### 5. Overview

Overview is the proctor's operational dashboard. It summarizes the examination cycle, assigned examination data, active student sessions, and submissions that need attention. It helps a proctor decide what to handle first during a supervised Revalida session.

The page identifies provisional AI evaluations that still require human verification. It also shows active assessment sessions and allows an authorized proctor to reset a student's session after a valid problem such as hardware failure, power interruption, or seat transfer. A reset invalidates the old device session without deleting uploaded files or saved progress. Where permitted, the proctor can also download a released student's result PDF.

**Main uses:**

- Monitor the selected cycle and assigned examination.
- See active examinee sessions and current assessment activity.
- Identify submissions waiting for proctor action.
- Reset a blocked student session without removing submitted work.
- Open evaluation tasks and released student records.

**Why it matters:** During an examination, the proctor needs one screen for urgent decisions. Overview combines supervision, exception handling, and evaluation status without requiring the proctor to inspect every student individually.

### 6. My Roster

My Roster lists the students assigned to the logged-in proctor. It connects each examinee to an examination, room, and supervised cohort. The proctor can filter the list by examination or room to focus on the students under current supervision.

The page supports roster verification, result release, and official PDF download. Result release is a formal action. SARAS checks that the student, Revalida cycle, and examination form one clear assessment scope before making the result visible. A PDF can be downloaded only when the record is released and accessible to the proctor.

**Main uses:**

- Confirm which students belong to the proctor's assigned cohort.
- Check room, seat, and examination associations.
- Filter the roster for a particular examination or laboratory.
- Release a complete student result after evaluation requirements are met.
- Download an Individual Revalida Result PDF for an authorized student.

**Why it matters:** My Roster defines the proctor's area of responsibility. It prevents a proctor from reviewing or releasing records outside the assigned cohort and provides a controlled final-release process.

---

## Part 3: Scoring logic and official evaluation

**Assigned presenter: Frenzel Ferrer**  
**Navigation covered: Review Queue, Rubric Configuration**  
**Reason for assignment:** These are the hardest sidebar items to explain because they connect automated checking, AI-assisted assessment, human academic judgment, scoring rules, and official result release.

### 7. Review Queue

Review Queue is the proctor's detailed evaluation workstation. It groups submissions by candidate and shows how many competency domains are pending or already evaluated. The proctor can search for an examinee, filter by competency area or evaluation status, expand a candidate, and open a specific domain submission.

Inside a submission, the proctor can inspect three types of evidence. First, the submitted artifacts show what the student uploaded. Second, deterministic checks show measurable evidence such as file structure, formulas, database rules, compilation status, or programming test-case results. Third, the local AI assessment provides a provisional score, confidence information, observations, and suggested feedback based on the rubric.

The proctor remains the final academic authority. The proctor may confirm the AI-proposed score or enter an override score with formal feedback. Confirmation records the grade, but it does not automatically publish the complete result. Result release is a separate action so the proctor can verify that all required competency scores are complete before the student sees the official record. The page can also export the submission assessment sheet and the student's complete result PDF when allowed.

**Main uses:**

- Find candidates and submissions that still need evaluation.
- Inspect original uploaded files.
- Review deterministic evidence and automated test results.
- Compare the AI provisional score with verifiable evidence.
- Confirm the proposed score or record a justified override.
- Write formal feedback for the student.
- Release completed results as a separate controlled action.
- Export official assessment and result documents.

**Important distinction to explain:** SARAS does not allow the AI to issue the final grade by itself. The AI score is provisional. The proctor reviews the evidence, decides the official score, and separately releases the completed result.

**Suggested presentation example:** A programming submission may pass most Judge0 test cases and receive an AI provisional score of 82. The proctor opens the source files and test evidence. If a required condition was not measured correctly, the proctor may enter 78 and explain the reason. SARAS records 78 as the official confirmed score, but the student sees it only after the full result is released.

### 8. Rubric Configuration

Rubric Configuration defines how SARAS evaluates each competency. The proctor selects an examination and works on criteria for Programming, Spreadsheet, Database, Word Processing, or Web Development. A new rubric may be initialized from scratch or populated from an available template.

Each criterion has a name, description, weight, maximum points, skill type, and evaluation method. SARAS supports three evaluation methods:

- **Deterministic:** A rule produces evidence that can be checked directly. Examples include program input and expected output, required spreadsheet formulas, required database tables, foreign-key rules, and required Word document sections.
- **AI-assisted:** The local language model reviews content against written rubric criteria and proposes a score and explanation.
- **Manual:** The proctor makes a direct academic judgment when the requirement cannot be measured reliably by a fixed rule.

Programming criteria may contain visible or hidden test cases with input and expected output. Spreadsheet criteria may require specific formulas or a chart. Database criteria may require named tables and foreign keys. Word-processing criteria may require sections such as Introduction, Methodology, and Conclusion.

All criterion weights for the active skill area must total exactly 100 percent before SARAS saves the configuration. This protects scoring consistency and prevents an incomplete or over-weighted rubric from being used.

**Main uses:**

- Create or select the official rubric for an examination.
- Add, edit, reorder, or remove evaluation criteria.
- Set criterion weights and maximum points.
- Choose deterministic, AI-assisted, or manual evaluation.
- Configure programming tests and domain-specific validation rules.
- Apply a prepared rubric template.
- Confirm that criterion weights total 100 percent.

**Why it matters:** The rubric is the scoring contract of the examination. It tells SARAS what evidence to collect and tells the proctor how each requirement contributes to the grade. A mistake here can affect every student assigned to that examination.

**Important distinction to explain:** Rubric Configuration defines the rules before or during authorized assessment setup. Review Queue applies those rules to a particular student's work and records the official human decision.

---

## Part 4: Performance reporting and examination control

**Assigned presenter: Alken Bacsarpa**  
**Navigation covered: Analytics, Exam Management, Audit Log**

### 9. Analytics

Analytics gives the proctor a class-level view of an assigned examination. While Review Queue focuses on individual submissions, Analytics combines the results to show patterns across the supervised roster.

The page reports total submissions, batch pass rate, average final score, and other status information. Charts can compare competency performance and section averages. It also identifies the lowest-scoring skill area so faculty can see where the cohort may need reinforcement. Reports can be exported as CSV data or as the official Master Examination Roster PDF.

**Main uses:**

- Measure participation and completion for an assigned examination.
- Review pass rate and average final score.
- Compare results by competency area or section.
- Identify weak areas in the supervised cohort.
- Export data for further analysis.
- Produce an official roster report for records and meetings.

**Why it matters:** Individual scores answer how one student performed. Analytics answers how the class or examination batch performed and supports curriculum review and academic planning.

### 10. Exam Management

Exam Management is the administrator's control center for Revalida cycles and examinations. The administrator can create an examination with a title, code, schedule, year level, assigned competency track, and instructions. The administrator can then activate, close, or delete an examination cycle according to its current use and institutional policy.

The page also manages academic school years. An administrator may set the current school year, archive an older year, or remove an eligible record. School-year selection affects rosters, proctor assignments, examination data, and result archives throughout SARAS.

**Main uses:**

- Create and configure Revalida examinations.
- Assign year level, track, schedule, and student instructions.
- Activate an examination when it is ready for use.
- Close an examination after the authorized period.
- Manage current and archived school years.
- Keep examination records separated by academic cycle.

**Why it matters:** The examination record provides the scope used by submissions, rosters, rubrics, evaluations, and results. If the wrong examination or school year is active, users may see or process the wrong academic records.

### 11. Audit Log

Audit Log is the administrator's forensic activity record. It records important actions such as submission upload, proctor evaluation, score confirmation, PDF export, exam creation, proctor check-in, and user login.

The administrator can view activity totals, filter events by submissions, evaluations, exports, or security activity, and search by user, action, or resource. Each row includes a timestamp, actor, action type, and target resource. The metadata inspector provides additional context for investigating a particular event.

**Main uses:**

- Identify who performed a sensitive action and when it happened.
- Trace submission and evaluation events.
- Review score-confirmation activity.
- Monitor official document exports.
- Investigate login and security-related events.
- Support dispute resolution and institutional accountability.

**Why it matters:** Revalida results are high-stakes academic records. The Audit Log provides evidence when staff need to verify a score change, document export, login, or other sensitive event.

---

## Part 5: Facilities, assignments, and accounts

**Assigned presenter: Cherry Tindugan**  
**Navigation covered: Room Assignments, User Management**

### 12. Room Assignments

Room Assignments manages the physical examination setup. It links examinees to examinations, computer laboratories, workstation or seat numbers, and supervising proctors. The screen separates student assignments, proctor schedules, and laboratory records into focused sections.

Administrators can create laboratory venues, record capacity and schedule details, edit or remove assignments, and search the roster by student name, ID, or section. They can import many assignments from CSV or Excel after selecting the destination examination and room. The system also provides a CSV template and can export an official door-signage PDF for a selected laboratory.

**Main uses:**

- Create and maintain laboratory or room records.
- Assign students to a room and workstation.
- Schedule proctors for laboratories and examinations.
- Import a large assignment list from CSV or Excel.
- Correct or delete an individual assignment.
- Print a room roster or door-signage PDF.

**Why it matters:** SARAS evaluates digital outputs, but the Revalida takes place in supervised physical laboratories. Accurate room and seat records connect each digital submission to the correct supervised examination setting.

### 13. User Management

User Management controls the accounts that can enter SARAS. The administrator can create, search, edit, and delete student, proctor, and administrator accounts. Account details include the user's name, email, role, student number when applicable, and password information.

For large groups, the administrator can download the official CSV template and import user accounts in bulk. The page reports import warnings so staff can correct invalid or incomplete records instead of silently accepting them.

**Main uses:**

- Create accounts and assign the correct role.
- Update names, email addresses, student IDs, or passwords.
- Search the user directory.
- Import a class or staff list from CSV.
- Review import warnings and correct account data.
- Remove accounts that should no longer have access.

**Why it matters:** Role-based access begins with correct account information. A wrong role can expose restricted functions, while a wrong student number can connect an assessment to the wrong examinee.

---

## Recommended presentation order

1. **Thomas Torrejos** explains the full student journey from Dashboard to released Results & Feedback.
2. **Bhryll Brodith** explains how a proctor supervises active examinations through Overview and My Roster.
3. **Frenzel Ferrer** explains how SARAS turns evidence into an official score through Review Queue and Rubric Configuration.
4. **Alken Bacsarpa** explains performance reporting, examination setup, and institutional traceability through Analytics, Exam Management, and Audit Log.
5. **Cherry Tindugan** explains the administrative records that place users in the correct rooms, seats, and account roles through Room Assignments and User Management.

## Closing explanation for the group

The three sidebars represent one connected assessment process. Administrators prepare the examination, accounts, rooms, and official records. Students submit their competency outputs and monitor processing. Proctors inspect the evidence, make the final academic decision, and release the result. SARAS separates these responsibilities so each user sees the tools needed for the assigned role while the complete process remains traceable.
