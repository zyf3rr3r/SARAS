/**
 * SARAS mock data — realistic Filipino names, BSIT context, plausible scores.
 * Design spec: ideas.md (SMCC palette, institutional tone, no lorem ipsum).
 */

export const SARAS_LOGO = "/images/saras-logo.png";
export const SARAS_MARK = "/images/saras-mark.png";
export const SMCC_LOGO = "/images/saras-mark.png";

export type SkillArea = "Word Processing" | "Spreadsheet" | "Programming" | "Database";
export type SubmissionStatus =
  | "Queued"
  | "Processing"
  | "Provisional"
  | "Faculty Review"
  | "Graded"
  | "Failed"
  | "Flagged";

export interface Submission {
  id: string;
  student: string;
  studentId: string;
  section: string;
  skillArea: SkillArea;
  fileName: string;
  fileType: string;
  submittedAt: string;
  status: SubmissionStatus;
  provisionalScore?: number;
  finalScore?: number;
  aiConfidence?: number;
  model: string;
}

export const currentStudent = {
  name: "Frenzel RG T. Ferrer",
  id: "2022-01438",
  section: "BSIT 4-A",
  program: "Bachelor of Science in Information Technology",
  email: "fferrer@smccnasipit.edu.ph",
};

export const currentFaculty = {
  name: "Prof. Rowena Dela Cruz",
  id: "FAC-2019-0072",
  title: "Associate Professor II, CCIS",
  email: "rdelacruz@smccnasipit.edu.ph",
};

export const activeExam = {
  title: "Practical Revalida Examination 2026 — Midyear",
  code: "REV-2026-MY",
  window: "July 21 – July 25, 2026",
  deadline: "2026-07-25T17:00:00",
  segments: [
    { area: "Word Processing" as SkillArea, task: "Business Letter Formatting", status: "Graded" as SubmissionStatus, score: 87 },
    { area: "Spreadsheet" as SkillArea, task: "Sales Summary Workbook", status: "Graded" as SubmissionStatus, score: 91 },
    { area: "Programming" as SkillArea, task: "Inventory Queue System (Java)", status: "Faculty Review" as SubmissionStatus, score: 78 },
    { area: "Database" as SkillArea, task: "Enrollment Schema & Queries", status: "Queued" as SubmissionStatus, score: undefined },
  ],
};

export const studentSubmissions: Submission[] = [
  {
    id: "SUB-2026-0412",
    student: "Frenzel RG T. Ferrer",
    studentId: "2022-01438",
    section: "BSIT 4-A",
    skillArea: "Word Processing",
    fileName: "FERRER_Revalida_WordTask.docx",
    fileType: "DOCX",
    submittedAt: "Jul 21, 2026 · 09:14 AM",
    status: "Graded",
    provisionalScore: 84,
    finalScore: 87,
    aiConfidence: 92,
    model: "Llama 3.1",
  },
  {
    id: "SUB-2026-0428",
    student: "Frenzel RG T. Ferrer",
    studentId: "2022-01438",
    section: "BSIT 4-A",
    skillArea: "Spreadsheet",
    fileName: "FERRER_Revalida_SalesSummary.xlsx",
    fileType: "XLSX",
    submittedAt: "Jul 21, 2026 · 01:47 PM",
    status: "Graded",
    provisionalScore: 90,
    finalScore: 91,
    aiConfidence: 95,
    model: "Qwen3",
  },
  {
    id: "SUB-2026-0441",
    student: "Frenzel RG T. Ferrer",
    studentId: "2022-01438",
    section: "BSIT 4-A",
    skillArea: "Programming",
    fileName: "FERRER_Revalida_InventoryQueue.zip",
    fileType: "Code/ZIP",
    submittedAt: "Jul 22, 2026 · 10:05 AM",
    status: "Faculty Review",
    provisionalScore: 78,
    aiConfidence: 88,
    model: "Qwen2.5-Coder",
  },
];

export const reviewQueue: Submission[] = [
  {
    id: "SUB-2026-0441",
    student: "Frenzel RG T. Ferrer",
    studentId: "2022-01438",
    section: "BSIT 4-A",
    skillArea: "Programming",
    fileName: "FERRER_Revalida_InventoryQueue.zip",
    fileType: "Code/ZIP",
    submittedAt: "Jul 22, 2026 · 10:05 AM",
    status: "Provisional",
    provisionalScore: 78,
    aiConfidence: 88,
    model: "Qwen2.5-Coder",
  },
  {
    id: "SUB-2026-0439",
    student: "Maria Angelica P. Sabornido",
    studentId: "2022-01502",
    section: "BSIT 4-A",
    skillArea: "Database",
    fileName: "SABORNIDO_Revalida_DBTask.sql",
    fileType: "SQL/DB",
    submittedAt: "Jul 22, 2026 · 09:52 AM",
    status: "Provisional",
    provisionalScore: 85,
    aiConfidence: 91,
    model: "Qwen2.5-Coder",
  },
  {
    id: "SUB-2026-0437",
    student: "John Rey C. Villanueva",
    studentId: "2022-01477",
    section: "BSIT 4-B",
    skillArea: "Word Processing",
    fileName: "VILLANUEVA_Revalida_WordTask.docx",
    fileType: "DOCX",
    submittedAt: "Jul 22, 2026 · 09:31 AM",
    status: "Provisional",
    provisionalScore: 72,
    aiConfidence: 84,
    model: "Llama 3.1",
  },
  {
    id: "SUB-2026-0435",
    student: "Kristine Joy L. Amora",
    studentId: "2022-01419",
    section: "BSIT 4-B",
    skillArea: "Spreadsheet",
    fileName: "AMORA_Revalida_SalesSummary.xlsx",
    fileType: "XLSX",
    submittedAt: "Jul 22, 2026 · 09:18 AM",
    status: "Flagged",
    provisionalScore: 58,
    aiConfidence: 63,
    model: "Qwen3",
  },
  {
    id: "SUB-2026-0433",
    student: "Bhryll Kent R. Brodith",
    studentId: "2022-01444",
    section: "BSIT 4-A",
    skillArea: "Programming",
    fileName: "BRODITH_Revalida_InventoryQueue.zip",
    fileType: "Code/ZIP",
    submittedAt: "Jul 22, 2026 · 08:56 AM",
    status: "Processing",
    aiConfidence: undefined,
    model: "Qwen2.5-Coder",
  },
  {
    id: "SUB-2026-0430",
    student: "Cherry Mae G. Tindugan",
    studentId: "2022-01461",
    section: "BSIT 4-A",
    skillArea: "Database",
    fileName: "TINDUGAN_Revalida_DBTask.sql",
    fileType: "SQL/DB",
    submittedAt: "Jul 22, 2026 · 08:42 AM",
    status: "Graded",
    provisionalScore: 88,
    finalScore: 90,
    aiConfidence: 93,
    model: "Qwen2.5-Coder",
  },
];

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
  maxPoints: number;
  evalType: "Deterministic" | "AI-assisted" | "Manual";
  engine?: string;
  model?: string;
}

export const programmingRubric: RubricCriterion[] = [
  {
    id: "PR-1",
    name: "Code Compiles & Runs",
    description: "Submission compiles without errors and executes in the Judge0 sandbox.",
    weight: 25,
    maxPoints: 25,
    evalType: "Deterministic",
    engine: "Judge0",
  },
  {
    id: "PR-2",
    name: "Test Cases Passed",
    description: "Output matches expected results across the hidden test-case suite.",
    weight: 30,
    maxPoints: 30,
    evalType: "Deterministic",
    engine: "Judge0",
  },
  {
    id: "PR-3",
    name: "Code Quality & Readability",
    description: "Naming, structure, comments, and adherence to conventions.",
    weight: 25,
    maxPoints: 25,
    evalType: "AI-assisted",
    model: "Qwen2.5-Coder",
  },
  {
    id: "PR-4",
    name: "Problem-Solving Approach",
    description: "Appropriateness and efficiency of the chosen algorithm and data structures.",
    weight: 20,
    maxPoints: 20,
    evalType: "AI-assisted",
    model: "Qwen2.5-Coder",
  },
];

export const wordRubric: RubricCriterion[] = [
  {
    id: "WP-1",
    name: "Formatting",
    description: "Margins, spacing, fonts, header/footer per business-letter standard.",
    weight: 30,
    maxPoints: 30,
    evalType: "Deterministic",
    engine: "DOCX Parser",
  },
  {
    id: "WP-2",
    name: "Structure",
    description: "Required sections present and correctly ordered.",
    weight: 25,
    maxPoints: 25,
    evalType: "Deterministic",
    engine: "DOCX Parser",
  },
  {
    id: "WP-3",
    name: "Content Accuracy",
    description: "Content addresses the given scenario completely and accurately.",
    weight: 25,
    maxPoints: 25,
    evalType: "AI-assisted",
    model: "Llama 3.1",
  },
  {
    id: "WP-4",
    name: "Professional Style",
    description: "Tone, clarity, and business-appropriate language.",
    weight: 20,
    maxPoints: 20,
    evalType: "AI-assisted",
    model: "Llama 3.1",
  },
];

// Results screen data (Word Processing submission, graded)
export const wordResult = {
  submission: studentSubmissions[0],
  finalScore: 87,
  verdict: "PASSED",
  confirmedBy: "Prof. R. Dela Cruz",
  rows: [
    { criterion: "Formatting", weight: 30, auto: 27, ai: "Margins and header comply; minor spacing issue in closing block.", adjustment: 0, final: 27 },
    { criterion: "Structure", weight: 25, auto: 21, ai: "4 of 5 required sections found; enclosure notation missing.", adjustment: 0, final: 21 },
    { criterion: "Content Accuracy", weight: 25, auto: 22, ai: "Scenario addressed fully; dates and figures consistent.", adjustment: 3, final: 25 },
    { criterion: "Professional Style", weight: 20, auto: 14, ai: "Professional tone; two informal phrases detected.", adjustment: 0, final: 14 },
  ],
  evidence: [
    { label: "Margins set to 1\" on all sides", pass: true },
    { label: "Header and footer present", pass: true },
    { label: "Font family is Times New Roman 12pt", pass: true },
    { label: "Required sections found 4/5 (missing: enclosure notation)", pass: false },
    { label: "Line spacing 1.15 as specified", pass: true },
  ],
  aiFeedback:
    "The business letter demonstrates a strong command of standard formatting conventions. The inside address, salutation, and body paragraphs are correctly structured, and the content responds to the given scenario with accurate details. To reach full marks, include the enclosure notation after the signature block and replace informal phrases such as \"a whole lot\" with more formal alternatives. Overall, this output reflects proficient word-processing competency.",
  competencies: [
    { area: "Word Processing", score: 87 },
    { area: "Spreadsheet", score: 91 },
    { area: "Programming", score: 78 },
    { area: "Database", score: 82 },
  ],
};

// Faculty review screen data (programming submission)
export const reviewDetail = {
  submission: reviewQueue[0],
  deterministic: [
    { label: "Compilation successful (javac 21, 0 warnings)", pass: true },
    { label: "Program executed within 2.0 s time limit", pass: true },
    { label: "Test case 1 — enqueue/dequeue basic: PASS", pass: true },
    { label: "Test case 2 — capacity overflow handling: PASS", pass: true },
    { label: "Test case 3 — empty queue exception: PASS", pass: true },
    { label: "Test case 4 — bulk restock ordering: FAIL (expected FIFO, got LIFO)", pass: false },
    { label: "Test case 5 — persistence to file: PASS", pass: true },
  ],
  aiCriteria: [
    {
      name: "Code Quality & Readability",
      max: 25,
      aiScore: 20,
      confidence: 88,
      justification: "Consistent naming and modular methods; sparse comments in QueueManager.java.",
    },
    {
      name: "Problem-Solving Approach",
      max: 20,
      aiScore: 15,
      confidence: 84,
      justification: "Array-backed queue is appropriate; restock routine re-sorts unnecessarily (O(n log n)).",
    },
  ],
  deterministicScore: 43, // of 55
  provisionalTotal: 78,
  codeSnippet: `public class QueueManager {
    private Item[] items;
    private int front, rear, size;

    public QueueManager(int capacity) {
        items = new Item[capacity];
        front = 0; rear = -1; size = 0;
    }

    public void enqueue(Item item) {
        if (size == items.length)
            throw new QueueFullException();
        rear = (rear + 1) % items.length;
        items[rear] = item;
        size++;
    }

    public Item dequeue() {
        if (size == 0)
            throw new QueueEmptyException();
        Item item = items[front];
        front = (front + 1) % items.length;
        size--;
        return item;
    }
}`,
};

export const kpis = {
  submissionsToday: 42,
  pendingReview: 11,
  agreement: 92.3,
  avgGradingMin: 4.2,
  manualGradingMin: 27,
};

export const analytics = {
  totalSubmissions: 248,
  avgFinalScore: 81.4,
  agreement: 92.3,
  histogram: [
    { range: "50-59", word: 3, sheet: 2, prog: 8, db: 5 },
    { range: "60-69", word: 7, sheet: 5, prog: 14, db: 9 },
    { range: "70-79", word: 18, sheet: 14, prog: 21, db: 17 },
    { range: "80-89", word: 24, sheet: 27, prog: 15, db: 22 },
    { range: "90-100", word: 10, sheet: 14, prog: 4, db: 9 },
  ],
  agreementScatter: [
    { ai: 62, faculty: 65 }, { ai: 68, faculty: 70 }, { ai: 71, faculty: 70 },
    { ai: 74, faculty: 76 }, { ai: 78, faculty: 81 }, { ai: 80, faculty: 79 },
    { ai: 82, faculty: 84 }, { ai: 84, faculty: 87 }, { ai: 86, faculty: 85 },
    { ai: 88, faculty: 90 }, { ai: 90, faculty: 91 }, { ai: 93, faculty: 92 },
  ],
  gradingTime: [
    { area: "Word", manual: 22, saras: 3.5 },
    { area: "Spreadsheet", manual: 25, saras: 3.8 },
    { area: "Programming", manual: 34, saras: 5.1 },
    { area: "Database", manual: 27, saras: 4.4 },
  ],
  heatmap: [
    { section: "BSIT 4-A", word: 86, sheet: 89, prog: 79, db: 84 },
    { section: "BSIT 4-B", word: 82, sheet: 85, prog: 74, db: 80 },
    { section: "BSIT 4-C", word: 84, sheet: 83, prog: 77, db: 81 },
  ],
  passRate: [
    { batch: "2024 Final", rate: 78 },
    { batch: "2025 Mid", rate: 81 },
    { batch: "2025 Final", rate: 84 },
    { batch: "2026 Mid", rate: 88 },
  ],
};

export const exams = [
  {
    code: "REV-2026-MY",
    title: "Practical Revalida 2026 — Midyear",
    schedule: "Jul 21 – Jul 25, 2026",
    examinees: 62,
    evaluators: 4,
    tasks: { word: 1, sheet: 1, prog: 2, db: 1 },
    status: "Published",
  },
  {
    code: "REV-2026-FN",
    title: "Practical Revalida 2026 — Finals",
    schedule: "Nov 16 – Nov 20, 2026",
    examinees: 58,
    evaluators: 4,
    tasks: { word: 1, sheet: 1, prog: 2, db: 1 },
    status: "Draft",
  },
  {
    code: "REV-2025-FN",
    title: "Practical Revalida 2025 — Finals",
    schedule: "Nov 18 – Nov 22, 2025",
    examinees: 64,
    evaluators: 5,
    tasks: { word: 1, sheet: 1, prog: 1, db: 1 },
    status: "Closed",
  },
];

export const auditLog = [
  { ts: "2026-07-22 10:41:03", actor: "Prof. R. Dela Cruz", role: "Proctor", action: "Confirmed final score", sub: "SUB-2026-0430", change: "88 → 90", ip: "10.4.12.31" },
  { ts: "2026-07-22 10:22:47", actor: "SARAS AI Pipeline", role: "System", action: "Provisional score generated (Qwen2.5-Coder)", sub: "SUB-2026-0441", change: "— → 78", ip: "127.0.0.1" },
  { ts: "2026-07-22 10:05:12", actor: "Frenzel RG T. Ferrer", role: "Student", action: "Submitted Code/ZIP file", sub: "SUB-2026-0441", change: "—", ip: "10.4.20.115" },
  { ts: "2026-07-22 09:58:36", actor: "SARAS AI Pipeline", role: "System", action: "Deterministic checks completed (Judge0)", sub: "SUB-2026-0439", change: "—", ip: "127.0.0.1" },
  { ts: "2026-07-22 09:47:20", actor: "Prof. J. Montecillo", role: "Proctor", action: "Flagged for second review", sub: "SUB-2026-0435", change: "58 (held)", ip: "10.4.12.18" },
  { ts: "2026-07-22 09:31:44", actor: "John Rey C. Villanueva", role: "Student", action: "Submitted DOCX file", sub: "SUB-2026-0437", change: "—", ip: "10.4.20.98" },
  { ts: "2026-07-22 09:02:10", actor: "Admin E. Cabahug", role: "Admin", action: "Updated Programming rubric weights", sub: "REV-2026-MY", change: "—", ip: "10.4.12.5" },
  { ts: "2026-07-22 08:44:51", actor: "Prof. R. Dela Cruz", role: "Proctor", action: "Exported analytics report (PDF)", sub: "REV-2026-MY", change: "—", ip: "10.4.12.31" },
];

export const pipelineSteps = [
  { key: "submitted", label: "Submitted", desc: "File received by SARAS submission portal", time: "Jul 22, 10:05 AM" },
  { key: "parsed", label: "File Parsed", desc: "Archive extracted and validated (Code/ZIP parser)", time: "Jul 22, 10:05 AM" },
  { key: "deterministic", label: "Deterministic Checks", desc: "Judge0 sandbox compilation and test-case execution", time: "Jul 22, 10:07 AM" },
  { key: "ai", label: "AI Qualitative Assessment", desc: "Model: Qwen2.5-Coder via Ollama", time: "Jul 22, 10:09 AM" },
  { key: "provisional", label: "Provisional Rubric Score", desc: "78/100 — awaiting proctor confirmation", time: "Jul 22, 10:09 AM" },
  { key: "review", label: "Proctor Review", desc: "Assigned to Prof. R. Dela Cruz", time: undefined },
  { key: "final", label: "Final Score & Feedback", desc: "Released after proctor confirmation", time: undefined },
];

// ── Enhancement 2: Database (SQL/DB) results variant ─────────────────────────

/** Database submission for the Results — Database page */
export const databaseSubmission: Submission = {
  id: "SUB-2026-0442",
  student: "Frenzel RG T. Ferrer",
  studentId: "2022-01438",
  section: "BSIT 4-A",
  skillArea: "Database",
  fileName: "FERRER_Revalida_EnrollmentSchema.sql",
  fileType: "SQL/DB",
  submittedAt: "Jul 23, 2026 · 09:02 AM",
  status: "Graded",
  provisionalScore: 80,
  finalScore: 82,
  aiConfidence: 90,
  model: "Qwen2.5-Coder",
};

/** Results screen data (Database submission, graded) */
export const databaseResult = {
  submission: databaseSubmission,
  finalScore: 82,
  verdict: "PASSED",
  confirmedBy: "Prof. R. Dela Cruz",
  gradedAt: "Jul 23, 2026 · 11:45 AM",
  rows: [
    { criterion: "Schema Design", weight: 30, auto: 25, ai: "Normalized to 3NF; foreign keys properly defined.", adjustment: 0, final: 25 },
    { criterion: "Query Optimization", weight: 25, auto: 20, ai: "Indexes on primary queries; execution plan reviewed.", adjustment: 0, final: 20 },
    { criterion: "Data Integrity", weight: 25, auto: 21, ai: "Constraints enforced; referential integrity intact.", adjustment: 2, final: 23 },
    { criterion: "Documentation", weight: 20, auto: 14, ai: "Schema comments present; missing procedure docs.", adjustment: 0, final: 14 },
  ],
  totals: { auto: 80, adjustment: 2, final: 82 },
  evidenceEngine: "Isolated DB Environment (MySQL 8.0)",
  evidence: [
    { label: "Schema parses without syntax errors", pass: true },
    { label: "All tables created successfully (5 tables)", pass: true },
    { label: "Foreign key constraints validated", pass: true },
    { label: "Primary keys defined on all tables", pass: true },
    { label: "Missing index on enrollment.student_id (performance warning)", pass: false, warning: true },
    { label: "Sample data insertion test passed (1000 rows)", pass: true },
  ] as { label: string; pass: boolean; warning?: boolean }[],
  aiModel: "Qwen2.5-Coder via Ollama",
  aiFeedback:
    "The enrollment schema demonstrates solid database design principles. The use of surrogate keys and proper normalization shows competency. The foreign key relationships are well-structured. One area for improvement: consider adding indexes on frequently queried columns (student_id, course_id) to optimize query performance. Overall, this reflects intermediate-to-advanced database competency.",
  facultyNote:
    "Referential integrity was verified against edge-case deletions — constraints held correctly. Adjusted +2 on Data Integrity.",
  competencies: [
    { area: "Word Processing", score: 87 },
    { area: "Spreadsheet", score: 91 },
    { area: "Programming", score: 78 },
    { area: "Database", score: 82 },
  ],
};

// ── Enhancement 3: Notification system ───────────────────────────────────────

export interface Notification {
  id: string;
  type: "submitted" | "processing" | "ai_assessment" | "faculty_review" | "final_score" | "flagged";
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  skillArea?: string;
  score?: number;
  actionUrl?: string;
}

export const studentNotifications: Notification[] = [
  {
    id: "notif-001",
    type: "final_score",
    title: "Final Score Released",
    message: "82/100 PASSED — Prof. R. Dela Cruz confirmed your Database score.",
    timestamp: "Jul 23, 2026 · 11:45 AM",
    read: false,
    skillArea: "Database",
    score: 82,
    actionUrl: "/student/results-database",
  },
  {
    id: "notif-002",
    type: "faculty_review",
    title: "Proctor Review In Progress",
    message: "Prof. R. Dela Cruz (Proctor) is reviewing your Database submission. Status: In Progress.",
    timestamp: "Jul 23, 2026 · 10:15 AM",
    read: false,
    skillArea: "Database",
    actionUrl: "/student/tracking",
  },
  {
    id: "notif-003",
    type: "ai_assessment",
    title: "AI Assessment Complete",
    message: "Qwen2.5-Coder qualitative assessment complete. Score: 80/100 (provisional).",
    timestamp: "Jul 23, 2026 · 10:09 AM",
    read: false,
    skillArea: "Database",
    score: 80,
    actionUrl: "/student/tracking",
  },
  {
    id: "notif-004",
    type: "processing",
    title: "Deterministic Checks Running",
    message: "Isolated DB Environment (MySQL 8.0) is validating your schema and queries.",
    timestamp: "Jul 23, 2026 · 09:04 AM",
    read: true,
    skillArea: "Database",
    actionUrl: "/student/tracking",
  },
  {
    id: "notif-005",
    type: "submitted",
    title: "Submission Received",
    message: "FERRER_Revalida_EnrollmentSchema.sql was received by SARAS.",
    timestamp: "Jul 23, 2026 · 09:02 AM",
    read: true,
    skillArea: "Database",
    actionUrl: "/student/tracking",
  },
  {
    id: "notif-006",
    type: "final_score",
    title: "Final Score Released",
    message: "87/100 PASSED — Prof. R. Dela Cruz confirmed your Word Processing score.",
    timestamp: "Jul 21, 2026 · 04:32 PM",
    read: true,
    skillArea: "Word Processing",
    score: 87,
    actionUrl: "/student/results",
  },
];

export const facultyNotifications: Notification[] = [
  {
    id: "fnotif-001",
    type: "faculty_review",
    title: "Review Queue Update",
    message: "11 submissions awaiting your review — avg. AI confidence 88%.",
    timestamp: "Jul 23, 2026 · 11:30 AM",
    read: false,
    actionUrl: "/faculty/review",
  },
  {
    id: "fnotif-002",
    type: "flagged",
    title: "Submission Flagged",
    message: "SUB-2026-0435 (K. Amora, Spreadsheet) flagged for second review — AI confidence 63%.",
    timestamp: "Jul 23, 2026 · 10:47 AM",
    read: false,
    skillArea: "Spreadsheet",
    actionUrl: "/faculty/review",
  },
  {
    id: "fnotif-003",
    type: "ai_assessment",
    title: "AI Assessments Ready",
    message: "4 new provisional scores generated by Qwen2.5-Coder are ready for confirmation.",
    timestamp: "Jul 23, 2026 · 10:12 AM",
    read: false,
    actionUrl: "/faculty/review",
  },
  {
    id: "fnotif-004",
    type: "submitted",
    title: "New Submission",
    message: "F. Ferrer submitted FERRER_Revalida_EnrollmentSchema.sql (Database).",
    timestamp: "Jul 23, 2026 · 09:02 AM",
    read: true,
    skillArea: "Database",
    actionUrl: "/faculty/review",
  },
  {
    id: "fnotif-005",
    type: "final_score",
    title: "Score Confirmation Logged",
    message: "Your confirmation of SUB-2026-0430 (88 → 90) was recorded in the audit log.",
    timestamp: "Jul 22, 2026 · 10:41 AM",
    read: true,
    actionUrl: "/faculty",
  },
];

export const adminNotifications: Notification[] = [
  {
    id: "anotif-001",
    type: "processing",
    title: "Pipeline Health",
    message: "42 submissions processed today — AI pipeline nominal, avg. grading time 4.2 min.",
    timestamp: "Jul 23, 2026 · 11:00 AM",
    read: false,
    actionUrl: "/admin",
  },
  {
    id: "anotif-002",
    type: "flagged",
    title: "Second-Review Escalation",
    message: "1 submission held for second review in REV-2026-MY. Evaluator response pending.",
    timestamp: "Jul 23, 2026 · 09:47 AM",
    read: false,
    actionUrl: "/admin/audit",
  },
  {
    id: "anotif-003",
    type: "submitted",
    title: "Exam Window Update",
    message: "REV-2026-MY submission window closes in 2 days (Jul 25, 5:00 PM).",
    timestamp: "Jul 22, 2026 · 05:00 PM",
    read: true,
    actionUrl: "/admin",
  },
];

// ── Registration: SMCC Room Assignment Model ─────────────────────────────────

/** Pre-made exam room assignment created by Admin/Faculty (SMCC model).
 * Students register by looking up their Student ID against this list. */
export interface RoomAssignment {
  studentId: string;
  studentName?: string; // Optional, for reference
  program: string;
  yearLevel: number;
  room: string;
  timeSlot: string;
  instructorName: string;
  date: string;
}

export const roomAssignments: RoomAssignment[] = [
  {
    studentId: "2023501438",
    studentName: "Student A",
    program: "BSIT",
    yearLevel: 3,
    room: "COMLAB 1",
    timeSlot: "1-3 PM",
    instructorName: "Prof. X",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501439",
    studentName: "Student B",
    program: "BSIT",
    yearLevel: 3,
    room: "COMLAB 1",
    timeSlot: "1-3 PM",
    instructorName: "Prof. X",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501440",
    studentName: "Student C",
    program: "BSCS",
    yearLevel: 3,
    room: "COMLAB 1",
    timeSlot: "1-3 PM",
    instructorName: "Prof. X",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501441",
    studentName: "Student D",
    program: "BSIT",
    yearLevel: 3,
    room: "COMLAB 2",
    timeSlot: "1-3 PM",
    instructorName: "Prof. Y",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501442",
    studentName: "Student E",
    program: "BSIT",
    yearLevel: 3,
    room: "COMLAB 2",
    timeSlot: "1-3 PM",
    instructorName: "Prof. Y",
    date: "February 12, 2026",
  },
  {
    studentId: "2024501001",
    studentName: "Student F",
    program: "BLIS",
    yearLevel: 2,
    room: "LIBRARY",
    timeSlot: "10-12 PM",
    instructorName: "Prof. Z",
    date: "February 12, 2026",
  },
  {
    studentId: "2024501002",
    studentName: "Student G",
    program: "BLIS",
    yearLevel: 2,
    room: "LIBRARY",
    timeSlot: "10-12 PM",
    instructorName: "Prof. Z",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501443",
    studentName: "Student H",
    program: "BSCS",
    yearLevel: 3,
    room: "COMLAB 5",
    timeSlot: "3-5 PM",
    instructorName: "Prof. W",
    date: "February 12, 2026",
  },
  {
    studentId: "2023501444",
    studentName: "Student I",
    program: "BSIT",
    yearLevel: 4,
    room: "COMLAB 5",
    timeSlot: "3-5 PM",
    instructorName: "Prof. W",
    date: "February 12, 2026",
  },
];

/** Look up a student's exam room assignment by Student ID (dashes/spaces ignored). */
export function getRoomAssignmentByStudentId(id: string): RoomAssignment | undefined {
  const normalized = id.replace(/[-\s]/g, "");
  return roomAssignments.find(a => a.studentId.replace(/[-\s]/g, "") === normalized);
}

// Rooms & Instructors (Reference Data)

export interface Room {
  id: string;
  name: string;
  capacity: number;
  timeSlot: string;
  instructorId: string;
  instructorName: string;
}

export const rooms: Room[] = [
  {
    id: "room-001",
    name: "COMLAB 1",
    capacity: 30,
    timeSlot: "1-3 PM",
    instructorId: "fac-001",
    instructorName: "Prof. X",
  },
  {
    id: "room-002",
    name: "COMLAB 2",
    capacity: 30,
    timeSlot: "1-3 PM",
    instructorId: "fac-002",
    instructorName: "Prof. Y",
  },
  {
    id: "room-003",
    name: "LIBRARY",
    capacity: 25,
    timeSlot: "10-12 PM",
    instructorId: "fac-003",
    instructorName: "Prof. Z",
  },
  {
    id: "room-004",
    name: "COMLAB 5",
    capacity: 30,
    timeSlot: "3-5 PM",
    instructorId: "fac-004",
    instructorName: "Prof. W",
  },
];

export interface TimeSlot {
  id: string;
  label: string;
  date: string;
}

export const timeSlots: TimeSlot[] = [
  { id: "slot-001", label: "10-12 PM", date: "February 12, 2026" },
  { id: "slot-002", label: "1-3 PM", date: "February 12, 2026" },
  { id: "slot-003", label: "3-5 PM", date: "February 12, 2026" },
];
