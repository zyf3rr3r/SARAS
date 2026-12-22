/**
 * Analytics.tsx: Assessment reporting, completion & processing status,
 * average/median scores, skill-area distributions, error counts, approved result trends,
 * and privacy-aware ranking with competition tie handling.
 */
import AppShell from "@/components/saras/AppShell";
import SkillIcon from "@/components/saras/SkillIcon";
import { analyticsApi, examsApi } from "@/api/services";
import type { Exam, ExamRankingEntry, ApprovedTrendEntry } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/useMobile";
import { useEffect, useState, useMemo, useRef } from "react";
import {
  Loader2,
  Download,
  RefreshCw,
  FileSpreadsheet,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";

interface ExamOverview {
  exam?: Exam;
  total: number;
  graded: number;
  pending: number;
  avg_score: number | null;
  median_score?: number | null;
  completion?: {
    assigned_students: number;
    submitted_students: number;
    completed_students: number;
    submission_rate_pct: number;
    completion_rate_pct: number;
  };
  processing_status_breakdown?: {
    submitted: number;
    queued: number;
    checking: number;
    checked: number;
    ai_grading: number;
    provisional: number;
    flagged: number;
    grading_failed: number;
    graded: number;
    released: number;
  };
  error_counts?: {
    grading_failed_submissions: number;
    check_errors: number;
    unresolved_criteria_submissions: number;
    total_errors: number;
  };
  exemplary_count?: number;
  competent_count?: number;
  retake_count?: number;
  pass_rate_pct?: number;
  avg_ai_divergence?: number;
  lowest_skill?: { skill: string; avg_score: number };
}

interface SkillStat {
  count: number;
  avg_score: number | null;
  median_score?: number | null;
  error_count?: number;
  distribution?: {
    "0_49": number;
    "50_74": number;
    "75_84": number;
    "85_100": number;
  };
}

interface BySkill {
  [skill: string]: SkillStat;
}

interface BySection {
  [section: string]: { count: number; avg_score: number };
}

const SKILL_LABELS: Record<string, string> = {
  word: "Word Processing",
  spreadsheet: "Spreadsheets",
  programming: "Programming",
  database: "Databases",
  web_development: "Web Development",
};

export default function Analytics() {
  const isMobile = useIsMobile();
  const { user } = useAuth();
  const isProctor = user?.role === "proctor";

  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  const [overview, setOverview] = useState<ExamOverview>({
    total: 0,
    graded: 0,
    pending: 0,
    avg_score: null,
  });
  const [bySkill, setBySkill] = useState<BySkill>({});
  const [bySection, setBySection] = useState<BySection>({});
  const [trends, setTrends] = useState<ApprovedTrendEntry[]>([]);
  const [ranking, setRanking] = useState<ExamRankingEntry[]>([]);
  const [rankingScope, setRankingScope] = useState<"roster" | "cohort">("roster");
  const [rankingTieRule, setRankingTieRule] = useState<string>("standard_competition");
  const [rankingVisibilityMode, setRankingVisibilityMode] = useState<string>("assigned_roster");
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState<string | null>(null);
  const rankingRequest = useRef(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Load exam list on mount
  useEffect(() => {
    let isMounted = true;
    examsApi
      .list()
      .then(({ data }) => {
        if (!isMounted) return;
        const list = Array.isArray(data)
          ? (data as Exam[])
          : data && Array.isArray((data as any).data)
          ? ((data as any).data as Exam[])
          : [];
        if (list.length > 0) {
          setExams(list);
          setSelectedExamId(list[0].id);
        }
      })
      .catch((error: any) => {
        setExams([]);
        setSelectedExamId(0);
        setLoadError(
          error?.response?.status === 403
            ? "You do not have access to exam data."
            : "Your assigned exams could not be loaded."
        );
      })
      .finally(() => {
        setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const loadAnalytics = async (examId: number) => {
    setIsRefreshing(true);
    setLoading(true);
    setLoadError(null);
    try {
      const [ovRes, skillRes, secRes, trendsRes] = await Promise.all([
        analyticsApi.examOverview(examId),
        analyticsApi.bySkill(examId),
        analyticsApi.bySection(examId),
        analyticsApi.approvedTrends().catch(() => ({ data: { trends: [] } })),
      ]);
      if (ovRes?.data) setOverview(ovRes.data as ExamOverview);
      if (skillRes?.data && typeof skillRes.data === "object") setBySkill(skillRes.data as BySkill);
      if (secRes?.data && typeof secRes.data === "object") setBySection(secRes.data as BySection);
      if (trendsRes?.data?.trends) setTrends(trendsRes.data.trends);
    } catch (error: any) {
      setOverview({ total: 0, graded: 0, pending: 0, avg_score: null });
      setBySkill({});
      setBySection({});
      setLoadError(
        error?.response?.status === 403
          ? "This exam is outside your assigned roster."
          : "Analytics could not be loaded. Refresh to try again."
      );
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  const loadRanking = async (examId: number, scope: "roster" | "cohort" = rankingScope) => {
    const request = ++rankingRequest.current;
    setRankingLoading(true);
    setRankingError(null);
    setRanking([]);
    try {
      const { data } = await analyticsApi.examRanking(examId, scope);
      if (request === rankingRequest.current) {
        if (data.status === "unconfigured") {
          setRankingError("The institutional ranking policy is unconfigured.");
          return;
        }
        setRanking(data.ranking);
        setRankingTieRule(data.tie_rule || "standard_competition");
        setRankingVisibilityMode(data.visibility_mode || "assigned_roster");
      }
    } catch (error: any) {
      if (request === rankingRequest.current) {
        setRankingError(
          error?.response?.status === 403
            ? "You do not have access to this exam's ranking."
            : "Overall ranking could not be loaded. Try again."
        );
      }
    } finally {
      if (request === rankingRequest.current) setRankingLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      loadAnalytics(selectedExamId);
      loadRanking(selectedExamId, rankingScope);
    }
  }, [selectedExamId]);

  const handleScopeChange = (nextScope: "roster" | "cohort") => {
    setRankingScope(nextScope);
    if (selectedExamId) {
      loadRanking(selectedExamId, nextScope);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const response = await analyticsApi.export(
        selectedExamId ? { exam_id: String(selectedExamId) } : undefined
      );
      const filename = `saras_revalida_analytics_${selectedExamId ?? "all"}.csv`;
      await downloadBlob(response.data, filename);
      toast.success("CSV export downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export CSV.");
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportMasterRosterPdf = async () => {
    if (!selectedExamId) return;
    setExportingPdf(true);
    try {
      const res = await analyticsApi.exportRosterPdf(selectedExamId);
      const curExam = exams.find((e) => e.id === selectedExamId);
      const deptCode = curExam?.department?.code || "DEPT";
      const filename = `SMCC_${deptCode}_Revalida_Master_Roster_${curExam?.code || selectedExamId}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Master Roster PDF exported.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Master Roster PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  const skillRadarData = useMemo(() => {
    if (!bySkill || typeof bySkill !== "object") return [];
    return Object.entries(bySkill).map(([key, val]) => ({
      skill: SKILL_LABELS[key] ?? key,
      score: val?.avg_score != null && !isNaN(Number(val.avg_score)) ? Number(val.avg_score) : null,
      median: val?.median_score != null && !isNaN(Number(val.median_score)) ? Number(val.median_score) : null,
      submissions: val?.count ?? 0,
    }));
  }, [bySkill]);

  const sectionBarData = useMemo(() => {
    if (!bySection || typeof bySection !== "object") return [];
    return Object.entries(bySection).map(([section, val]) => ({
      section,
      avg_score: val?.avg_score != null && !isNaN(Number(val.avg_score)) ? Number(val.avg_score) : null,
      count: val?.count ?? 0,
    }));
  }, [bySection]);

  if (loading) {
    return (
      <AppShell title="Analytics & Reports">
        <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-[#64748B]">
          <Loader2 size={18} className="animate-spin" />
          Loading exam analytics...
        </div>
      </AppShell>
    );
  }
  if (loadError) {
    return (
      <AppShell title="Analytics & Reports">
        <div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {loadError}
        </div>
      </AppShell>
    );
  }
  if (exams.length === 0) {
    return (
      <AppShell title="Analytics & Reports">
        <div className="mx-auto max-w-3xl rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">
          No exams are available in this roster yet.
        </div>
      </AppShell>
    );
  }

  const completion = overview.completion;
  const statusMap = overview.processing_status_breakdown;
  const errors = overview.error_counts;

  return (
    <AppShell title="Analytics & Reports">
      <div className="space-y-6">
        {/* Header with responsive controls */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Exam Analytics &amp; Reports
            </h2>
            <p className="text-xs text-white/80 mt-1">
              Submission completion, processing status, average and median scores, skill distributions, error counts, and privacy-aware rankings.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto min-w-0">
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(Number(e.target.value))}
              aria-label="Select exam"
              className="h-11 w-full sm:w-auto min-w-0 max-w-full truncate rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white shadow-2xs outline-none focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] cursor-pointer backdrop-blur-xs"
            >
              {exams.map((e) => (
                <option key={e.id} value={e.id} className="bg-[#1E3576] text-white">
                  {e.code} - {e.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  loadAnalytics(selectedExamId);
                  loadRanking(selectedExamId, rankingScope);
                }}
                disabled={isRefreshing || rankingLoading}
                aria-label="Refresh analytics"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-white/15 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#F5D000]" : "text-white"} />
                <span>Refresh</span>
              </button>

              <button
                onClick={handleExportMasterRosterPdf}
                disabled={exportingPdf}
                aria-label="Export Master Roster PDF"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {exportingPdf ? <Loader2 size={13} className="animate-spin text-[#1E3576]" /> : <Download size={13} />}
                <span>Master Roster PDF</span>
              </button>

              <button
                onClick={handleExportCsv}
                disabled={exportingCsv}
                aria-label="Export CSV report"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-white/15 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {exportingCsv ? <Loader2 size={13} className="animate-spin text-[#F5D000]" /> : <FileSpreadsheet size={13} />}
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>

        {/* Structured Telemetry Strip (Completion, Average & Median, Errors, AI Calibration) */}
        <section className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EE] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
          <div className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#667085]">Submission Completion</div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {completion ? `${completion.completion_rate_pct}%` : `${overview.graded}/${overview.total}`}
            </div>
            <div className="mt-1 text-xs text-[#667085] tabular-nums">
              {completion
                ? `${completion.completed_students} of ${completion.assigned_students} examinees released (${completion.submitted_students} submitted)`
                : `${overview.graded} confirmed of ${overview.total} submissions`}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#667085]">Average Score</div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1E3576] tabular-nums">
              {overview.avg_score != null ? `${Number(overview.avg_score).toFixed(1)}%` : "-"}
            </div>
            <div className="mt-1 text-xs text-[#667085]">
              Released Proctor-validated mean
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#667085]">Median Score</div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {overview.median_score != null ? `${Number(overview.median_score).toFixed(1)}%` : "-"}
            </div>
            <div className="mt-1 text-xs text-[#667085]">
              Midpoint of released scores
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#667085]">Pipeline &amp; Check Errors</div>
            <div className={`mt-2 font-mono text-2xl font-extrabold tabular-nums ${(errors?.total_errors ?? 0) > 0 ? "text-[#D92D20]" : "text-[#0A6B0A]"}`}>
              {errors?.total_errors ?? 0}
            </div>
            <div className="mt-1 text-xs text-[#667085] tabular-nums">
              {errors
                ? `${errors.grading_failed_submissions} failed · ${errors.check_errors} check err · ${errors.unresolved_criteria_submissions} unresolved`
                : "No pipeline errors"}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#667085]">AI-Proctor Delta</div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#2A4AA8] tabular-nums">
              {overview.avg_ai_divergence == null ? "-" : `±${overview.avg_ai_divergence} pts`}
            </div>
            <div className="mt-1 text-xs text-[#667085]">
              Mean calibration difference
            </div>
          </div>
        </section>

        {/* Processing Status Breakdown */}
        {statusMap && (
          <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-3" aria-labelledby="processing-status-heading">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
              <div>
                <h3 id="processing-status-heading" className="text-sm font-bold text-[#1D2433]">
                  Submission Processing Status
                </h3>
                <p className="text-xs text-[#667085]">
                  Live distribution of submissions across automated checking, AI provisional scoring, Proctor confirmation, and release.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums">
                {overview.total} total submissions
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 pt-1">
              {[
                { key: "submitted", label: "Submitted", val: statusMap.submitted },
                { key: "queued", label: "Queued", val: statusMap.queued + statusMap.checking + statusMap.ai_grading },
                { key: "checked", label: "Checked", val: statusMap.checked },
                { key: "provisional", label: "Provisional", val: statusMap.provisional },
                { key: "flagged", label: "Needs Review", val: statusMap.flagged },
                { key: "grading_failed", label: "Failed", val: statusMap.grading_failed, alert: statusMap.grading_failed > 0 },
                { key: "graded", label: "Confirmed", val: statusMap.graded },
                { key: "released", label: "Released", val: statusMap.released, highlight: true },
              ].map((st) => (
                <div
                  key={st.key}
                  className={`rounded-xl border p-3 ${
                    st.alert
                      ? "border-[#D92D20]/30 bg-[#FEF2F2]"
                      : st.highlight
                      ? "border-[#0A6B0A]/30 bg-[#F0FDF4]"
                      : "border-[#E4E7EE] bg-[#F8FAFC]"
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#667085]">{st.label}</div>
                  <div
                    className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${
                      st.alert ? "text-[#D92D20]" : st.highlight ? "text-[#0A6B0A]" : "text-[#1D2433]"
                    }`}
                  >
                    {st.val}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Privacy-Aware Overall Ranking */}
        <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs sm:p-6" aria-labelledby="overall-ranking-heading">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E7EE] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="overall-ranking-heading" className="text-base font-bold text-[#1D2433]">
                  Overall Results Ranking
                </h3>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EE] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569]">
                  <ShieldCheck size={12} className="text-[#2A4AA8]" />
                  {rankingTieRule === "standard_competition" ? "Standard competition ties (1, 1, 3)" : rankingTieRule}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#667085]">
                Uses only officially released and Proctor-validated comparable results.{" "}
                {rankingVisibilityMode === "cohort_privacy_masked"
                  ? "Unassigned examinees are privacy-masked."
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isProctor && (
                <div className="inline-flex rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-1">
                  <button
                    type="button"
                    onClick={() => handleScopeChange("roster")}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      rankingScope === "roster"
                        ? "bg-[#2A4AA8] text-white shadow-2xs"
                        : "text-[#475569] hover:text-[#1D2433]"
                    }`}
                  >
                    Assigned Roster
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScopeChange("cohort")}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      rankingScope === "cohort"
                        ? "bg-[#2A4AA8] text-white shadow-2xs"
                        : "text-[#475569] hover:text-[#1D2433]"
                    }`}
                  >
                    Cohort (Privacy-Masked)
                  </button>
                </div>
              )}
              {!rankingLoading && !rankingError && (
                <span className="text-xs font-semibold tabular-nums text-[#344054]">
                  {ranking.length} eligible {ranking.length === 1 ? "student" : "students"}
                </span>
              )}
            </div>
          </div>

          {rankingLoading && <p className="py-8 text-sm text-[#667085]" role="status">Loading overall ranking...</p>}
          {!rankingLoading && rankingError && (
            <div className="space-y-2 py-6 text-sm">
              <p role="alert" className="text-[#B42318]">{rankingError}</p>
              <button
                type="button"
                onClick={() => loadRanking(selectedExamId, rankingScope)}
                className="min-h-11 font-semibold text-[#2A4AA8] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]"
              >
                Retry ranking
              </button>
            </div>
          )}
          {!rankingLoading && !rankingError && ranking.length === 0 && (
            <p className="py-8 text-sm text-[#667085]">No complete, released results are available for this exam yet.</p>
          )}
          {!rankingLoading && !rankingError && ranking.length > 0 && (
            <>
              <div className="hidden sm:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="text-xs font-semibold text-[#667085]">
                    <tr className="border-b border-[#E4E7EE]">
                      <th scope="col" className="py-3 pr-4">Rank</th>
                      <th scope="col" className="py-3 pr-4">Examinee</th>
                      <th scope="col" className="py-3 pr-4 text-right">Competencies</th>
                      <th scope="col" className="py-3 text-right">Overall average</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {ranking.map((entry, idx) => (
                      <tr key={entry.student_id ?? `masked-${idx}`}>
                        <td className="py-3 pr-4 font-mono font-bold tabular-nums text-[#2A4AA8]">
                          <span>#{entry.rank}</span>
                          {entry.is_tied && (
                            <span className="ml-1.5 rounded bg-[#2A4AA8]/10 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#2A4AA8]">
                              Tied
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#1D2433]">
                          <span>{entry.student_name}</span>
                          {entry.is_masked && (
                            <span className="ml-2 rounded border border-[#E4E7EE] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
                              Privacy-masked
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#344054]">{entry.competency_count}</td>
                        <td className="py-3 text-right font-mono font-bold tabular-nums text-[#1D2433]">
                          {Number(entry.overall_average).toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ol className="divide-y divide-[#E4E7EE] sm:hidden">
                {ranking.map((entry, idx) => (
                  <li key={entry.student_id ?? `masked-m-${idx}`} className="flex items-start justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold tabular-nums text-[#2A4AA8]">
                        Rank #{entry.rank} {entry.is_tied ? "(Tied)" : ""}
                      </span>
                      <p className="break-words text-sm font-semibold text-[#1D2433]">{entry.student_name}</p>
                      <p className="text-xs text-[#667085]">
                        {entry.competency_count} scored {entry.competency_count === 1 ? "competency" : "competencies"}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#1D2433]">
                      {Number(entry.overall_average).toFixed(2)}%
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>

        {/* Skill-Area Distributions & Lowest Domain */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#1D2433]">Skill-Area Score Distributions</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Average, median, error counts, and score bracket distributions per competency area
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EE] text-[#667085] font-semibold">
                    <th className="py-2.5 pr-3">Skill Area</th>
                    <th className="py-2.5 px-2 text-right">Released</th>
                    <th className="py-2.5 px-2 text-right">Average</th>
                    <th className="py-2.5 px-2 text-right">Median</th>
                    <th className="py-2.5 px-2 text-right">Errors</th>
                    <th className="py-2.5 pl-3">Distribution (0-49 / 50-74 / 75-84 / 85-100)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EE]">
                  {Object.entries(bySkill).map(([skillKey, stat]) => {
                    const dist = stat.distribution;
                    return (
                      <tr key={skillKey}>
                        <td className="py-3 pr-3 font-bold text-[#1D2433]">
                          <div className="flex items-center gap-2">
                            <SkillIcon skill={skillKey} className="h-4 w-4 object-contain shrink-0" />
                            <span>{SKILL_LABELS[skillKey] ?? skillKey}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-[#344054]">{stat.count}</td>
                        <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-[#1E3576]">
                          {stat.avg_score != null ? `${Number(stat.avg_score).toFixed(1)}%` : "-"}
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-semibold tabular-nums text-[#1D2433]">
                          {stat.median_score != null ? `${Number(stat.median_score).toFixed(1)}%` : "-"}
                        </td>
                        <td className={`py-3 px-2 text-right font-mono font-bold tabular-nums ${(stat.error_count ?? 0) > 0 ? "text-[#D92D20]" : "text-[#667085]"}`}>
                          {stat.error_count ?? 0}
                        </td>
                        <td className="py-3 pl-3 font-mono text-[11px] tabular-nums text-[#475569]">
                          {dist ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#D92D20]">0-49: {dist["0_49"]}</span>
                              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[#B45309]">50-74: {dist["50_74"]}</span>
                              <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[#2A4AA8]">75-84: {dist["75_84"]}</span>
                              <span className="rounded bg-[#F0FDF4] px-1.5 py-0.5 text-[#0A6B0A]">85-100: {dist["85_100"]}</span>
                            </div>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Curriculum Focus Alert (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-[#2A4AA8] border-b border-[#E4E7EE] pb-3">
              <BookOpen size={18} />
              <h3 className="text-sm font-bold text-[#1D2433]">Lowest-Scoring Domain</h3>
            </div>

            <p className="text-xs text-[#64748B]">
              Skill area needing the most support in this cohort:
            </p>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
              {overview.lowest_skill?.avg_score == null ? (
                <p className="text-xs text-amber-900">No scored submissions yet.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white border border-amber-200 p-0.5 shadow-2xs">
                        <SkillIcon skill={overview.lowest_skill?.skill ?? "programming"} className="h-4.5 w-4.5 object-contain" />
                      </div>
                      <span className="text-xs font-bold text-amber-900 capitalize">
                        {SKILL_LABELS[overview.lowest_skill?.skill ?? "programming"] ?? "Programming"}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-amber-900 tabular-nums">
                      {overview.lowest_skill?.avg_score ?? "-"}
                      {overview.lowest_skill?.avg_score != null ? "% avg" : ""}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Review rubric rules and test results for this domain when planning follow-up review.
                  </p>
                </>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={handleExportMasterRosterPdf}
                disabled={exportingPdf}
                className="min-h-[44px] w-full rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download size={13} />
                <span>Download Roster PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Approved Result Trends across Cycles */}
        {trends.length > 0 && (
          <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-3" aria-labelledby="approved-trends-heading">
            <div className="border-b border-[#E4E7EE] pb-3">
              <h3 id="approved-trends-heading" className="text-sm font-bold text-[#1D2433]">
                Approved &amp; Released Result Trends
              </h3>
              <p className="text-xs text-[#667085]">
                Historical progression of Proctor-validated and officially released assessments across cycles.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EE] font-semibold text-[#667085]">
                    <th className="py-2.5 pr-3">Cycle</th>
                    <th className="py-2.5 px-3">Exam</th>
                    <th className="py-2.5 px-3">Department / Program</th>
                    <th className="py-2.5 px-3 text-right">Released Submissions</th>
                    <th className="py-2.5 px-3 text-right">Average</th>
                    <th className="py-2.5 pl-3 text-right">Median</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EE]">
                  {trends.map((t) => (
                    <tr key={t.exam_id}>
                      <td className="py-2.5 pr-3 font-semibold text-[#1D2433]">{t.assessment_cycle}</td>
                      <td className="py-2.5 px-3 text-[#344054]">{t.exam_code} · {t.exam_name}</td>
                      <td className="py-2.5 px-3 text-[#667085]">
                        {[t.department, t.program].filter(Boolean).join(" / ") || "General"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#1D2433]">
                        {t.approved_count} ({t.examinees_count} examinees)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#1E3576]">
                        {t.avg_score != null ? `${Number(t.avg_score).toFixed(1)}%` : "-"}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#344054]">
                        {t.median_score != null ? `${Number(t.median_score).toFixed(1)}%` : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Charts Grid */}
        <div className="grid grid-cols-1 gap-6 max-sm:overflow-x-clip lg:grid-cols-2">
          {/* Skill Performance Radar */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#1D2433]">Skill Competency Radar</h3>
            <div className="h-64 max-sm:-mx-3">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={skillRadarData} margin={{ top: 5, right: 84, bottom: 5, left: 84 }}>
                  <PolarGrid stroke="#E4E7EE" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: "#64748B", fontSize: 12, fontWeight: "600" }} />
                  <PolarRadiusAxis domain={[0, 100]} tickCount={isMobile ? 3 : 5} tick={{ fill: "#64748B", fontSize: 12 }} />
                  <Radar name="Mean Score" dataKey="score" stroke="#2A4AA8" fill="#2A4AA8" fillOpacity={0.25} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Section Score Comparison */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#1D2433]">Section Score Comparison</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectionBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="section" tick={{ fill: "#64748B", fontSize: 12, fontWeight: "600" }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avg_score" fill="#2A4AA8" radius={[6, 6, 0, 0]} name="Average Score" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
