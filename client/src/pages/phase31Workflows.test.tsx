import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { describe, expect, it, vi } from "vitest";
import type { Submission, User } from "@/api/services";
import RegisterRedesign from "./RegisterRedesign";
import ResetPassword, { parseResetTokenFromSearch } from "./ResetPassword";
import { APPROVED_COMPETENCIES, buildExamCreatePayload } from "./admin/Exams";
import { computeOverviewMetrics, fetchOverviewResources } from "./faculty/Overview";
import { executeBulkUserImport } from "./admin/Users";
import {
  getReleasedScore,
  isSubmissionOfficiallyReleased,
} from "./student/Tracking";
import { getVisibleRubricSkillTabs } from "./faculty/Rubrics";
import {
  formatEvaluatorRole,
  resolveReviewPermissions,
} from "./faculty/Review";
import { buildStudentSubmissionNotification } from "@/components/saras/NotificationDropdown";
import {
  normalizeRoleAlias,
  resolveEffectiveCapability,
} from "@/contexts/AuthContext";
import AppShell from "@/components/saras/AppShell";

const mockAuthState = vi.hoisted(() => ({
  user: null as User | null,
  logout: vi.fn(),
  hasRole: vi.fn(),
  can: vi.fn(),
}));

const mockSchoolYearState = vi.hoisted(() => ({
  cycles: [{ id: 1, school_year_label: "2026-2027", is_active: true }],
  selectedCycle: { id: 1, school_year_label: "2026-2027", is_active: true },
  selectCycle: vi.fn(),
  isLoading: false,
}));

vi.mock("@/contexts/AuthContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/contexts/AuthContext")>();
  return {
    ...actual,
    useAuth: () => ({
      user: mockAuthState.user,
      token: mockAuthState.user ? "test-jwt" : null,
      isLoading: false,
      isAuthenticated: Boolean(mockAuthState.user),
      login: vi.fn(),
      logout: mockAuthState.logout,
      hasRole: mockAuthState.hasRole,
      can: (cap: any) => actual.resolveEffectiveCapability(mockAuthState.user, cap),
    }),
  };
});

vi.mock("@/contexts/SchoolYearContext", () => ({
  useSchoolYear: () => mockSchoolYearState,
}));

describe("Phase 3.1 Frontend Security & Core Workflow Regression Suite", () => {
  it("renders Student Registration with required full-name roster verification field", () => {
    const html = renderToStaticMarkup(
      <Router ssrPath="/register">
        <RegisterRedesign />
      </Router>
    );

    expect(html).toContain('name="student_id"');
    expect(html).toContain('name="full_name"');
    expect(html).toContain("Full Name (as listed on the exam roster)");
    expect(html).toContain("Verify Roster Record");
  });

  it("parses password recovery token from query string and rejects missing tokens", () => {
    expect(parseResetTokenFromSearch("?token=synthetic-token-123")).toBe(
      "synthetic-token-123"
    );
    expect(parseResetTokenFromSearch("token=synthetic-token-456&foo=bar")).toBe(
      "synthetic-token-456"
    );
    expect(parseResetTokenFromSearch("")).toBe("");

    const validHtml = renderToStaticMarkup(
      <Router ssrPath="/reset-password" ssrSearch="token=synthetic-valid-token">
        <ResetPassword />
      </Router>
    );
    expect(validHtml).toContain("Set a new password");
    expect(validHtml).toContain('minLength="8"');
    expect(validHtml).not.toContain("Invalid reset link");

    const invalidHtml = renderToStaticMarkup(
      <Router ssrPath="/reset-password" ssrSearch="">
        <ResetPassword />
      </Router>
    );
    expect(invalidHtml).toContain("Invalid reset link");
  });

  it("builds examination creation payloads with string year_level and only approved 4 competencies", () => {
    const competencyKeys = APPROVED_COMPETENCIES.map((c) => c.key);
    expect(competencyKeys).toEqual([
      "word",
      "spreadsheet",
      "database",
      "programming",
    ]);
    expect(competencyKeys).not.toContain("web_development");

    const payload = buildExamCreatePayload(
      {
        name: "Synthetic CCIS Practical Revalida",
        code: "rev-2026-y4",
        year_level: "4th Year",
        date: "2026-12-15",
        time_limit: 180,
        instructions: "Complete all approved practical tasks.",
        department_id: "1",
        program_id: "2",
        course_id: "3",
        selectedSkills: ["word", "spreadsheet", "database", "programming"],
        programmingLanguage: "python",
      },
      7
    );

    expect(typeof payload.year_level).toBe("string");
    expect(payload.year_level).toBe("4th Year");
    expect(payload.code).toBe("REV-2026-Y4");
    expect(payload.revalida_cycle_id).toBe(7);
    expect(payload.department_id).toBe(1);
    expect(payload.program_id).toBe(2);
    expect(payload.course_id).toBe(3);
    expect(payload.required_skills_count).toBe(4);
    expect(payload.skills).toEqual([
      { skill_type: "word", enabled: true },
      { skill_type: "spreadsheet", enabled: true },
      { skill_type: "database", enabled: true },
      { skill_type: "programming", enabled: true, programming_language: "python" },
    ]);
  });

  it("prevents Dean/Program Chair dashboard from calling active-sessions API and maps kpis.total accurately", async () => {
    const listActiveSessions = vi.fn().mockRejectedValue({ response: { status: 403 } });
    const getReviewQueue = vi.fn().mockResolvedValue({
      data: [
        { id: 1, status: "provisional" },
        { id: 2, status: "graded" },
      ],
    });
    const listExams = vi.fn().mockResolvedValue({ data: [{ id: 10, revalida_cycle_id: 1 }] });

    const [, , sessionsRes] = await fetchOverviewResources({
      cycleId: 1,
      canMonitorSessions: false,
      getReviewQueue: getReviewQueue as any,
      listExams: listExams as any,
      listActiveSessions: listActiveSessions as any,
    });

    expect(listActiveSessions).not.toHaveBeenCalled();
    expect(sessionsRes.data).toEqual([]);

    const metrics = computeOverviewMetrics(
      { total: 18, graded: 6, avg_score: 84.5 },
      [
        { status: "provisional" },
        { status: "submitted" },
        { status: "graded" },
        { status: "confirmed" },
      ]
    );

    expect(metrics.total).toBe(18);
    expect(metrics.graded).toBe(6);
    expect(metrics.pending).toBe(2);
    expect(metrics.avg).toBe("84.5");
    expect(metrics.progressPct).toBe(33);
  });

  it("surfaces real server error on bulk user import failure without fabricating local accounts", async () => {
    const fakeCsv = new File(
      ["student_id,name,email,role,password\nFIX-1,Test User,test@example.test,student,StrongPass8!"],
      "users.csv",
      { type: "text/csv" }
    );
    const failingImport = vi.fn().mockRejectedValue({
      response: { data: { error: "CSV contains an unauthorized role." } },
    });

    const result = await executeBulkUserImport(fakeCsv, failingImport as any);
    expect(result).toEqual({
      ok: false,
      error: "CSV contains an unauthorized role.",
    });

    const invalidExt = new File(["not-a-csv"], "accounts.txt", { type: "text/plain" });
    const extResult = await executeBulkUserImport(invalidExt, failingImport as any);
    expect(extResult.ok).toBe(false);
  });

  it("hides unreleased academic scores in submission tracking and student notifications", () => {
    const confirmedUnreleased: Partial<Submission> = {
      id: 42,
      skill_area: "database",
      status: "graded",
      is_officially_released: false,
      final_score: {
        id: 9,
        submission_id: 42,
        awarded_points: 18,
        max_points: 20,
        rubric_score: 18,
        ai_score: 17,
        faculty_score: 18,
        final_score: 18,
        faculty_feedback: "Internal draft feedback",
        status: "confirmed",
        confirmed_at: "2026-12-10T01:00:00Z",
        is_released: false,
      },
      exam: { id: 1, name: "Synthetic Exam" } as any,
    };

    expect(isSubmissionOfficiallyReleased(confirmedUnreleased)).toBe(false);
    expect(getReleasedScore(confirmedUnreleased)).toBeNull();

    const unreleasedNotif = buildStudentSubmissionNotification(
      confirmedUnreleased as Submission
    );
    expect(unreleasedNotif.score).toBeUndefined();
    expect(unreleasedNotif.message).not.toContain("18");
    expect(unreleasedNotif.title).toContain("Awaiting official release");

    const releasedSubmission: Partial<Submission> = {
      ...confirmedUnreleased,
      is_officially_released: true,
      final_score: {
        ...confirmedUnreleased.final_score!,
        is_released: true,
        released_at: "2026-12-10T02:00:00Z",
      },
    };

    expect(isSubmissionOfficiallyReleased(releasedSubmission)).toBe(true);
    expect(getReleasedScore(releasedSubmission)).toBe(18);

    const releasedNotif = buildStudentSubmissionNotification(
      releasedSubmission as Submission
    );
    expect(releasedNotif.score).toBe(18);
    expect(releasedNotif.message).toContain("18/20");
    expect(releasedNotif.message).not.toContain("/100");
  });

  it("enforces capability-driven navigation and least-privilege Dean/Program Chair defaults", () => {
    expect(normalizeRoleAlias("faculty")).toBe("proctor");
    expect(normalizeRoleAlias("edp")).toBe("admin");

    const defaultDean: User = {
      id: 50,
      name: "Synthetic Dean",
      email: "dean.fixture@example.test",
      role: "dean",
      canonical_role: "dean",
      capabilities: {
        canonical_role: "dean",
        expanded_oversight_authority_enabled: false,
        can_manage_users: false,
        can_manage_exams: false,
        can_manage_rosters: false,
        can_manage_proctors: false,
        can_manage_technical_config: false,
        can_edit_rubrics: false,
        can_approve_rubrics: false,
        can_review_assessments: true,
        can_modify_scores: false,
        can_validate_scores: false,
        can_release_results: false,
        can_run_pipeline: false,
        can_view_analytics: true,
        can_view_audit_logs: true,
        can_monitor_sessions: false,
      },
    };

    expect(resolveEffectiveCapability(defaultDean, "can_validate_scores")).toBe(false);
    expect(resolveEffectiveCapability(defaultDean, "can_modify_scores")).toBe(false);
    expect(resolveEffectiveCapability(defaultDean, "can_release_results")).toBe(false);
    expect(resolveEffectiveCapability(defaultDean, "can_monitor_sessions")).toBe(false);
    expect(resolveEffectiveCapability(defaultDean, "can_view_audit_logs")).toBe(true);

    mockAuthState.user = defaultDean;
    const deanShellHtml = renderToStaticMarkup(
      <Router ssrPath="/proctor/analytics">
        <AppShell title="Academic Oversight">
          <div>Content</div>
        </AppShell>
      </Router>
    );
    expect(deanShellHtml).toContain("/admin/audit");
    expect(deanShellHtml).toContain("Audit Log");
    expect(deanShellHtml).not.toContain("/admin/users");
    expect(deanShellHtml).not.toContain("Web PHP Runner");

    mockAuthState.user = {
      id: 51,
      name: "Synthetic Proctor",
      email: "proctor.fixture@example.test",
      role: "proctor",
    };
    const proctorShellHtml = renderToStaticMarkup(
      <Router ssrPath="/proctor">
        <AppShell title="Proctor Overview">
          <div>Content</div>
        </AppShell>
      </Router>
    );
    expect(proctorShellHtml).toContain("/proctor/roster");
    expect(proctorShellHtml).toContain("/proctor/rubrics");
    expect(proctorShellHtml).not.toContain("/admin/audit");
    expect(proctorShellHtml).not.toContain("/admin/users");
  });

  it("gates academic review and rubric controls strictly on server capabilities and hides out-of-scope Web Dev tabs", () => {
    const readOnlyPerms = resolveReviewPermissions(
      () => false,
      false
    );
    expect(readOnlyPerms.canEditScoringForm).toBe(false);
    expect(readOnlyPerms.canValidateScores).toBe(false);
    expect(readOnlyPerms.canModifyScores).toBe(false);
    expect(readOnlyPerms.canReleaseResults).toBe(false);
    expect(readOnlyPerms.canRunPipeline).toBe(false);

    const modifyOnlyPerms = resolveReviewPermissions(
      (cap) => cap === "can_modify_scores",
      false
    );
    expect(modifyOnlyPerms.canModifyScores).toBe(true);
    expect(modifyOnlyPerms.canValidateScores).toBe(false);
    expect(modifyOnlyPerms.canReleaseResults).toBe(false);
    expect(modifyOnlyPerms.canEditScoringForm).toBe(true);

    const releasedLockedPerms = resolveReviewPermissions(
      () => true,
      true
    );
    expect(releasedLockedPerms.canEditScoringForm).toBe(false);

    expect(formatEvaluatorRole("dean")).toBe("College Dean");
    expect(formatEvaluatorRole("program_chair")).toBe("Program Chair");
    expect(formatEvaluatorRole("proctor")).toBe("Proctor Evaluator");

    const standardTabs = getVisibleRubricSkillTabs(
      { skills: [{ skill_type: "word", enabled: true }] },
      { criteria: [] }
    );
    expect(standardTabs.map((t) => t.id)).not.toContain("web_development");

    const legacyTabs = getVisibleRubricSkillTabs(
      { skills: [{ skill_type: "web_development", enabled: true }] },
      { criteria: [] }
    );
    expect(legacyTabs.map((t) => t.id)).toContain("web_development");
  });
});
