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
  Loader2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Clock,
} from "lucide-react";
import SkillIcon from "@/components/saras/SkillIcon";
import { Link } from "wouter";
import { getVerifiedItemizedScores } from "@/lib/itemizedScores";

interface SubmissionDetail extends Submission {
  final_score?: FinalScore;
  ai_assessment?: AiAssessment;
  deterministic_checks?: DeterministicCheck[];
}

function getCompetencyStanding(fs?: FinalScore): {
  label: string;
  textCls: string;
} {
  if (!fs) {
    return { label: "Awaiting evaluation", textCls: "text-[#667085]" };
  }
  const isConfirmed =
    (fs.status === "confirmed" || fs.status === "overridden") &&
    Boolean(fs.confirmed_at);
  if (isConfirmed && fs.is_released) {
    return { label: "Proctor-confirmed & released", textCls: "text-[#0A6B0A]" };
  }
  if (isConfirmed) {
    return { label: "Proctor-confirmed (pending release)", textCls: "text-[#2A4AA8]" };
  }
  return { label: "Pending Proctor review", textCls: "text-[#B45309]" };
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
        const { data: subs } = await submissionsApi.list();
        const rawSubs = Array.isArray(subs)
          ? subs
          : subs && Array.isArray((subs as { data?: Submission[] }).data)
          ? (subs as { data: Submission[] }).data
          : [];
        const dbSub = (rawSubs as Submission[]).find(
          (s) => s.skill_area === "database"
        );

        if (!dbSub) {
          setSubmission(null);
          return;
        }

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
          setError("Database grading details could not be loaded. Refresh the page or return to all results.");
        }
      } catch {
        setError("Database results could not be loaded. Refresh the page or return to all results.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const fs = submission?.final_score;
  const ai = submission?.ai_assessment;
  const checks = submission?.deterministic_checks ?? [];
  const isConfirmed =
    (fs?.status === "confirmed" || fs?.status === "overridden") &&
    Boolean(fs?.confirmed_at);
  const isReleased = isConfirmed && Boolean(fs?.is_released);
  const finalScoreVal =
    isReleased && fs?.final_score != null && !isNaN(Number(fs.final_score))
      ? Number(fs.final_score)
      : null;
  const dbMax =
    fs?.max_points && Number(fs.max_points) > 0 ? Number(fs.max_points) : 100;
  const standingInfo = getCompetencyStanding(fs);
  const itemizedScores = isReleased
    ? getVerifiedItemizedScores(
        fs?.final_score,
        ai?.score,
        ai?.rubric_breakdown,
      )
    : null;
  const proctorRemarks = isReleased
    ? fs?.proctor_feedback?.trim() || fs?.faculty_feedback?.trim() || null
    : null;

  return (
    <AppShell role="student" title="Database Revalida Result">
      <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
        <div>
          <Link
            href="/student/results"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">
            <ArrowLeft size={14} /> Back to All Results
          </Link>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#667085]">
            <Loader2 size={32} className="animate-spin mb-3 text-[#2A4AA8]" />
            <p className="text-sm font-medium">Loading database assessment result...</p>
          </div>
        )}

        {error && !loading && (
          <div className="flex items-center gap-3 rounded-xl border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!loading && !submission && !error && (
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-8 sm:p-12 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 p-2">
              <SkillIcon skill="database" className="h-10 w-10 object-contain" />
            </div>
            <h3 className="font-bold text-[#1D2433]">
              No database submission found
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Upload your SQL file in the submission portal to begin deterministic and Proctor evaluation.
            </p>
            <Link
              href="/student/submit"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E3576] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">
              Go to Submission Portal
            </Link>
          </div>
        )}

        {!loading && submission && (
          <>
            <div
              className={`flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-8 rounded-2xl border p-5 sm:p-7 shadow-sm ${
                isReleased
                  ? "border-[#0A6B0A]/20 bg-[#BFF5D9]/30"
                  : "border-[#E4E7EE] bg-white"
              }`}>
              <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#2A4AA8] bg-white shadow-sm">
                <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#2A4AA8] tabular-nums">
                  {finalScoreVal != null ? finalScoreVal.toFixed(0) : "-"}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-[#667085]">
                  Score
                </span>
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                {fs?.status && (
                  <div className="mb-2 inline-block">
                    <StatusChip status={isReleased ? fs.status : "provisional"} />
                  </div>
                )}
                <h2 className="flex items-center justify-center sm:justify-start gap-2.5 text-lg font-extrabold text-[#1D2433] sm:text-2xl">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1 shadow-xs">
                    <SkillIcon skill="database" className="h-6 w-6 object-contain" />
                  </div>
                  Database Revalida Result
                </h2>
                <p className="mt-1 text-xs text-[#667085] tabular-nums">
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

            <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EE] bg-[#F8FAFC]">
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Released Score</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#2A4AA8] tabular-nums">
                    {finalScoreVal == null ? "Pending release" : finalScoreVal.toFixed(1)}
                    {finalScoreVal != null && (
                      <span className="text-xs font-sans text-[#667085]">
                        {" "}
                        / {dbMax.toFixed(0)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Verification State</div>
                  <div className={`mt-1 text-sm sm:text-base font-extrabold ${standingInfo.textCls}`}>
                    {standingInfo.label}
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">Release Status</div>
                  <div className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-[#344054]">
                    {isReleased ? (
                      <>
                        <ShieldCheck size={15} className="text-[#0A6B0A]" />
                        Released to student
                      </>
                    ) : (
                      <>
                        <Clock size={15} className="text-[#B45309]" />
                        Awaiting official release
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs sm:p-6" aria-labelledby="database-itemized-heading">
              <h3 id="database-itemized-heading" className="text-sm font-bold text-[#1D2433] sm:text-base">
                Criteria and itemized points
              </h3>
              <p className="mt-1 text-xs text-[#667085]">
                Recorded criterion points appear once your Proctor confirms and officially releases the result.
              </p>
              {itemizedScores ? (
                <div className="mt-4">
                  <dl className="divide-y divide-[#E4E7EE] border-y border-[#E4E7EE]">
                    {itemizedScores.map(({ criterion, points }) => (
                      <div key={criterion} className="flex items-center justify-between gap-4 py-3 text-sm">
                        <dt className="text-[#344054]">{criterion}</dt>
                        <dd className="shrink-0 font-mono font-semibold tabular-nums text-[#1D2433]">{points.toFixed(1)} pts</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex items-center justify-between gap-4 pt-3 text-sm font-bold text-[#1D2433]">
                    <span>Confirmed total</span>
                    <span className="font-mono tabular-nums">{finalScoreVal?.toFixed(1)} / {dbMax.toFixed(0)} pts</span>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#667085]">
                  {isReleased
                    ? "Itemized criterion points are unavailable for this submission."
                    : "Itemized criterion points remain hidden until the evaluation is confirmed and released by your Proctor."}
                </p>
              )}
            </section>

            {proctorRemarks && (
              <div className="rounded-2xl border border-[#2A4AA8]/20 bg-white p-5 sm:p-6 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1D2433]">
                  <ShieldCheck size={16} className="text-[#2A4AA8]" />
                  <span>Proctor Evaluator Remarks</span>
                </div>
                <blockquote className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-xs sm:text-sm leading-relaxed text-[#1D2433]">
                  {proctorRemarks}
                </blockquote>
              </div>
            )}

            {checks.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
                <button
                  onClick={() => setOpenAccordion((v) => !v)}
                  className="flex min-h-[48px] w-full items-center justify-between p-4 sm:px-6 sm:py-4 text-left hover:bg-[#F6F7FB] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2A4AA8]">
                  <div className="flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="text-xs sm:text-sm font-bold text-[#1D2433]">
                      Schema &amp; Query Checks
                    </span>
                    <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A]">
                      {checks.filter((c) => c.status === "passed").length} of {checks.length} Passed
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
                  <div className="border-t border-[#E4E7EE] overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-xs font-semibold text-[#667085] uppercase tracking-wider">
                          <th className="px-4 py-3 sm:px-6">Status</th>
                          <th className="px-3 py-3 sm:px-4">Check Type</th>
                          <th className="px-3 py-3 sm:px-4 hidden sm:table-cell">Details</th>
                          <th className="px-4 py-3 sm:px-6 text-right">Points</th>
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
                                : "-"}
                            </td>
                            <td className="px-4 py-3 sm:px-6 text-right font-mono font-bold text-[#1D2433] tabular-nums">
                              {isReleased && check.score != null ? `${check.score}` : "-"}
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
