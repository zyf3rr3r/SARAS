/**
 * Results.tsx - Student Revalida Assessment Results & Feedback
 */
import AppShell from "@/components/saras/AppShell";
import SkillIcon from "@/components/saras/SkillIcon";
import { submissionsApi, gradingApi, resultsApi, examsApi } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import type {
  Submission,
  FinalScore,
  AiAssessment,
  DeterministicCheck,
  StudentResultSummary,
  StudentCompetencyResult,
} from "@/api/services";
import { useEffect, useState, useMemo } from "react";
import {
  Loader2,
  AlertCircle,
  FileText,
  CheckCircle2,
  XCircle,
  Download,
  CheckCircle,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";
import { deriveItemizedScoring, getVerifiedItemizedScores } from "@/lib/itemizedScores";
import { getAssessmentEvidence } from "@/lib/assessmentEvidence";

const SKILL_LABELS: Record<string, string> = {
  word: "Word Processing",
  spreadsheet: "Spreadsheet Modeling",
  programming: "Programming & Logic",
  database: "Database Design & SQL",
  web_development: "Full-Stack Web Development",
};

function getCompetencyRating(score: number): {
  rating: string;
  badgeCls: string;
  textCls: string;
} {
  void score;
  return {
    rating: "Proctor-confirmed",
    badgeCls: "bg-[#2A4AA8]/10 text-[#2A4AA8] border-[#2A4AA8]/30",
    textCls: "text-[#2A4AA8]",
  };
}

interface SubmissionDetail extends Submission {
  final_score?: FinalScore;
  ai_assessment?: AiAssessment;
  deterministic_checks?: DeterministicCheck[];
  assessmentLoadError?: boolean;
}

function DetailedAssessmentTable({
  sub,
  competencyResult,
  assessmentCycle,
  onDownloadPdf,
  isDownloadingPdf,
}: {
  sub: SubmissionDetail;
  competencyResult?: StudentCompetencyResult;
  assessmentCycle?: string;
  onDownloadPdf: (sub: SubmissionDetail) => void;
  isDownloadingPdf: boolean;
}) {
  const fs = sub.final_score;
  const cycleLabel =
    competencyResult?.assessment_cycle ||
    sub.itemized_scoring?.assessment_cycle ||
    assessmentCycle ||
    "Current Cycle";
  const categoryLabel =
    competencyResult?.category ||
    sub.itemized_scoring?.category ||
    SKILL_LABELS[sub.skill_area] ||
    sub.skill_area;

  const rawCriteria = competencyResult?.criteria?.length
    ? competencyResult.criteria
    : sub.criterion_scores?.length
    ? sub.criterion_scores
    : sub.itemized_scoring?.criteria?.length
    ? sub.itemized_scoring.criteria
    : null;

  const richItemized = useMemo(() => {
    if (rawCriteria && rawCriteria.length > 0) {
      return deriveItemizedScoring(rawCriteria, cycleLabel, categoryLabel);
    }
    const legacy = getVerifiedItemizedScores(
      fs?.final_score,
      sub.ai_assessment?.score,
      sub.ai_assessment?.rubric_breakdown,
    );
    if (legacy && legacy.length > 0) {
      return deriveItemizedScoring(
        legacy.map((row, idx) => ({
          criterion_id: idx + 1,
          assessment_cycle: cycleLabel,
          category: categoryLabel,
          criterion: row.criterion,
          description: "Verified rubric criterion",
          awarded_points: row.points,
          max_points: row.max_points ?? row.points,
          criterion_feedback: row.criterion_feedback ?? null,
        })),
        cycleLabel,
        categoryLabel,
      );
    }
    return null;
  }, [rawCriteria, cycleLabel, categoryLabel, fs?.final_score, sub.ai_assessment]);

  const calculatedTotal =
    richItemized?.calculated_total ??
    (competencyResult?.calculated_total != null
      ? Number(competencyResult.calculated_total)
      : fs?.final_score == null
      ? null
      : Number(fs.final_score));
  const maxPoints =
    richItemized?.max_points && richItemized.max_points > 0
      ? richItemized.max_points
      : fs?.max_points && Number(fs.max_points) > 0
      ? Number(fs.max_points)
      : 100;
  const ratingInfo = getCompetencyRating(calculatedTotal ?? 0);
  const executionChecks = getAssessmentEvidence(sub.deterministic_checks);
  const proctorRemarks = fs?.proctor_feedback?.trim() || fs?.faculty_feedback?.trim();

  const fileName = sub.files?.[0]?.original_name || `Submission_${sub.skill_area}_${sub.id}`;
  const fileSize = sub.files?.[0]?.file_size
    ? `${(sub.files[0].file_size / 1024 / 1024).toFixed(2)} MB`
    : "";

  return (
    <div className="space-y-5">
      {/* 1. SKILL RESULT HEADER BAR */}
      <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Skill Title & Meta */}
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-sm">
              <SkillIcon skill={sub.skill_area} className="h-8 w-8 sm:h-9 sm:w-9 object-contain" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  {SKILL_LABELS[sub.skill_area] ?? sub.skill_area}
                </h3>
                {fs?.confirmed_at && (fs.status === "confirmed" || fs.status === "overridden") && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" /> Proctor confirmed
                  </span>
                )}
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs font-bold text-white">
                  {ratingInfo.rating}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/80">
                <span className="font-semibold text-white">Cycle: {cycleLabel}</span>
                <span>&middot;</span>
                <span>Category: {categoryLabel}</span>
                <span>&middot;</span>
                <span className="font-mono font-medium text-white">{fileName}</span>
                {fileSize && <span>({fileSize})</span>}
              </div>
            </div>
          </div>

          {/* Calculated Total & Action Button */}
          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/15">
            <div className="text-left sm:text-right">
              <div className="text-xs font-semibold text-white/80">Calculated total</div>
              <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
                {calculatedTotal?.toFixed(1) ?? "Pending"}
                <span className="text-xs font-sans font-normal text-white/80"> / {maxPoints.toFixed(1)} pts</span>
              </div>
            </div>

            <button
              onClick={() => onDownloadPdf(sub)}
              disabled={isDownloadingPdf}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isDownloadingPdf ? (
                <Loader2 size={15} className="animate-spin text-[#1E3576]" />
              ) : (
                <Download size={15} />
              )}
              <span>{isDownloadingPdf ? "Preparing PDF..." : "Export Assessment Sheet"}</span>
            </button>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs" aria-labelledby="itemized-score-heading">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E7EE] pb-3">
          <div>
            <h4 id="itemized-score-heading" className="text-sm sm:text-base font-bold text-[#1D2433]">
              Itemized Rubric Scoring
            </h4>
            <p className="mt-1 text-xs text-[#667085]">
              Total scores are derived directly from the evaluated criterion records below.
            </p>
          </div>
          {richItemized && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg border border-[#E4E7EE] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#1D2433]">
                Cycle: {richItemized.assessment_cycle}
              </span>
              <span className="rounded-lg border border-[#E4E7EE] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#1D2433]">
                Category: {richItemized.category}
              </span>
              <span className="font-semibold text-[#2A4AA8] tabular-nums">
                {richItemized.criteria.length} {richItemized.criteria.length === 1 ? "criterion" : "criteria"}
              </span>
            </div>
          )}
        </div>

        {richItemized ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] text-xs font-semibold text-[#667085]">
                  <th className="py-2.5 pr-3">Cycle &amp; Category</th>
                  <th className="py-2.5 px-3">Criterion &amp; Description</th>
                  <th className="py-2.5 px-3 text-right">Awarded / Max</th>
                  <th className="py-2.5 pl-3">Criterion Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EE]">
                {richItemized.criteria.map((item) => (
                  <tr key={item.criterion_id ?? item.criterion} className="align-top">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-[#1D2433]">{item.category}</div>
                      <div className="text-xs text-[#667085]">{item.assessment_cycle}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#1D2433]">{item.criterion}</div>
                      {item.description && (
                        <div className="mt-0.5 text-xs text-[#667085] leading-relaxed">{item.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#1D2433] tabular-nums whitespace-nowrap">
                      {item.awarded_points != null ? item.awarded_points.toFixed(1) : "Pending"}{" "}
                      <span className="font-normal text-[#667085]">/ {item.max_points.toFixed(1)} pts</span>
                    </td>
                    <td className="py-3 pl-3 text-xs text-[#1D2433] leading-relaxed">
                      {item.criterion_feedback || proctorRemarks || "Verified against rubric standard."}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#CBD5E1] bg-[#F8FAFC] font-bold text-[#1D2433]">
                  <td colSpan={2} className="py-3 px-3">
                    Calculated Total (derived from criterion records)
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm text-[#1E3576] tabular-nums whitespace-nowrap">
                    {calculatedTotal?.toFixed(1) ?? "Pending"} / {maxPoints.toFixed(1)} pts
                  </td>
                  <td className="py-3 pl-3 text-xs font-semibold text-[#0A6B0A]">
                    {richItemized.percentage_score != null ? `${richItemized.percentage_score.toFixed(1)}%` : ""}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-[#667085]">
            Itemized criterion points are unavailable for this submission.
          </p>
        )}
      </section>

      <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-6 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3 tabular-nums">
          <div className="flex items-center gap-2">
            <FileText size={17} className="text-[#2A4AA8]" />
            <h4 className="text-sm font-bold text-[#1D2433]">
              Automated Checks &amp; Tests
            </h4>
          </div>
          {!sub.assessmentLoadError && executionChecks.length > 0 && (
            <span className="text-xs font-semibold text-[#667085]">
              {executionChecks.filter((c) => c.status === "passed").length} of {executionChecks.length} passed
            </span>
          )}
        </div>

        {sub.assessmentLoadError ? (
          <p role="alert" className="pt-1 text-sm text-[#B45309]">
            Automated checks could not be loaded. Refresh the page to try again.
          </p>
        ) : executionChecks.length === 0 ? (
          <p role="status" className="pt-1 text-sm text-[#667085]">
            No automated checks have been recorded for this submission.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {executionChecks.map((ec, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 text-xs"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {ec.status === "passed" ? (
                    <CheckCircle2 size={16} className="text-[#0A6B0A] shrink-0 mt-0.5" />
                  ) : ec.status === "failed" ? (
                    <XCircle size={16} className="text-[#D92D20] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={16} className="text-[#B45309] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-[#1D2433] truncate">{ec.label}</div>
                    <div className="text-[#667085] truncate mt-0.5">{ec.detail}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ec.time && (
                    <span className="font-mono text-xs text-[#667085] tabular-nums">
                      {ec.time}
                    </span>
                  )}
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${
                      ec.status === "passed"
                        ? "bg-[#0A6B0A]/10 text-[#0A6B0A]"
                        : ec.status === "failed"
                        ? "bg-[#D92D20]/10 text-[#D92D20]"
                        : "bg-[#FEF3C7] text-[#92400E]"
                    }`}
                  >
                    {ec.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#2A4AA8]/20 bg-[#F8FAFC] p-4 sm:p-5 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1E3576]">
            <ShieldCheck size={16} className="text-[#2A4AA8]" />
            <span>Proctor Remarks</span>
          </div>
          {fs?.confirmed_at && (fs.status === "confirmed" || fs.status === "overridden") && (
            <span className="text-xs font-semibold text-[#0A6B0A]">Confirmed</span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-[#1D2433]">
          {proctorRemarks || "No proctor remarks have been recorded."}
        </p>
      </div>
    </div>
  );
}

export default function Results() {
  const { user } = useAuth();
  const { selectedCycle } = useSchoolYear();
  const [submissions, setSubmissions] = useState<SubmissionDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSkillTab, setSelectedSkillTab] = useState<string>("all");
  const [expandedSubId, setExpandedSubId] = useState<number | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<number | null>(null);
  const [downloadingComprehensivePdf, setDownloadingComprehensivePdf] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summary, setSummary] = useState<StudentResultSummary | null>(null);
  const [scopedExamId, setScopedExamId] = useState<number | null>(null);

  const handleDownloadComprehensivePdf = async () => {
    if (!user?.id || !selectedCycle?.id || !scopedExamId || !summary?.can_download_pdf) return;
    setDownloadingComprehensivePdf(true);
    try {
      const res = await resultsApi.downloadIndividualPdf(user.id, selectedCycle.id, scopedExamId);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `SARAS_Revalida_Result_${user.name.replace(/\s+/g, "_")}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Result PDF downloaded.");
    } catch (err: any) {
      if (err.response?.status === 403) {
        toast.error("Your results have not yet been released by your proctor.");
      } else {
        toast.error("Failed to download PDF. Please try again.");
      }
    } finally {
      setDownloadingComprehensivePdf(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        setSummary(null);
        setScopedExamId(null);

        if (!user?.id || !selectedCycle?.id) {
          setSubmissions([]);
          setLoadError("Select a school year before viewing results.");
          return;
        }

        const [{ data: subs }, { data: exams }] = await Promise.all([
          submissionsApi.list(),
          examsApi.list(),
        ]);
        const rawSubs = Array.isArray(subs)
          ? subs
          : subs && Array.isArray((subs as any).data)
          ? (subs as any).data
          : [];

        const examList = Array.isArray(exams) ? exams : [];
        const scopedExams = examList.filter(
          (exam) => Number(exam.revalida_cycle_id) === Number(selectedCycle.id),
        );
        if (scopedExams.length !== 1) {
          setSubmissions([]);
          setLoadError(
            scopedExams.length === 0
              ? "No exam found for the selected school year."
              : "Multiple exams found for this school year. Please contact your proctor.",
          );
          return;
        }

        const examId = scopedExams[0].id;
        setScopedExamId(examId);
        const exactSubmissions = (rawSubs as Submission[]).filter(
          (submission) => Number(submission.exam_id) === Number(examId),
        );

        const detailed = await Promise.all(
          exactSubmissions.map(async (sub: Submission) => {
            try {
              const { data: status } = await gradingApi.getStatus(sub.id);
              return {
                ...sub,
                final_score: (status as { final_score?: FinalScore }).final_score,
                ai_assessment: (status as { ai?: AiAssessment }).ai,
                deterministic_checks:
                  (status as { checks?: DeterministicCheck[] }).checks ?? [],
              };
            } catch {
              return { ...sub, assessmentLoadError: true } as SubmissionDetail;
            }
          }),
        );

        if (detailed.length > 0) {
          setSubmissions(detailed);
          setExpandedSubId(detailed[0].id);
        } else {
          setSubmissions([]);
        }

        const { data: resultSummary } = await resultsApi.getStudentSummary(
          user.id,
          selectedCycle.id,
          examId,
        );
        setSummary(resultSummary);
      } catch {
        setLoadError("Could not load your results. Please check your connection.");
        setSubmissions([]);
        setSummary(null);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user?.id, selectedCycle?.id]);

  useEffect(() => {
    if (submissions.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const skillParam = params.get("skill");
    const idParam = params.get("id");

    if (
      skillParam &&
      ["word", "spreadsheet", "programming", "database", "web_development"].includes(skillParam)
    ) {
      setSelectedSkillTab(skillParam);
      const match = submissions.find((s) => s.skill_area === skillParam);
      if (match) setExpandedSubId(match.id);
    } else if (idParam) {
      const match = submissions.find((s) => s.id === Number(idParam));
      if (match) {
        setExpandedSubId(match.id);
        setSelectedSkillTab(match.skill_area);
      }
    }
  }, [submissions]);

  const handleDownloadPdf = async (sub: SubmissionDetail) => {
    setDownloadingPdfId(sub.id);
    try {
      const res = await submissionsApi.downloadPdf(sub.id);
      const filename = `SMCC_Revalida_Assessment_${sub.skill_area}_${sub.id}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success(
        `Result sheet for ${SKILL_LABELS[sub.skill_area] || sub.skill_area} downloaded.`,
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to download PDF sheet.");
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const assessmentButtons = useMemo(() => {
    const required = new Set(summary?.required_competencies ?? []);
    return [
      { key: "word", label: "Word Processing", subLabel: "Document Standards", icon: <SkillIcon skill="word" className="h-5 w-5 object-contain" /> },
      { key: "spreadsheet", label: "Spreadsheet Modeling", subLabel: "Dynamic Formulas", icon: <SkillIcon skill="spreadsheet" className="h-5 w-5 object-contain" /> },
      { key: "database", label: "Database Design & SQL", subLabel: "Schema & Queries", icon: <SkillIcon skill="database" className="h-5 w-5 object-contain" /> },
      { key: "programming", label: "Programming & Logic", subLabel: "Code & Test Cases", icon: <SkillIcon skill="programming" className="h-5 w-5 object-contain" /> },
      { key: "web_development", label: "Web Development", subLabel: "Project Files", icon: <SkillIcon skill="web_development" className="h-5 w-5 object-contain" /> },
    ]
      .filter((btn) => required.has(btn.key))
      .map((btn) => {
        const sub = submissions.find((s) => s.skill_area === btn.key);
        const releasedCompetency = summary?.competencies.find((item) => item.key === btn.key);
        const score =
          summary?.is_released && releasedCompetency?.score != null
            ? Number(releasedCompetency.score)
            : null;
        const rating = score != null ? getCompetencyRating(score) : null;
        return {
          ...btn,
          sub,
          score,
          rating,
        };
      });
  }, [submissions, summary]);

  const activeAssessment = useMemo(() => {
    if (submissions.length === 0) return null;
    if (selectedSkillTab !== "all") {
      const match = submissions.find((s) => s.skill_area === selectedSkillTab);
      if (match) return match;
    }
    if (expandedSubId != null) {
      const match = submissions.find((s) => s.id === expandedSubId);
      if (match) return match;
    }
    return submissions[0];
  }, [submissions, selectedSkillTab, expandedSubId]);

  return (
    <AppShell role="student" title="Results & Feedback">
      <div className="space-y-6">
        {/* Header & Summary Banner */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-4 sm:p-6 shadow-sm text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Revalida Results
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                    summary?.is_released
                      ? "bg-[#10B981]/25 text-[#34D399] border-[#10B981]/40"
                      : "bg-white/15 text-white border-white/25"
                  }`}
                >
                  {summary?.is_released ? <CheckCircle size={13} /> : <Clock size={13} />}
                  {summary?.is_released ? "Released" : "Pending Release"}
                </span>
              </div>
              <p className="text-xs text-white/80 tabular-nums">
                {summary?.school_year ?? selectedCycle?.school_year_label ?? "Current School Year"}{" "}
                {summary?.department?.code ? `· ${summary.department.code}` : ""}
                {summary?.program?.code ? ` (${summary.program.code})` : ""} &middot;{" "}
                {summary?.competencies.filter((item) => item.is_verified).length ?? 0} of{" "}
                {summary?.required_competencies.length ?? 0} skills confirmed
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadComprehensivePdf}
              disabled={downloadingComprehensivePdf || !summary?.can_download_pdf}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#F5D000] px-4 py-2 text-xs font-black text-[#1E3576] shadow-xs hover:bg-[#e6c400] disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer shrink-0"
            >
              {downloadingComprehensivePdf ? (
                <Loader2 size={14} className="animate-spin text-[#1E3576]" />
              ) : (
                <Download size={14} />
              )}
              <span>Download Full Report (PDF)</span>
            </button>
          </div>
        </div>

        {/* 3. INTERACTIVE ASSESSMENT SELECTOR BUTTONS */}
        {assessmentButtons.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#667085]">
                Select a skill area to view itemized criterion breakdown
              </span>
              <span className="text-xs text-[#2A4AA8] font-bold tabular-nums">
                {assessmentButtons.length} Skills
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {assessmentButtons.map((btn) => {
                const isSelected = activeAssessment?.skill_area === btn.key;
                return (
                  <button
                    key={btn.key}
                    onClick={() => {
                      setSelectedSkillTab(btn.key);
                      if (btn.sub) setExpandedSubId(btn.sub.id);
                    }}
                    className={`flex flex-col items-start gap-2.5 rounded-2xl p-4 border transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] ${
                      isSelected
                        ? "border-[#2A4AA8] bg-[#2A4AA8] text-white shadow-sm ring-2 ring-[#2A4AA8]/20"
                        : "border-[#E4E7EE] bg-white text-[#1D2433] hover:border-[#2A4AA8]/40 hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl p-1.5 shrink-0 ${
                          isSelected ? "bg-white shadow-xs" : "bg-white border border-[#E4E7EE]"
                        }`}
                      >
                        {btn.icon}
                      </div>
                      {btn.score != null ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-mono font-bold tabular-nums ${
                            isSelected
                              ? "bg-white/25 text-white"
                              : "bg-[#0A6B0A]/10 text-[#0A6B0A] border border-[#0A6B0A]/20"
                          }`}
                        >
                          {btn.score.toFixed(1)} pts
                        </span>
                      ) : (
                        <span className={`text-xs ${isSelected ? "text-white/80" : "text-[#667085]"}`}>
                          Pending
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="text-sm font-bold leading-tight">{btn.label}</div>
                      <div className={`text-xs mt-0.5 ${isSelected ? "text-white/80" : "text-[#667085]"}`}>
                        {btn.rating ? btn.rating.rating : btn.subLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. ACTIVE ASSESSMENT DETAILED REPORT */}
        {loading ? (
          <div className="flex h-64 items-center justify-center gap-2 text-[#667085]">
            <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
            <span className="text-sm font-semibold">Loading results...</span>
          </div>
        ) : summary?.is_released && activeAssessment ? (
          <div className="space-y-4">
            <DetailedAssessmentTable
              sub={activeAssessment}
              competencyResult={summary.competencies.find((c) => c.key === activeAssessment.skill_area)}
              assessmentCycle={summary.assessment_cycle ?? summary.school_year}
              onDownloadPdf={handleDownloadPdf}
              isDownloadingPdf={downloadingPdfId === activeAssessment.id}
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-8 sm:p-10 text-center space-y-3 shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
              <FileText size={24} />
            </div>
            <h3 className="text-base font-bold text-[#1D2433]">Results Not Yet Released</h3>
            <p className="text-xs text-[#667085] max-w-md mx-auto leading-relaxed">
              {loadError
                ? loadError
                : summary?.result_status === "ready_for_release"
                ? "Your scores have been confirmed and will appear here as soon as your proctor releases them."
                : "Your scores and feedback will appear here once all assigned skill tasks are graded and released by your proctor."}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              <a
                href="/student/submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
              >
                Upload Files &rarr;
              </a>
              <a
                href="/student/tracking"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] shadow-xs hover:bg-[#F8FAFC] transition-colors"
              >
                Track Status
              </a>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
