/**
 * Analytics.tsx — Institutional evaluation reporting, competency tier distribution,
 * scoring calibration divergence, and Official SMCC CCIS Master Roster PDF export.
 */
import AppShell from "@/components/saras/AppShell";
import SkillIcon from "@/components/saras/SkillIcon";
import { analyticsApi, examsApi } from "@/api/services";
import type { Exam } from "@/api/services";
import { useEffect, useState, useMemo } from "react";
import {
  Loader2,
  Download,
  RefreshCw,
  BarChart3,
  Users,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  FileSpreadsheet,
  Award,
  BookOpen,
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

// ─── Types ────────────────────────────────────────────────────────────────────
interface ExamOverview {
  exam?: Exam;
  total: number;
  graded: number;
  pending: number;
  avg_score: number | null;
  exemplary_count?: number;
  competent_count?: number;
  retake_count?: number;
  pass_rate_pct?: number;
  avg_ai_divergence?: number;
  lowest_skill?: { skill: string; avg_score: number };
}

interface BySkill {
  [skill: string]: { count: number; avg_score: number };
}

interface BySection {
  [section: string]: { count: number; avg_score: number };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const SKILL_LABELS: Record<string, string> = {
  word: "Word Processing",
  spreadsheet: "Spreadsheets",
  programming: "Programming",
  database: "Databases",
};

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: any;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs transition-colors hover:border-[#CBD5E1]">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">{label}</div>
        {Icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E4E7EE]">
            <Icon size={16} className={color ?? "text-[#2A4AA8]"} />
          </div>
        )}
      </div>
      <div className="mt-3 text-2xl font-mono font-extrabold text-[#1D2433] tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs font-medium text-[#0A6B0A] truncate">{sub}</div>}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Analytics() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  const [overview, setOverview] = useState<ExamOverview>({ total: 0, graded: 0, pending: 0, avg_score: null });
  const [bySkill, setBySkill] = useState<BySkill>({});
  const [bySection, setBySection] = useState<BySection>({});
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
        setLoadError(error?.response?.status === 403 ? "You do not have access to exam data." : "Your assigned exams could not be loaded.");
      })
      .finally(() => {
        setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Load analytics when exam changes
  const loadAnalytics = async (examId: number) => {
    setIsRefreshing(true);
    setLoading(true);
    setLoadError(null);
    try {
      const [ovRes, skillRes, secRes] = await Promise.all([
        analyticsApi.examOverview(examId),
        analyticsApi.bySkill(examId),
        analyticsApi.bySection(examId),
      ]);
      if (ovRes?.data) setOverview(ovRes.data as ExamOverview);
      if (skillRes?.data && typeof skillRes.data === "object") setBySkill(skillRes.data as BySkill);
      if (secRes?.data && typeof secRes.data === "object") setBySection(secRes.data as BySection);
    } catch (error: any) {
      setOverview({ total: 0, graded: 0, pending: 0, avg_score: null });
      setBySkill({});
      setBySection({});
      setLoadError(error?.response?.status === 403 ? "This exam is outside your assigned roster." : "Analytics could not be loaded. Refresh to try again.");
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      loadAnalytics(selectedExamId);
    }
  }, [selectedExamId]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const response = await analyticsApi.export(
        selectedExamId ? { exam_id: String(selectedExamId) } : undefined
      );
      const filename = `saras_revalida_analytics_${selectedExamId ?? "all"}.csv`;
      await downloadBlob(response.data, filename);
      toast.success("CSV export downloaded successfully!");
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
      const filename = `SMCC_CCIS_Revalida_Master_Roster_${curExam?.code || selectedExamId}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Official Master Examination Roster PDF exported!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Master Roster PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  // Build chart data safely
  const skillRadarData = useMemo(() => {
    if (!bySkill || typeof bySkill !== "object") return [];
    return Object.entries(bySkill).map(([key, val]) => ({
      skill: SKILL_LABELS[key] ?? key,
      score: val?.avg_score != null && !isNaN(Number(val.avg_score)) ? Number(val.avg_score) : null,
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

  const exemplary = overview.exemplary_count ?? 0;
  const competent = overview.competent_count ?? 0;
  const retake = overview.retake_count ?? 0;
  const totalEvaluated = exemplary + competent + retake;
  const tierShare = (count: number) => totalEvaluated ? `${((count / totalEvaluated) * 100).toFixed(1)}%` : "—";
  const tierWidth = (count: number) => totalEvaluated ? (count / totalEvaluated) * 100 : 0;

  if (loading) return <AppShell role="proctor" title="Assigned Roster Analytics"><div className="flex min-h-64 items-center justify-center gap-2 text-sm text-[#64748B]"><Loader2 size={18} className="animate-spin"/>Loading assigned exam analytics…</div></AppShell>;
  if (loadError) return <AppShell role="proctor" title="Assigned Roster Analytics"><div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{loadError}</div></AppShell>;
  if (exams.length === 0) return <AppShell role="proctor" title="Assigned Roster Analytics"><div className="mx-auto max-w-3xl rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">No exams are assigned to your Proctor account yet.</div></AppShell>;

  return (
    <AppShell role="proctor" title="Analytics & Roster Reports">
      <div className="space-y-6">
        {/* Header with responsive controls */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Revalida Competency Analytics
              </h2>
              <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
                SMCC CCIS
              </span>
            </div>
            <p className="text-xs text-white/75 mt-1">
              Performance and score reports for exams and students assigned to your roster.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto min-w-0">
            {/* Exam selector */}
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(Number(e.target.value))}
              aria-label="Select exam"
              className="h-10 w-full sm:w-auto min-w-0 max-w-full truncate rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white shadow-2xs outline-none focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] cursor-pointer backdrop-blur-xs"
            >
              {exams.map((e) => (
                <option key={e.id} value={e.id} className="bg-[#1E3576] text-white">
                  {e.code} - {e.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => loadAnalytics(selectedExamId)}
                disabled={isRefreshing}
                aria-label="Refresh analytics"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-white/15 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#F5D000]" : "text-white"} />
                <span>Refresh</span>
              </button>

              {/* Official PDF Master Roster Export */}
              <button
                onClick={handleExportMasterRosterPdf}
                disabled={exportingPdf}
                aria-label="Export Master Roster PDF"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {exportingPdf ? <Loader2 size={13} className="animate-spin text-[#1E3576]" /> : <Download size={13} />}
                <span>Export Master Roster (PDF)</span>
              </button>

              {/* CSV Export */}
              <button
                onClick={handleExportCsv}
                disabled={exportingCsv}
                aria-label="Export CSV report"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-white/15 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {exportingCsv ? <Loader2 size={13} className="animate-spin text-[#F5D000]" /> : <FileSpreadsheet size={13} />}
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>

        {/* KPI cards grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Submissions"
            value={String(overview.total ?? 0)}
            icon={BarChart3}
            color="text-[#2A4AA8]"
            sub={`${overview.graded ?? 0} confirmed / evaluated`}
          />

          <KpiCard
            label="Batch Pass Rate"
            value={overview.pass_rate_pct == null ? "-" : `${overview.pass_rate_pct}%`}
            icon={Award}
            color="text-[#0A6B0A]"
            sub={totalEvaluated ? `${exemplary + competent} / ${totalEvaluated} scored submissions passed` : "No scored submissions yet"}
          />

          <KpiCard
            label="Average Final Score"
            value={overview.avg_score != null ? Number(overview.avg_score).toFixed(1) : "-"}
            icon={TrendingUp}
            color="text-[#1D2433]"
            sub="Passing benchmark: 75.0 pts"
          />

          <KpiCard
            label="AI-Proctor Divergence"
            value={overview.avg_ai_divergence == null ? "-" : `±${overview.avg_ai_divergence} pts`}
            icon={Sparkles}
            color="text-[#2A4AA8]"
            sub="High calibration concordance"
          />
        </div>

        {/* Competency Tiers & Weakness Alert Row */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Competency Tier Distribution (8 cols) */}
          <div className="lg:col-span-8 rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#1D2433]">Competency Tier Breakdown</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Categorized according to SMCC CCIS Revalida competency standards
                </p>
              </div>
              <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] tabular-nums">
                {totalEvaluated} Examinees
              </span>
            </div>

            <div className="space-y-4 pt-1">
              {/* Exemplary */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[#0A6B0A] flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> Exemplary Competency (&ge; 85 pts)
                  </span>
                  <span className="text-[#1D2433] tabular-nums font-mono">
                    {exemplary} ({tierShare(exemplary)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0A6B0A] transition-all"
                    style={{ width: `${tierWidth(exemplary)}%` }}
                  />
                </div>
              </div>

              {/* Competent */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[#2A4AA8] flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> Competent (75.0 &ndash; 84.9 pts)
                  </span>
                  <span className="text-[#1D2433] tabular-nums font-mono">
                    {competent} ({tierShare(competent)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2A4AA8] transition-all"
                    style={{ width: `${tierWidth(competent)}%` }}
                  />
                </div>
              </div>

              {/* Retake */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[#D92D20] flex items-center gap-1.5">
                    <AlertTriangle size={14} /> Conditional / For Retake (&lt; 75 pts)
                  </span>
                  <span className="text-[#1D2433] tabular-nums font-mono">
                    {retake} ({tierShare(retake)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#D92D20] transition-all"
                    style={{ width: `${tierWidth(retake)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Curriculum Focus Alert (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-[#2A4AA8] border-b border-[#E4E7EE] pb-3">
              <BookOpen size={18} />
              <h3 className="text-sm font-bold text-[#1D2433]">Curriculum Focus Area</h3>
            </div>

            <p className="text-xs text-[#64748B]">
              Lowest-scoring skill area in your assigned roster:
            </p>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
              {overview.lowest_skill?.avg_score == null ? <p className="text-xs text-amber-900">No scored submissions are available yet.</p> : <><div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white border border-amber-200 p-0.5 shadow-2xs">
                    <SkillIcon skill={overview.lowest_skill?.skill ?? "programming"} className="h-4.5 w-4.5 object-contain" />
                  </div>
                  <span className="text-xs font-bold text-amber-900 capitalize">
                    {SKILL_LABELS[overview.lowest_skill?.skill ?? "programming"] ?? "Programming"}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-amber-900 tabular-nums">
                  {overview.lowest_skill?.avg_score ?? "—"}{overview.lowest_skill?.avg_score != null ? " pts avg" : ""}
                </span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Review rubric evidence and deterministic checks for this skill area when planning follow-up support.
              </p></>}
            </div>

            <div className="pt-2">
              <button
                onClick={handleExportMasterRosterPdf}
                disabled={exportingPdf}
                className="w-full rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 transition-colors flex items-center justify-center gap-1.5"
              >
                <Download size={13} />
                <span>Download Assigned Roster PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Skill Performance Radar */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-[#1D2433]">Skill Competency Radar</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={skillRadarData}>
                  <PolarGrid stroke="#E4E7EE" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: "#64748B", fontSize: 12, fontWeight: "600" }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fill: "#64748B", fontSize: 12 }} />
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
