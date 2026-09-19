/**
 * Analytics.tsx — Institutional evaluation reporting, competency tier distribution,
 * scoring calibration divergence, and Official SMCC CCIS Master Roster PDF export.
 */
import AppShell from "@/components/saras/AppShell";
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

const DEFAULT_OVERVIEW: ExamOverview = {
  total: 48,
  graded: 38,
  pending: 10,
  avg_score: 85.4,
  exemplary_count: 26,
  competent_count: 18,
  retake_count: 4,
  pass_rate_pct: 91.7,
  avg_ai_divergence: 2.1,
  lowest_skill: { skill: "programming", avg_score: 79.8 },
};

const DEFAULT_BY_SKILL: BySkill = {
  word: { count: 12, avg_score: 87.2 },
  spreadsheet: { count: 12, avg_score: 90.5 },
  programming: { count: 12, avg_score: 79.8 },
  database: { count: 12, avg_score: 84.1 },
};

const DEFAULT_BY_SECTION: BySection = {
  "BSIT 4-A": { count: 24, avg_score: 86.8 },
  "BSIT 4-B": { count: 24, avg_score: 84.0 },
};

const DEFAULT_EXAMS: Exam[] = [
  {
    id: 1,
    name: "Practical Revalida Examination 2026 — Midyear",
    code: "REV-2026-MY",
    year_level: "4th Year",
    date: "2026-07-21",
    deadline: "2026-07-25",
    status: "active",
    skills: [],
  },
  {
    id: 2,
    name: "BSIT Revalida Mock Trial 2026",
    code: "REV-MOCK-2026",
    year_level: "4th Year",
    date: "2026-06-15",
    deadline: "2026-06-18",
    status: "closed",
    skills: [],
  },
];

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
  const [exams, setExams] = useState<Exam[]>(DEFAULT_EXAMS);
  const [selectedExamId, setSelectedExamId] = useState<number>(1);
  const [overview, setOverview] = useState<ExamOverview>(DEFAULT_OVERVIEW);
  const [bySkill, setBySkill] = useState<BySkill>(DEFAULT_BY_SKILL);
  const [bySection, setBySection] = useState<BySection>(DEFAULT_BY_SECTION);
  const [loading, setLoading] = useState(false);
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
      .catch(() => {
        // Keep default mock exams
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Load analytics when exam changes
  const loadAnalytics = async (examId: number) => {
    setIsRefreshing(true);
    try {
      const [ovRes, skillRes, secRes] = await Promise.all([
        analyticsApi.examOverview(examId),
        analyticsApi.bySkill(examId),
        analyticsApi.bySection(examId),
      ]);
      if (ovRes?.data) setOverview(ovRes.data as ExamOverview);
      if (skillRes?.data && typeof skillRes.data === "object") setBySkill(skillRes.data as BySkill);
      if (secRes?.data && typeof secRes.data === "object") setBySection(secRes.data as BySection);
    } catch {
      // Retain fallback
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
      score: val?.avg_score != null && !isNaN(Number(val.avg_score)) ? Number(val.avg_score) : 0,
      submissions: val?.count ?? 0,
    }));
  }, [bySkill]);

  const sectionBarData = useMemo(() => {
    if (!bySection || typeof bySection !== "object") return [];
    return Object.entries(bySection).map(([section, val]) => ({
      section,
      avg_score: val?.avg_score != null && !isNaN(Number(val.avg_score)) ? Number(val.avg_score) : 0,
      count: val?.count ?? 0,
    }));
  }, [bySection]);

  const exemplary = overview.exemplary_count ?? 26;
  const competent = overview.competent_count ?? 18;
  const retake = overview.retake_count ?? 4;
  const totalEvaluated = exemplary + competent + retake;

  return (
    <AppShell role="faculty" title="Analytics & Institutional Reports">
      <div className="space-y-6">
        {/* Header with responsive controls */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[#1D2433]">
                Revalida Competency Analytics
              </h2>
              <span className="rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-xs font-bold text-[#2A4AA8]">
                SMCC CCIS
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Institutional performance distributions, AI-proctor calibration, and official grade rosters.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Exam selector */}
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(Number(e.target.value))}
              aria-label="Select exam"
              className="h-9 rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-bold text-[#1D2433] shadow-xs outline-none focus:border-[#2A4AA8]"
            >
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.code} — {e.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => loadAnalytics(selectedExamId)}
              disabled={isRefreshing}
              aria-label="Refresh analytics"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#64748B] shadow-xs hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors"
            >
              <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#2A4AA8]" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Official PDF Master Roster Export */}
            <button
              onClick={handleExportMasterRosterPdf}
              disabled={exportingPdf}
              aria-label="Export Master Roster PDF"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
            >
              {exportingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              <span>Export Master Roster (PDF)</span>
            </button>

            {/* CSV Export */}
            <button
              onClick={handleExportCsv}
              disabled={exportingCsv}
              aria-label="Export CSV report"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#1D2433] shadow-xs hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors"
            >
              {exportingCsv ? <Loader2 size={13} className="animate-spin" /> : <FileSpreadsheet size={13} />}
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* KPI cards grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Submissions"
            value={String(overview.total ?? 48)}
            icon={BarChart3}
            color="text-[#2A4AA8]"
            sub={`${overview.graded ?? 38} confirmed / evaluated`}
          />

          <KpiCard
            label="Batch Pass Rate"
            value={`${overview.pass_rate_pct ?? 91.7}%`}
            icon={Award}
            color="text-[#0A6B0A]"
            sub={`${exemplary + competent} / ${totalEvaluated} examinees passed`}
          />

          <KpiCard
            label="Mean Composite Score"
            value={overview.avg_score != null ? Number(overview.avg_score).toFixed(1) : "85.4"}
            icon={TrendingUp}
            color="text-[#1D2433]"
            sub="Passing benchmark: 75.0 pts"
          />

          <KpiCard
            label="AI-Proctor Divergence"
            value={`±${overview.avg_ai_divergence ?? 2.1} pts`}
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
                    {exemplary} ({((exemplary / totalEvaluated) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0A6B0A] transition-all"
                    style={{ width: `${(exemplary / totalEvaluated) * 100}%` }}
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
                    {competent} ({((competent / totalEvaluated) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2A4AA8] transition-all"
                    style={{ width: `${(competent / totalEvaluated) * 100}%` }}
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
                    {retake} ({((retake / totalEvaluated) * 100).toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#D92D20] transition-all"
                    style={{ width: `${(retake / totalEvaluated) * 100}%` }}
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
              Identified lowest-performing skill area across examinee cohort:
            </p>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 capitalize">
                  {SKILL_LABELS[overview.lowest_skill?.skill ?? "programming"] ?? "Programming"}
                </span>
                <span className="font-mono text-xs font-bold text-amber-900 tabular-nums">
                  {overview.lowest_skill?.avg_score ?? 79.8} pts avg
                </span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Recommendation: Conduct targeted refresher sessions on algorithmic complexity, edge-case handling, and Judge0 unit test assertions.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={handleExportMasterRosterPdf}
                disabled={exportingPdf}
                className="w-full rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 transition-colors flex items-center justify-center gap-1.5"
              >
                <Download size={13} />
                <span>Download Batch Assessment Roster</span>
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
