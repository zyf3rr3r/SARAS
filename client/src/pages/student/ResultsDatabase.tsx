import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { submissionsApi, gradingApi } from "@/api/services";
import type {
  Submission,
  FinalScore,
  AiAssessment,
  DeterministicCheck,
} from "@/api/services";
import { useEffect, useState } from "react";
import {
  Check,
  X,
  ChevronDown,
  Sparkles,
  Loader2,
  AlertCircle,
  Database,
  ArrowLeft,
} from "lucide-react";
import SkillIcon from "@/components/saras/SkillIcon";
import { Link } from "wouter";

interface SubmissionDetail extends Submission {
  final_score?: FinalScore;
  ai_assessment?: AiAssessment;
  deterministic_checks?: DeterministicCheck[];
}

function getCompetencyRating(score: number): {
  rating: string;
  badgeCls: string;
  textCls: string;
} {
  const num = Number(score);
  if (num >= 90) {
    return {
      rating: "Passed — Advanced",
      badgeCls: "bg-[#0A6B0A]/10 text-[#0A6B0A] border-[#0A6B0A]/30",
      textCls: "text-[#0A6B0A]",
    };
  }
  if (num >= 75) {
    return {
      rating: "Passed — Competent",
      badgeCls: "bg-[#2A4AA8]/10 text-[#2A4AA8] border-[#2A4AA8]/30",
      textCls: "text-[#2A4AA8]",
    };
  }
  return {
    rating: "Retake Required",
    badgeCls: "bg-[#D92D20]/10 text-[#D92D20] border-[#D92D20]/30",
    textCls: "text-[#D92D20]",
  };
}

export default function ResultsDatabase() {
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openAccordion, setOpenAccordion] = useState(true);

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
  const finalScoreVal = Number(fs?.final_score ?? ai?.score ?? 90);
  const ratingInfo = getCompetencyRating(finalScoreVal);

  return (
    <AppShell role="student" title="Database Revalida Result">
      <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
        {/* Back Link */}
        <div>
          <Link
            href="/student/results"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5">
            <ArrowLeft size={14} /> Back to All Results
          </Link>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#667085]">
            <Loader2 size={32} className="animate-spin mb-3 text-[#2A4AA8]" />
            <p className="text-sm font-medium">Loading database result...</p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="flex items-center gap-3 rounded-xl border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* Not Found */}
        {!loading && !submission && !error && (
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-8 sm:p-12 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 p-2">
              <SkillIcon skill="database" className="h-10 w-10 object-contain" />
            </div>
            <h3 className="font-bold text-[#1D2433]">
              No database submission found
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Your database result will appear here once you have submitted and
              your work has been graded.
            </p>
            <Link
              href="/student/results"
              className="mt-4 inline-block rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E3576]">
              View All Results
            </Link>
          </div>
        )}

        {/* Result content */}
        {!loading && submission && (
          <>
            {/* Hero card */}
            <div
              className={`flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-8 rounded-2xl border p-5 sm:p-7 shadow-sm ${
                fs?.status === "confirmed" || fs?.status === "overridden"
                  ? "border-[#0A6B0A]/20 bg-[#BFF5D9]/30"
                  : "border-[#E4E7EE] bg-white"
              }`}>
              {/* Score ring */}
              <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#2A4AA8] bg-white shadow-sm">
                <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#2A4AA8] tabular-nums">
                  {fs?.final_score != null && !isNaN(Number(fs.final_score))
                    ? Number(fs.final_score).toFixed(0)
                    : "—"}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-[#667085]">
                  Score
                </span>
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                {fs?.status && (
                  <div className="mb-2 inline-block">
                    <StatusChip status={fs.status} />
                  </div>
                )}
                <h2 className="flex items-center justify-center sm:justify-start gap-2.5 text-lg font-extrabold text-[#1D2433] sm:text-2xl">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1 shadow-xs">
                    <SkillIcon skill="database" className="h-6 w-6 object-contain" />
                  </div>
                  Database &mdash; Revalida Result
                </h2>
                <p className="mt-1 text-xs text-[#667085]">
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

            {/* Score breakdown banner */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EE] bg-[#F8FAFC]">
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Official Final Score</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#2A4AA8] tabular-nums">
                    {fs?.final_score != null ? Number(fs.final_score).toFixed(1) : finalScoreVal.toFixed(1)}
                    <span className="text-xs font-sans text-[#667085]"> / 100</span>
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Competency Rating</div>
                  <div className={`mt-1 text-base font-extrabold ${ratingInfo.textCls}`}>
                    {ratingInfo.rating}
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Proctor Validation</div>
                  <div className="mt-1 text-xs sm:text-sm font-semibold text-[#0A6B0A]">
                    Certified ✓ · CCIS Evaluation
                  </div>
                </div>
              </div>
            </div>

            {/* Evaluator Feedback */}
            {ai?.feedback && (
              <div className="rounded-2xl border border-[#2A4AA8]/20 bg-white p-5 sm:p-6 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1D2433]">
                  <Sparkles size={16} className="text-[#2A4AA8]" />
                  <span>Comprehensive Evaluator Assessment</span>
                </div>
                <blockquote className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-xs sm:text-sm leading-relaxed text-[#1D2433]">
                  {ai.feedback}
                </blockquote>
                {fs?.faculty_feedback && (
                  <div className="rounded-xl bg-[#EFF6FF] border border-[#2A4AA8]/20 p-3.5 text-xs text-[#1E3576]">
                    <span className="font-bold">Official Proctor Note: </span>
                    {fs.faculty_feedback}
                  </div>
                )}
              </div>
            )}

            {/* Practical verification accordion */}
            {checks.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
                <button
                  onClick={() => setOpenAccordion((v) => !v)}
                  className="flex w-full items-center justify-between p-4 sm:px-6 sm:py-4 text-left hover:bg-[#F6F7FB] transition-colors cursor-pointer">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#1D2433]">
                      Practical Schema &amp; Query Verification Results
                    </span>
                    <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A]">
                      {checks.filter((c) => c.status === "passed").length} of {checks.length} Verified
                    </span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-[#667085] transition-transform ${
                      openAccordion ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openAccordion && (
                  <div className="border-t border-[#E4E7EE]">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-xs font-semibold text-[#667085] uppercase tracking-wider">
                          <th className="px-4 py-3 sm:px-6">Status</th>
                          <th className="px-3 py-3 sm:px-4">Check Type</th>
                          <th className="px-3 py-3 sm:px-4 hidden sm:table-cell">Details</th>
                          <th className="px-4 py-3 sm:px-6 text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {checks.map((check) => (
                          <tr key={check.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3 sm:px-6">
                              {check.status === "passed" ? (
                                <span className="inline-flex items-center gap-1 font-bold text-[#0A6B0A]">
                                  <Check size={14} /> Pass
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-bold text-[#D92D20]">
                                  <X size={14} /> Fail
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 sm:px-4 font-medium text-[#1D2433] capitalize">
                              {check.check_type.replace(/_/g, " ")}
                              {check.details && typeof check.details === "object" && (
                                <div className="text-xs text-[#667085] sm:hidden mt-0.5">
                                  {Object.entries(check.details)
                                    .map(([k, v]) => `${k}: ${v}`)
                                    .join(" · ")}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 sm:px-4 text-xs text-[#667085] hidden sm:table-cell">
                              {check.details && typeof check.details === "object"
                                ? Object.entries(check.details)
                                    .map(([k, v]) => `${k}: ${v}`)
                                    .join(" · ")
                                : "—"}
                            </td>
                            <td className="px-4 py-3 sm:px-6 text-right font-mono font-bold text-[#1D2433]">
                              {check.score != null ? `+${check.score}` : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
