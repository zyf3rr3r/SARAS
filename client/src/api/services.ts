/**
 * SARAS API Service Functions
 * Typed wrappers around all backend API endpoints.
 */

import api from "./client";

// ─── Types ────────────────────────────────────────────────────────────────

export interface Department {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  is_active?: boolean;
  programs?: Program[];
}

export interface Program {
  id: number;
  department_id: number;
  code: string;
  name: string;
  description?: string | null;
  is_active?: boolean;
  department?: Department;
  courses?: Course[];
}

export interface Course {
  id: number;
  program_id: number;
  code: string;
  name: string;
  year_level?: string | null;
  semester?: string | null;
  is_active?: boolean;
  program?: Program;
}

export interface EffectiveCapabilities {
  canonical_role: "student" | "proctor" | "edp" | "dean" | string;
  expanded_oversight_authority_enabled: boolean;
  can_manage_users: boolean;
  can_manage_exams: boolean;
  can_manage_rosters: boolean;
  can_manage_proctors: boolean;
  can_manage_technical_config: boolean;
  can_edit_rubrics: boolean;
  can_approve_rubrics: boolean;
  can_review_assessments: boolean;
  can_modify_scores: boolean;
  can_validate_scores: boolean;
  can_release_results: boolean;
  can_run_pipeline: boolean;
  can_view_analytics: boolean;
  can_view_audit_logs: boolean;
  can_monitor_sessions: boolean;
}

export interface UserAccessScope {
  id?: number;
  department_id?: number | null;
  program_id?: number | null;
  course_id?: number | null;
  revalida_cycle_id?: number | null;
  scope_role?: string | null;
  can_edit_rubrics?: boolean;
  can_approve_rubrics?: boolean;
  can_modify_scores?: boolean;
  can_validate_scores?: boolean;
  can_release_results?: boolean;
  can_manage_exams?: boolean;
  can_manage_rosters?: boolean;
  can_manage_proctors?: boolean;
  can_manage_technical_config?: boolean;
  department?: Department | null;
  program?: Program | null;
  course?: Course | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: "student" | "proctor" | "faculty" | "edp" | "admin" | "dean" | "program_chair";
  canonical_role?: "student" | "proctor" | "edp" | "dean" | string;
  student_id?: string;
  department_id?: number | null;
  program_id?: number | null;
  department?: Department | null;
  program?: Program | null;
  access_scopes?: UserAccessScope[];
  capabilities?: EffectiveCapabilities;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Exam {
  id: number;
  revalida_cycle_id?: number | null;
  revalida_cycle?: RevalidaCycle;
  department_id?: number | null;
  program_id?: number | null;
  course_id?: number | null;
  department?: Department | null;
  program?: Program | null;
  course?: Course | null;
  name: string;
  code: string;
  year_level: string | number | null;
  semester?: string | null;
  track?: string | null;
  required_skills_count?: number | null;
  target_skills_count?: number;
  date: string | null;
  deadline: string | null;
  status: "draft" | "active" | "closed" | "archived";
  skills: ExamSkill[];
}

export interface ItemizedCriterionScore {
  id?: number;
  criterion_id: number;
  rubric_criterion_id?: number | null;
  criterion_code: string;
  assessment_cycle: string;
  category: string;
  criterion: string;
  description: string;
  eval_type?: string;
  awarded_points: number | null;
  max_points: number;
  points?: number | null;
  criterion_feedback?: string | null;
  source?: string;
}

export interface ItemizedScoringPayload {
  assessment_cycle: string;
  category: string;
  rubric_id?: number | null;
  rubric_version?: number;
  criteria: ItemizedCriterionScore[];
  calculated_total: number | null;
  awarded_points: number;
  max_points: number;
  unresolved_points: number;
  percentage_score: number | null;
}

export interface ExamSkill {
  allowed_extensions?: string[];
  id: number;
  exam_id: number;
  skill_type: "word" | "spreadsheet" | "programming" | "database" | "web_development" | string;
  programming_language?: string | null;
  task_description: string | null;
  enabled: boolean;
}

export interface Submission {
  id: number;
  student_id: number;
  exam_id: number;
  rubric_id?: number | null;
  rubric_version?: number | null;
  skill_area: "word" | "spreadsheet" | "programming" | "database" | "web_development" | string;
  status: string;
  submitted_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  student?: User;
  exam?: Exam;
  files?: SubmissionFile[];
  ai_assessment?: AiAssessment | null;
  final_score?: FinalScore | null;
  deterministic_checks?: DeterministicCheck[];
  itemized_scoring?: ItemizedScoringPayload | null;
  criterion_scores?: ItemizedCriterionScore[];
  is_officially_released?: boolean;
  score_adjustments_count?: number;
}

export interface SubmissionFile {
  id: number;
  submission_id: number;
  file_type: string;
  original_name: string;
  file_size: number;
}

export interface DeterministicCheck {
  id: number;
  submission_id: number;
  check_type: string;
  status: "passed" | "failed" | "warning" | "skipped";
  score: number | null;
  details: Record<string, any> | null;
}

export interface AiEvaluationProvenance {
  attempt_number?: number;
  trigger_source?: string;
  model_requested?: string;
  model_reported?: string | null;
  model_digest?: string | null;
  quantization?: string | null;
  prompt_version?: string | null;
  schema_version?: string | null;
  parser_version?: string | null;
  rubric_id?: number | null;
  rubric_version?: number | null;
  inference_enabled?: boolean;
  think_enabled?: boolean;
  generation_settings?: Record<string, unknown> | null;
  input_sha256?: string | null;
  system_prompt_sha256?: string | null;
  response_sha256?: string | null;
  submission_file_hashes?: Array<{ file_id?: number; file_type?: string; sha256?: string | null }>;
  injection_signals_detected?: boolean;
  injection_signals?: string[];
  rejected_proposals?: Array<{ criterion_code: string; reason: string }>;
  prompt_eval_count?: number | null;
  eval_count?: number | null;
  duration_ms?: number | null;
  attempted_at?: string | null;
}

export interface AiEvaluationAttempt {
  id: number;
  submission_id: number;
  ai_assessment_id: number | null;
  attempt_number: number;
  actor_id: number | null;
  trigger_source: string;
  model_requested: string;
  model_reported: string | null;
  model_digest: string | null;
  quantization: string | null;
  prompt_version: string | null;
  schema_version: string | null;
  parser_version: string | null;
  rubric_id: number | null;
  rubric_version: number | null;
  status: string;
  inference_enabled: boolean;
  think_enabled: boolean;
  generation_settings: Record<string, unknown> | null;
  input_sha256: string | null;
  system_prompt_sha256: string | null;
  response_sha256: string | null;
  submission_file_hashes: Array<{ file_id?: number; file_type?: string; sha256?: string | null }> | null;
  injection_signals_detected: boolean;
  injection_signals: string[] | null;
  rejected_proposals: Array<{ criterion_code: string; reason: string }> | null;
  prompt_eval_count: number | null;
  eval_count: number | null;
  duration_ms: number | null;
  error_message: string | null;
  attempted_at: string;
}

export interface AiAssessment {
  id: number;
  submission_id: number;
  model_used: string;
  model_digest?: string | null;
  status?: string;
  attempt_count?: number;
  score: number;
  confidence: number;
  justification?: string | null;
  feedback: string;
  rubric_breakdown: Record<string, number> | null;
  prompt_version?: string | null;
  provenance?: AiEvaluationProvenance | null;
  duration_ms?: number | null;
  error_message?: string | null;
  assessed_at: string;
}

export interface FinalScore {
  id: number;
  submission_id: number;
  awarded_points?: number | null;
  max_points?: number | null;
  percentage_score?: number | null;
  rubric_score: number | null;
  ai_score: number | null;
  faculty_score: number | null;
  proctor_score?: number | null;
  final_score: number | null;
  faculty_feedback: string | null;
  proctor_feedback?: string | null;
  status: "provisional" | "confirmed" | "overridden";
  confirmed_at: string | null;
  is_released?: boolean;
  released_at?: string | null;
}

export interface RoomAssignment {
  id: number;
  student_id: string;
  student_name: string;
  exam_id?: number | null;
  student_user_id?: number | null;
  proctor_user_id?: number | null;
  section: string | null;
  program: "BSIT" | "BSCS" | "BSIS" | "BLIS" | null;
  year_level: 1 | 2 | 3 | 4 | null;
  attendance_status?: "pending" | "present" | "absent";
  seat_number?: string | null;
  room?: { id: number; name: string; time_slot: string | null };
  exam?: Exam | null;
  studentUser?: User | null;
  proctor?: User | null;
  instructor?: { id: number; name: string };
  time_slot: string | null;
  date: string | null;
}

export interface StudentRoomAssignment {
  id: number;
  student_id: string;
  student_name: string;
  exam_id: number | null;
  section: string | null;
  program: RoomAssignment["program"];
  year_level: RoomAssignment["year_level"];
  room: { id: number; name: string; time_slot: string | null } | null;
  seat_number: string | null;
  time_slot: string | null;
  date: string | null;
  instructor: { id: number; name: string } | null;
  proctor: Pick<User, "id" | "name"> | null;
}

export interface TestCase {
  id?: number;
  rubric_criterion_id?: number;
  input: string;
  expected_output: string;
  is_hidden?: boolean;
  points?: number;
  description?: string;
}

export interface Rubric {
  id: number;
  exam_id: number;
  name: string | null;
  version: number;
  status: "draft" | "approved" | "legacy";
  approved_by?: number | null;
  approved_at?: string | null;
  criteria: RubricCriterion[];
  exam?: Exam;
}

export interface RubricCriterion {
  id?: number;
  rubric_id?: number;
  skill_type: "word" | "spreadsheet" | "programming" | "database" | string;
  eval_type?: "deterministic" | "ai_assisted" | "manual" | string;
  criteria: string;
  description: string | null;
  rule_config?: Record<string, any> | null;
  max_points: number;
  weight: number;
  test_cases?: TestCase[];
  testCases?: TestCase[];
}

// ─── Auth ─────────────────────────────────────────────────────────────────

export const authApi = {
  lookupStudent: (studentId: string, fullName?: string) =>
    api.post("/auth/register/lookup", {
      student_id: studentId,
      ...(fullName ? { full_name: fullName } : {}),
    }),
  forgotPassword: (email: string) =>
    api.post("/auth/forgot-password", { email }),
  resetPassword: (
    token: string,
    password: string,
    password_confirmation: string
  ) =>
    api.post("/auth/reset-password", {
      token,
      password,
      password_confirmation,
    }),
  login: (identifier: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { identifier, password }),

  register: (data: {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    student_id?: string;
  }) => api.post<AuthResponse>("/auth/register", data),

  logout: () => api.post("/auth/logout"),

  me: () => api.get<User>("/auth/me"),

  refresh: () => api.post<AuthResponse>("/auth/refresh"),
};
// ─── Exams ────────────────────────────────────────────────────────────────

export const examsApi = {
  list: () => api.get<Exam[]>("/exams"),
  get: (id: number) => api.get<Exam>(`/exams/${id}`),
  create: (data: Partial<Exam>) => api.post<Exam>("/exams", data),
  update: (id: number, data: Partial<Exam>) =>
    api.put<Exam>(`/exams/${id}`, data),
  delete: (id: number) => api.delete(`/exams/${id}`),
  activate: (id: number) => api.post(`/exams/${id}/activate`),
  close: (id: number) => api.post(`/exams/${id}/close`),
  skills: (id: number) => api.get<ExamSkill[]>(`/exams/${id}/skills`),
  downloadStarterFile: (id: number, skill: string) =>
    api.get(`/exams/${id}/skills/${skill}/starter-file`, { responseType: "blob" }),
};

// ─── Submissions ──────────────────────────────────────────────────────────

export const submissionsApi = {
  list: () => api.get<Submission[]>("/submissions"),
  get: (id: number) => api.get<Submission>(`/submissions/${id}`),
  create: (
    formData: FormData,
    onUploadProgress?: (loaded: number, total?: number) => void
  ) =>
    api.post<Submission>("/submissions", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: ({ loaded, total }) => onUploadProgress?.(loaded, total),
    }),
  update: (id: number, data: Partial<Submission>) =>
    api.put<Submission>(`/submissions/${id}`, data),
  delete: (id: number) => api.delete(`/submissions/${id}`),
  files: (id: number) => api.get<SubmissionFile[]>(`/submissions/${id}/files`),
  downloadFile: (id: number, fileId: number) =>
    api.get(`/submissions/${id}/files/${fileId}`, { responseType: "blob" }),
  previewFile: (id: number, fileId: number) =>
    api.get(`/submissions/${id}/files/${fileId}`, {
      params: { preview: 1 },
      responseType: "blob",
    }),
  inspectFile: (id: number, fileId: number) =>
    api.get<{
      type: "docx" | "xlsx" | "unsupported";
      file_name: string;
      file_size: number;
      data: any;
    }>(`/submissions/${id}/files/${fileId}/inspect`),
  downloadPdf: (id: number) =>
    api.get(`/submissions/${id}/export-pdf`, { responseType: "blob" }),
};

// ─── Grading ──────────────────────────────────────────────────────────────

export interface CriterionAdjustmentInput {
  criterion_id?: number;
  rubric_criterion_id?: number | null;
  criterion_code?: string;
  awarded_points: number;
  criterion_feedback?: string | null;
  justification?: string;
  supporting_evidence?: string | null;
}

export interface ReviewSubmissionPayload {
  review_revision?: string;
  faculty_score?: number;
  proctor_score?: number;
  feedback?: string;
  faculty_feedback?: string;
  proctor_feedback?: string;
  remark?: string;
  justification?: string;
  supporting_evidence?: string | null;
  criteria_scores?: CriterionAdjustmentInput[];
}

export const gradingApi = {
  runChecks: (id: number) => api.post(`/submissions/${id}/run-checks`),
  getChecks: (id: number) =>
    api.get<DeterministicCheck[]>(`/submissions/${id}/checks`),
  runAiAssessment: (id: number) =>
    api.post<AiAssessment>(`/submissions/${id}/run-ai-assessment`),
  getAiAssessment: (id: number) =>
    api.get<AiAssessment>(`/submissions/${id}/ai-assessment`),
  getAiAttempts: (id: number) =>
    api.get<AiEvaluationAttempt[]>(`/submissions/${id}/ai-attempts`),
  startGrading: (id: number) => api.post(`/submissions/${id}/grade`),
  gradingStatus: (id: number) => api.get(`/submissions/${id}/grading-status`),
  confirmScore: (id: number, data: ReviewSubmissionPayload) =>
    api.post(`/proctor/submissions/${id}/review`, data),
  getStatus: (id: number) => api.get(`/submissions/${id}/grading-status`),
};

export interface ScoreHistoryEntry {
  id: number | string;
  submission_id?: number;
  skill_area?: string;
  student?: { id: number; name: string; student_id?: string; email?: string } | null;
  exam?: { id: number; title?: string | null; revalida_cycle?: string | null } | null;
  criterion_id?: number | null;
  criterion_code?: string | null;
  criterion_name?: string | null;
  previous_score?: number | string | null;
  old_score: number | string | null;
  new_score: number | string;
  max_points?: number | null;
  justification?: string | null;
  remark: string | null;
  supporting_evidence?: string | null;
  evaluator?: { id: number; name: string; role: string; email?: string } | null;
  actor: { id: number; name: string; role: string; email?: string } | null;
  timestamp?: string;
  created_at: string;
}

export interface ScoreHistoryPage {
  data: ScoreHistoryEntry[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

// ─── Faculty / Proctor ────────────────────────────────────────────────────

export const proctorApi = {
  roster: (params?: { exam_id?: number; room_id?: number }) => api.get<RoomAssignment[]>("/proctor/roster", { params }),
  checkIn: (id: number, data: { attendance_status?: "pending" | "present" | "absent"; seat_number?: string | null }) =>
    api.post<RoomAssignment>(`/proctor/room-assignments/${id}/check-in`, data),
  reviewQueue: () => api.get<Submission[]>("/proctor/review-queue"),
  dashboard: () => api.get("/proctor/dashboard"),
  getReview: (id: number) => api.get<Submission>(`/proctor/submissions/${id}/review`),
  getScoreHistory: (id: number, page = 1) => api.get<ScoreHistoryPage>(`/proctor/submissions/${id}/score-history`, { params: { page } }),
  getAllScoreAdjustments: (params?: { page?: number; per_page?: number; school_year_id?: number }) =>
    api.get<ScoreHistoryPage>("/proctor/score-adjustments", { params }),
  submitReview: (id: number, data: ReviewSubmissionPayload) =>
    api.post(`/proctor/submissions/${id}/review`, data),
  updateReview: (id: number, data: ReviewSubmissionPayload) =>
    api.put(`/proctor/submissions/${id}/review`, data),
  getReviewQueue: () => api.get("/proctor/review-queue"),
  getSubmission: (id: number) => api.get(`/proctor/submissions/${id}/review`),
};

// Kept for older UI integrations; new screens use Proctor terminology and paths.
export const facultyApi = {
  reviewQueue: () => api.get<Submission[]>("/faculty/review-queue"),
  dashboard: () => api.get("/faculty/dashboard"),
  getAllScoreAdjustments: (params?: { page?: number; per_page?: number; school_year_id?: number }) =>
    api.get<ScoreHistoryPage>("/faculty/score-adjustments", { params }),
  getReview: (id: number) =>
    api.get<Submission>(`/faculty/submissions/${id}/review`),
  submitReview: (
    id: number,
    data: { faculty_score: number; feedback: string; remark?: string }
  ) => api.post(`/faculty/submissions/${id}/review`, data),
  updateReview: (
    id: number,
    data: { faculty_score?: number; faculty_feedback?: string; remark?: string }
  ) => api.put(`/faculty/submissions/${id}/review`, data),
  getReviewQueue: () => api.get("/faculty/review-queue"),
  getSubmission: (id: number) => api.get(`/faculty/submissions/${id}/review`),
};

// ─── Rubrics ──────────────────────────────────────────────────────────────

export const rubricsApi = {
  list: () => api.get<Rubric[]>("/rubrics"),
  get: (id: number) => api.get<Rubric>(`/rubrics/${id}`),
  create: (data: Partial<Rubric>) => api.post<Rubric>("/rubrics", data),
  update: (id: number, data: Partial<Rubric>) =>
    api.put<Rubric>(`/rubrics/${id}`, data),
  delete: (id: number) => api.delete(`/rubrics/${id}`),
  templates: () => api.get("/rubrics/templates"),
  fromTemplate: (templateId: string, examId: number) =>
    api.post<Rubric>("/rubrics/from-template", {
      template_id: templateId,
      exam_id: examId,
    }),
};

// ─── Analytics ────────────────────────────────────────────────────────────

export interface ExamRankingEntry {
  rank: number;
  student_id: number | null;
  student_name: string;
  is_masked?: boolean;
  is_tied?: boolean;
  overall_average: number;
  competency_count: number;
}

export interface ExamRanking {
  exam_id: number;
  tie_rule?: string;
  visibility_mode?: string;
  status?: "unconfigured";
  eligible_count: number;
  ranking: ExamRankingEntry[];
}

export interface ApprovedTrendEntry {
  exam_id: number;
  exam_code: string;
  exam_name: string;
  assessment_cycle: string;
  department?: string | null;
  program?: string | null;
  period: string;
  approved_count: number;
  examinees_count: number;
  avg_score: number | null;
  median_score: number | null;
}

export const analyticsApi = {
  examOverview: (id: number) => api.get(`/analytics/exam/${id}/overview`),
  examRanking: (id: number, scope?: "roster" | "cohort") =>
    api.get<ExamRanking>(`/analytics/exam/${id}/ranking`, { params: scope ? { scope } : undefined }),
  bySkill: (id: number) => api.get(`/analytics/exam/${id}/by-skill`),
  bySection: (id: number) => api.get(`/analytics/exam/${id}/by-section`),
  approvedTrends: () => api.get<{ trends: ApprovedTrendEntry[] }>("/analytics/trends"),
  studentHistory: (id: number) => api.get(`/analytics/student/${id}/history`),
  export: (params?: Record<string, string>) =>
    api.get("/analytics/export", { params, responseType: "blob" }),
  exportRosterPdf: (id: number) =>
    api.get(`/analytics/exam/${id}/export-roster-pdf`, { responseType: "blob" }),
};

export const academicStructureApi = {
  get: () =>
    api.get<{ departments: Department[]; programs: Program[]; courses: Course[] }>("/academic-structure"),
  save: (data: {
    department_code: string;
    department_name: string;
    department_description?: string;
    program_code?: string;
    program_name?: string;
    course_code?: string;
    course_name?: string;
    year_level?: string;
    semester?: string;
  }) => api.post("/academic-structure", data),
};

// ─── Admin ────────────────────────────────────────────────────────────────

export const adminApi = {
  // Room assignments
  listAssignments: () => api.get<RoomAssignment[]>("/admin/room-assignments"),
  getProctors: () => api.get<User[]>("/admin/proctors"),
  getProctorRosters: (exam_id: number, room_id: number) =>
    api.get<RoomAssignment[]>("/admin/proctor-rosters", { params: { exam_id, room_id } }),
  bulkAssignProctor: (data: { exam_id: number; room_id: number; proctor_user_id: number | null; assignment_ids: number[] }) =>
    api.post("/admin/proctor-rosters/bulk-assign", data),
  getAssignment: (id: number) =>
    api.get<RoomAssignment>(`/admin/room-assignments/${id}`),
  lookupAssignment: (studentId: string, examId?: number) =>
    api.get<StudentRoomAssignment>(`/admin/room-assignments/lookup/${studentId}`, {
      params: examId ? { exam_id: examId } : undefined,
    }),
  updateAssignment: (id: number, data: Partial<RoomAssignment>) =>
    api.put<RoomAssignment>(`/admin/room-assignments/${id}`, data),
  checkIn: (id: number, status: "present" | "absent" | "pending", seat?: string) =>
    api.post<RoomAssignment>(`/admin/room-assignments/${id}/check-in`, {
      attendance_status: status,
      seat_number: seat,
    }),
  exportDoorSignagePdf: (roomId: number) =>
    api.get(`/admin/rooms/${roomId}/export-door-signage-pdf`, { responseType: "blob" }),
  deleteAssignment: (id: number) => api.delete(`/admin/room-assignments/${id}`),
  downloadRoomAssignmentsTemplateCsv: () =>
    api.get("/admin/room-assignments/template-csv", { responseType: "blob" }),
  uploadAssignments: (formData: FormData) =>
    api.post("/admin/room-assignments/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  // Rooms
  listRooms: () => api.get("/admin/rooms"),
  createRoom: (data: { name: string; capacity: number; time_slot?: string }) =>
    api.post("/admin/rooms", data),
  updateRoom: (id: number, data: Record<string, unknown>) =>
    api.put(`/admin/rooms/${id}`, data),
  deleteRoom: (id: number) => api.delete(`/admin/rooms/${id}`),

  // Audit logs
  getAuditLog: (params?: { action?: string; q?: string; page?: number }) =>
    api.get("/admin/audit-logs", { params }),
  auditLog: (id: number) => api.get(`/admin/audit-logs/${id}`),

  // Users
  getUsers: () => api.get<User[]>("/admin/users"),
  downloadUsersTemplateCsv: () =>
    api.get("/admin/users/template-csv", { responseType: "blob" }),
  bulkImportUsers: (formData: FormData) =>
    api.post<{ message: string; imported: number; created?: number; updated?: number; warnings?: string[] }>(
      "/admin/users/bulk-import",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    ),
  createUser: (data: Partial<User> & { password: string }) =>
    api.post<User>("/admin/users", data),
  updateUser: (id: number, data: Partial<User>) =>
    api.put<User>(`/admin/users/${id}`, data),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
};

export const rubricApi = {
  list: () => api.get<Rubric[]>("/rubrics"),
  get: (id: number) => api.get<Rubric>(`/rubrics/${id}`),
  templates: () => api.get("/rubrics/templates"),
  create: (data: any) => api.post<Rubric>("/rubrics", data),
  update: (id: number, data: any) => api.put<Rubric>(`/rubrics/${id}`, data),
  remove: (id: number) => api.delete(`/rubrics/${id}`),
  fromTemplate: (data: any) => api.post<Rubric>("/rubrics/from-template", data),
  saveCriteria: (rubricId: number, criteria: any[]) =>
    api.post(`/rubrics/${rubricId}/criteria/bulk`, { criteria }),
  approve: (rubricId: number) => api.post<Rubric>(`/rubrics/${rubricId}/approve`),
};

// ─── Revalida School Year / Cycles ────────────────────────────────────────

export interface RevalidaCycle {
  id: number;
  school_year_label: string;
  start_date: string | null;
  end_date: string | null;
  status: "active" | "inactive" | "archived";
  is_active: boolean;
  description?: string | null;
}

export const revalidaApi = {
  list: (params?: { active_only?: boolean }) =>
    api.get<RevalidaCycle[]>("/revalida-cycles", { params }),
  myCycles: () => api.get<RevalidaCycle[]>("/revalida-cycles/my-cycles"),
  checkAccess: (params: { cycle_id?: number; school_year_label?: string }) =>
    api.get<{ authorized: boolean; cycle?: RevalidaCycle; message?: string }>("/revalida-cycles/student/check-access", { params }),
  create: (data: Partial<RevalidaCycle>) =>
    api.post<RevalidaCycle>("/revalida-cycles", data),
  update: (id: number, data: Partial<RevalidaCycle>) =>
    api.put<RevalidaCycle>(`/revalida-cycles/${id}`, data),
  delete: (id: number) => api.delete(`/revalida-cycles/${id}`),
};

// ─── Active Assessment Sessions ───────────────────────────────────────────

export interface ActiveAssessmentSession {
  id: number;
  student_id: number;
  exam_id?: number | null;
  revalida_cycle_id?: number | null;
  session_token: string;
  started_at: string;
  last_activity_at: string;
  ended_at?: string | null;
  status: "ACTIVE" | "COMPLETED" | "EXPIRED" | "TERMINATED" | "RESET_BY_PROCTOR" | "RESET_BY_ADMIN";
  ip_address?: string | null;
  device_info?: string | null;
  termination_reason?: string | null;
  student?: User;
  exam?: Exam;
  revalidaCycle?: RevalidaCycle;
}

export const sessionApi = {
  start: (examId?: number) =>
    api.post<{ message: string; session: ActiveAssessmentSession; is_new_session: boolean }>("/assessment-sessions/start", { exam_id: examId }),
  heartbeat: () =>
    api.post<{ valid: boolean; status: string; session?: ActiveAssessmentSession }>("/assessment-sessions/heartbeat"),
  complete: () =>
    api.post<{ message: string }>("/assessment-sessions/complete"),
  listActive: (params?: { status?: string; school_year_id?: number }) =>
    api.get<ActiveAssessmentSession[]>("/assessment-sessions/active", { params }),
  reset: (id: number, reason?: string) =>
    api.post<{ message: string; session: ActiveAssessmentSession }>(`/assessment-sessions/${id}/reset`, { reason }),
  terminate: (id: number, reason?: string) =>
    api.post<{ message: string; session: ActiveAssessmentSession }>(`/assessment-sessions/${id}/terminate`, { reason }),
};

// ─── Individual Revalida Result & PDF ─────────────────────────────────────

export interface StudentCompetencyResult {
  key: string;
  assessment_cycle?: string;
  category?: string;
  name: string;
  desc: string;
  score: number | null;
  calculated_total?: number | null;
  max_score: number | null;
  percentage?: number | null;
  criteria?: ItemizedCriterionScore[];
  itemized_scoring?: ItemizedScoringPayload | null;
  is_verified: boolean;
  is_released: boolean;
  status: string;
  feedback?: string | null;
}

export interface StudentResultSummary {
  release_revision: string | null;
  student_id: number;
  student_name: string;
  cycle_id: number;
  exam_id: number;
  school_year: string;
  assessment_cycle?: string;
  department?: { id: number; code: string; name: string } | null;
  program?: { id: number; code: string; name: string } | null;
  course?: { id: number; code: string; name: string } | null;
  result_status: "incomplete" | "ready_for_release" | "released";
  is_complete: boolean;
  is_released: boolean;
  overall_score: number | null;
  academic_standing: string | null;
  required_competencies: string[];
  competencies: StudentCompetencyResult[];
  blockers: Array<{ code: string; message: string; competency?: string }>;
  can_download_pdf: boolean;
}

export const resultsApi = {
  getStudentSummary: (studentId: number, cycleId: number, examId: number) =>
    api.get<StudentResultSummary>(`/results/student/${studentId}/summary`, {
      params: { cycle_id: cycleId, exam_id: examId },
    }),
  downloadIndividualPdf: (studentId: number, cycleId: number, examId: number) =>
    api.get(`/results/student/${studentId}/pdf`, {
      params: { cycle_id: cycleId, exam_id: examId },
      responseType: "blob",
    }),
  releaseResults: (studentId: number, cycleId: number, examId: number, revision: string) =>
    api.post<{
      message: string;
      released_count: number;
      already_released: boolean;
      required_competencies: string[];
    }>(`/proctor/students/${studentId}/release`, {
      confirm_release: true,
      release_revision: revision,
      cycle_id: cycleId,
      exam_id: examId,
    }),
};

export interface SystemHealthResponse {
  status: "ready" | "degraded";
  timestamp: string;
  engines: {
    database: string;
    docx_xlsx_parser: string;
    docx_parser: string;
    xlsx_parser: string;
    queue: string;
    worker: string;
    ollama_ai: string;
    programming_sandbox: string;
    database_sandbox: string;
    web_runner: string;
    queue_connection: string;
  };
  grading: {
    pending: number | null;
    failed: number | null;
    heartbeat_age_seconds: number | null;
  };
  features?: {
    web_development?: boolean;
    attendance?: boolean;
    expanded_oversight_authority?: boolean;
  };
}

export const systemApi = {
  getHealth: () => api.get<SystemHealthResponse>("/system/health", { timeout: 18000 }),
};
