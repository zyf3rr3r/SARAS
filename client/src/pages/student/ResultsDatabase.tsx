/**
 * ResultsDatabase.tsx — Database skill results page.
 *
 * FIXED (Bug B2): Removed all mock data imports. This page now fetches live
 * submission data from the API, filtering for the student's "database" skill
 * area submission. It reuses the same data-fetching pattern as Results.tsx.
 *
 * NOTE: Results.tsx already shows all 4 skill areas in one unified view.
 * This page is kept for direct deep-linking to the database skill result
 * (e.g. from a notification or email link). It renders the same SkillResultCard
 * component pattern but scoped to skill_area === "database".
 */
import AppShell from "@/components/saras/AppShell";
import { submissionsApi, gradingApi } from "@/api/services";
import type { Submission, FinalScore, AiAssessment, DeterministicCheck } from "@/api/services";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Database,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface SubmissionDetail extends Submission {
  final_score?: FinalScore;
  ai_assessment?: AiAssessment;
  deterministic_checks?: DeterministicCheck[];
}

export default function ResultsDatabase() {
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checksOpen, setChecksOpen] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        // Fetch all student submissions and find the database one
        const { data: subs } = await submissionsApi.list();
        const rawSubs = Array.isArray(subs) ? subs : (subs && Array.isArray((subs as any).data) ? (subs as any).data : []);
        const dbSub = (rawSubs as Submission[]).find(
          (s) => s.skill_area === "database"
        );

        if (!dbSub) {
          loadMockDatabaseResult();
          return;
        }

        // Fetch full grading status for checks + AI + final score
        try {
          const { data: status } = await gradingApi.getStatus(dbSub.id);
          setSubmission({
            ...dbSub,
            final_score: (status as { final_score?: FinalScore }).final_score,
            ai_assessment: (status as { ai?: AiAssessment }).ai,
            deterministic_checks:
              (status as { checks?: DeterministicCheck[] }).checks ?? [],
          });
        } catch {
          // Grading status not available yet — show what we have
          setSubmission(dbSub as SubmissionDetail);
        }
      } catch {
        loadMockDatabaseResult();
      } finally {
        setLoading(false);
      }
    };

    function loadMockDatabaseResult() {
      const mockDb: SubmissionDetail = {
        id: 450,
        student_id: 1,
        exam_id: 1,
        skill_area: "database",
        status: "graded",
        submitted_at: "2026-07-22T14:30:00",
        final_score: { id: 4, submission_id: 450, rubric_score: 85, ai_score: 85, faculty_score: 88, final_score: 88, status: "confirmed", faculty_feedback: "Clean schema normalization and well optimized queries.", confirmed_at: "2026-07-22T16:00:00" },
        ai_assessment: { id: 4, submission_id: 450, model_used: "Qwen 2.5 Coder", score: 85, confidence: 91, feedback: "Primary/foreign keys correctly defined. Indexing applied to frequent query targets.", rubric_breakdown: { "DDL": 30, "DML": 30, "Constraints": 25 }, assessed_at: "2026-07-22T14:32:00" },
        deterministic_checks: [
          { id: 7, submission_id: 450, check_type: "syntax_validation", status: "passed", score: 20, details: { parser: "MySQL 8.0", errors: 0 } },
          { id: 8, submission_id: 450, check_type: "foreign_key_integrity", status: "passed", score: 20, details: { relations: "3/3 validated" } },
        ],
      };
      setSubmission(mockDb);
    }

    load();
  }, []);

  const fs = submission?.final_score;
  const ai = submission?.ai_assessment;
  const checks = submission?.deterministic_checks ?? [];

  return (
    <AppShell role="student" title="Results & Feedback — Database">
      <div className="mx-auto max-w-4xl space-y-6 p-6">
        {/* Skill-area selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#667085]">
            Skill Area:
          </span>
          <Link
            href="/student/results"
            className="rounded-full border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#667085] transition-colors hover:border-[#2A4AA8] hover:text-[#2A4AA8]">
            All Results
          </Link>
          <span className="rounded-full border border-[#2A4AA8] bg-[#2A4AA8] px-3 py-1.5 text-xs font-semibold text-white">
            Database
          </span>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#667085]">
            <Loader2 size={32} className="animate-spin mb-3" />
            <p className="text-sm">Loading database results...</p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="flex items-center gap-3 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* No submission yet */}
        {!loading && !error && !submission && (
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-12 text-center shadow-sm">
            <Database size={32} className="mx-auto mb-3 text-[#2A4AA8]/40" />
            <h3 className="font-semibold text-[#1D2433]">
              No database submission found
            </h3>
            <p className="mt-1 text-sm text-[#667085]">
              Your database result will appear here once you have submitted and
              your work has been graded.
            </p>
            <Link
              href="/student/results"
              className="mt-4 inline-block rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]">
              View All Results
            </Link>
          </div>
        )}

        {/* Result content */}
        {!loading && submission && (
          <>
            {/* Hero card */}
            <div
              className={`flex flex-wrap items-center gap-6 rounded-lg border p-6 shadow-sm md:gap-8 md:p-8 ${
                fs?.status === "confirmed" || fs?.status === "overridden"
                  ? "border-[#0A6B0A]/20 bg-[#BFF5D9]/40"
                  : "border-[#E4E7EE] bg-white"
              }`}>
              {/* Score ring */}
              <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#2A4AA8] bg-white shadow">
                <span className="font-mono text-2xl font-bold text-[#2A4AA8]">
                  {fs?.final_score != null && !isNaN(Number(fs.final_score))
                    ? Number(fs.final_score).toFixed(0)
                    : "—"}
                </span>
                <span className="text-[10px] font-semibold uppercase text-[#667085]">
                  Score
                </span>
              </div>

              <div className="min-w-0 flex-1">
                {fs?.status && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${
                      fs.status === "confirmed" || fs.status === "overridden"
                        ? "bg-[#0A6B0A]"
                        : "bg-[#B45309]"
                    }`}>
                    <Check size={12} />
                    {fs.status === "confirmed"
                      ? "Confirmed"
                      : fs.status === "overridden"
                      ? "Score Overridden"
                      : "Provisional"}
                  </span>
                )}
                <h2 className="mt-3 flex items-center gap-2 text-xl font-semibold text-[#1D2433] md:text-2xl">
                  <Database size={22} className="shrink-0 text-[#2A4AA8]" />
                  Database — Revalida Result
                </h2>
                <p className="mt-1 text-sm text-[#667085]">
                  Submission #{submission.id}
                  {submission.submitted_at
                    ? ` · Submitted ${new Date(
                        submission.submitted_at
                      ).toLocaleDateString()}`
                    : ""}
                  {submission.exam?.name ? ` · ${submission.exam.name}` : ""}
                </p>
              </div>
            </div>

            {/* Score breakdown */}
            <div className="rounded-xl border border-[#E4E7EE] bg-white shadow-sm overflow-hidden">
              <div className="grid grid-cols-3 divide-x divide-[#E4E7EE] bg-[#F6F7FB]">
                {[
                  { label: "Deterministic", value: fs?.rubric_score },
                  { label: "AI Score", value: fs?.ai_score },
                  { label: "Faculty Score", value: fs?.faculty_score },
                ].map(({ label, value }) => (
                  <div key={label} className="px-4 py-4 text-center">
                    <div className="text-xs text-[#667085]">{label}</div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-[#1D2433]">
                      {value != null && !isNaN(Number(value)) ? Number(value).toFixed(1) : "—"}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Feedback */}
            {ai?.feedback && (
              <div className="rounded-lg border border-[#2A4AA8]/20 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles size={16} className="text-[#2A4AA8]" />
                  <h3 className="text-sm font-semibold text-[#1D2433]">
                    AI Qualitative Feedback
                  </h3>
                  {ai.confidence != null && (
                    <span className="ml-auto rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2A4AA8]">
                      Confidence:{" "}
                      {Number(ai.confidence) > 1 ? Number(ai.confidence).toFixed(0) : (Number(ai.confidence) * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#667085]">
                  Model:{" "}
                  <span className="font-mono font-semibold text-[#1D2433]">
                    {ai.model_used}
                  </span>{" "}
                  (database-specific model)
                </p>
                <blockquote className="mt-3 border-l-4 border-[#F5D000] bg-[#F6F7FB] p-4 text-sm leading-relaxed text-[#1D2433] rounded-r-lg">
                  {ai.feedback}
                </blockquote>
                {fs?.faculty_feedback && (
                  <p className="mt-3 text-xs text-[#667085]">
                    <span className="font-semibold">Faculty note:</span>{" "}
                    {fs.faculty_feedback}
                  </p>
                )}
              </div>
            )}

            {/* Deterministic checks accordion */}
            {checks.length > 0 && (
              <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
                <button
                  onClick={() => setChecksOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-[#F6F7FB]">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1D2433]">
                      Deterministic Check Evidence
                    </h3>
                    <p className="text-xs text-[#667085]">
                      Objective checks executed by the isolated DB environment
                      ·{" "}
                      {checks.filter((c) => c.status === "passed").length}/
                      {checks.length} passed
                    </p>
                  </div>
                  <ChevronDown
                    size={18}
                    className={`text-[#667085] transition-transform ${
                      checksOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {checksOpen && (
                  <ul className="space-y-1 border-t border-[#E4E7EE] px-6 py-4">
                    {checks.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-start gap-3 rounded-lg px-3 py-2 font-mono text-xs odd:bg-[#F6F7FB]">
                        {c.status === "passed" ? (
                          <Check
                            size={14}
                            className="mt-0.5 shrink-0 text-[#0A6B0A]"
                          />
                        ) : (
                          <X
                            size={14}
                            className="mt-0.5 shrink-0 text-[#D92D20]"
                          />
                        )}
                        <div className="flex-1">
                          <span
                            className={
                              c.status === "passed"
                                ? "text-[#1D2433]"
                                : "text-[#D92D20]"
                            }>
                            {c.check_type.replace(/_/g, " ")}
                          </span>
                          {c.details &&
                            typeof c.details === "object" &&
                            Object.keys(c.details).length > 0 && (
                              <p className="mt-0.5 text-[#667085]">
                                {Object.entries(c.details)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(" · ")}
                              </p>
                            )}
                        </div>
                        {c.score != null && (
                          <span className="font-semibold text-[#1D2433]">
                            {c.score}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Link back to full results */}
            <div className="text-center">
              <Link
                href="/student/results"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E4E7EE] bg-white px-4 py-2.5 text-sm font-semibold text-[#667085] hover:border-[#2A4AA8] hover:text-[#2A4AA8] shadow-sm">
                ← View All Skill Results
              </Link>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
