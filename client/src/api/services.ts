/**
 * SARAS API Service Functions
 * Typed wrappers around all backend API endpoints.
 */

import api from "./client";

// ─── Types ────────────────────────────────────────────────────────────────

export interface User {
  id: number;
  name: string;
  email: string;
  role: "student" | "faculty" | "admin";
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Exam {
  id: number;
  name: string;
  code: string;
  year_level: string | null;
  date: string | null;
  deadline: string | null;
  status: "draft" | "active" | "closed" | "archived";
  skills: ExamSkill[];
}

export interface ExamSkill {
  id: number;
  exam_id: number;
  skill_type: "word" | "spreadsheet" | "programming" | "database";
  task_description: string | null;
  enabled: boolean;
}

export interface Submission {
  id: number;
  student_id: number;
  exam_id: number;
  skill_area: "word" | "spreadsheet" | "programming" | "database";
  status: string;
  submitted_at: string | null;
  student?: User;
  exam?: Exam;
  files?: SubmissionFile[];
  ai_assessment?: AiAssessment;
  final_score?: FinalScore;
  deterministic_checks?: DeterministicCheck[];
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

export interface AiAssessment {
  id: number;
  submission_id: number;
  model_used: string;
  score: number;
  confidence: number;
  feedback: string;
  rubric_breakdown: Record<string, number> | null;
  assessed_at: string;
}

export interface FinalScore {
  id: number;
  submission_id: number;
  rubric_score: number | null;
  ai_score: number | null;
  faculty_score: number | null;
  final_score: number | null;
  faculty_feedback: string | null;
  status: "provisional" | "confirmed" | "overridden";
  confirmed_at: string | null;
}

export interface RoomAssignment {
  id: number;
  student_id: string;
  student_name: string;
  section: string | null;
  attendance_status?: "pending" | "present" | "absent";
  seat_number?: string | null;
  room?: { id: number; name: string; time_slot: string | null };
  instructor?: { id: number; name: string };
  time_slot: string | null;
  date: string | null;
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
  lookupStudent: (studentId: string) =>
    api.post("/auth/register/lookup", { student_id: studentId }),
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
  login: (email: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { email, password }),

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
  create: (formData: FormData) =>
    api.post<Submission>("/submissions", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  update: (id: number, data: Partial<Submission>) =>
    api.put<Submission>(`/submissions/${id}`, data),
  delete: (id: number) => api.delete(`/submissions/${id}`),
  files: (id: number) => api.get<SubmissionFile[]>(`/submissions/${id}/files`),
  downloadFile: (id: number, fileId: number) =>
    api.get(`/submissions/${id}/files/${fileId}`, { responseType: "blob" }),
  downloadPdf: (id: number) =>
    api.get(`/submissions/${id}/export-pdf`, { responseType: "blob" }),
};

// ─── Grading ──────────────────────────────────────────────────────────────

export const gradingApi = {
  runChecks: (id: number) => api.post(`/submissions/${id}/run-checks`),
  getChecks: (id: number) =>
    api.get<DeterministicCheck[]>(`/submissions/${id}/checks`),
  runAiAssessment: (id: number) =>
    api.post<AiAssessment>(`/submissions/${id}/run-ai-assessment`),
  getAiAssessment: (id: number) =>
    api.get<AiAssessment>(`/submissions/${id}/ai-assessment`),
  startGrading: (id: number) => api.post(`/submissions/${id}/grade`),
  gradingStatus: (id: number) => api.get(`/submissions/${id}/grading-status`),
  confirmScore: (
    id: number,
    data: { faculty_score?: number; feedback?: string }
  ) => api.post(`/faculty/submissions/${id}/review`, data),
  getStatus: (id: number) => api.get(`/submissions/${id}/grading-status`),
};

// ─── Faculty ──────────────────────────────────────────────────────────────

export const facultyApi = {
  reviewQueue: () => api.get<Submission[]>("/faculty/review-queue"),
  dashboard: () => api.get("/faculty/dashboard"),
  getReview: (id: number) =>
    api.get<Submission>(`/faculty/submissions/${id}/review`),
  submitReview: (
    id: number,
    data: { faculty_score: number; feedback: string }
  ) => api.post(`/faculty/submissions/${id}/review`, data),
  updateReview: (
    id: number,
    data: { faculty_score?: number; faculty_feedback?: string }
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

export const analyticsApi = {
  examOverview: (id: number) => api.get(`/analytics/exam/${id}/overview`),
  bySkill: (id: number) => api.get(`/analytics/exam/${id}/by-skill`),
  bySection: (id: number) => api.get(`/analytics/exam/${id}/by-section`),
  studentHistory: (id: number) => api.get(`/analytics/student/${id}/history`),
  export: (params?: Record<string, string>) =>
    api.get("/analytics/export", { params, responseType: "blob" }),
  exportRosterPdf: (id: number) =>
    api.get(`/analytics/exam/${id}/export-roster-pdf`, { responseType: "blob" }),
};

// ─── Admin ────────────────────────────────────────────────────────────────

export const adminApi = {
  // Room assignments
  listAssignments: () => api.get<RoomAssignment[]>("/admin/room-assignments"),
  getAssignment: (id: number) =>
    api.get<RoomAssignment>(`/admin/room-assignments/${id}`),
  lookupAssignment: (studentId: string) =>
    api.get<RoomAssignment>(`/admin/room-assignments/lookup/${studentId}`),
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
  getAuditLog: () => api.get("/admin/audit-logs"),
  auditLog: (id: number) => api.get(`/admin/audit-logs/${id}`),

  // Users
  getUsers: () => api.get<User[]>("/admin/users"),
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
};
