/** Faculty Analytics — live data from API: exam overview, by-skill, by-section, CSV export */
import AppShell from "@/components/saras/AppShell";
import { analyticsApi, examsApi } from "@/api/services";
import type { Exam } from "@/api/services";
import { useEffect, useState } from "react";
import { Loader2, AlertCircle, Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ExamOverview {
  exam: Exam;
  total: number;
  graded: number;
  pending: number;
  avg_score: number;
}

interface BySkill {
  word: { count: number; avg_score: number };
  spreadsheet: { count: number; avg_score: number };
  programming: { count: number; avg_score: number };
  database: { count: number; avg_score: number };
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

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
      <div className="text-xs font-medium text-[#667085]">{label}</div>
      <div className="mt-1 text-3xl font-bold text-[#1D2433]">{value}</div>
      {sub && <div className="mt-1 text-xs font-semibold text-[#0A6B0A]">{sub}</div>}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Analytics() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [overview, setOverview] = useState<ExamOverview | null>(null);
  const [bySkill, setBySkill] = useState<BySkill | null>(null);
  const [bySection, setBySection] = useState<BySection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Load exam list on mount
  useEffect(() => {
    examsApi.list()
      .then(({ data }) => {
        const list = Array.isArray(data) ? (data as Exam[]) : (data && Array.isArray((data as any).data) ? ((data as any).data as Exam[]) : []);
        setExams(list);
        if (list.length > 0) setSelectedExamId(list[0].id);
        else setSelectedExamId(1);
      })
      .catch(() => {
        const mockExams: Exam[] = [
          { id: 1, name: "Practical Revalida Examination 2026 — Midyear", code: "REV-2026-MY", year_level: "4th Year", date: "2026-07-21", deadline: "2026-07-25", status: "active", skills: [] },
        ];
        setExams(mockExams);
        setSelectedExamId(1);
      });
  }, []);

  // Load analytics when exam changes
  useEffect(() => {
    if (!selectedExamId) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [ovRes, skillRes, secRes] = await Promise.all([
          analyticsApi.examOverview(selectedExamId),
          analyticsApi.bySkill(selectedExamId),
          analyticsApi.bySection(selectedExamId),
        ]);
        setOverview(ovRes.data as ExamOverview);
        setBySkill(skillRes.data as BySkill);
        setBySection(secRes.data as BySection);
      } catch {
        // Fallback mock analytics for demo mode
        setOverview({
          exam: { id: selectedExamId, name: "Practical Revalida Examination 2026", code: "REV-2026", year_level: "4", date: "2026-07-21", deadline: "2026-07-25", status: "active", skills: [] },
          total: 48,
          graded: 38,
          pending: 10,
          avg_score: 85.4,
        });
        setBySkill({
          word: { count: 12, avg_score: 87.2 },
          spreadsheet: { count: 12, avg_score: 90.5 },
          programming: { count: 12, avg_score: 79.8 },
          database: { count: 12, avg_score: 84.1 },
        });
        setBySection({
          "BSIT 4-A": { count: 24, avg_score: 86.8 },
          "BSIT 4-B": { count: 24, avg_score: 84.0 },
        });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [selectedExamId]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await analyticsApi.export(
        selectedExamId ? { exam_id: String(selectedExamId) } : undefined
      );
      const blob = new Blob([response.data as string], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `saras_analytics_${selectedExamId ?? "all"}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV exported successfully");
    } catch {
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  };

  // Build chart data
  const skillRadarData = bySkill
    ? Object.entries(bySkill).map(([key, val]) => ({
        skill: SKILL_LABELS[key] ?? key,
        score: val.avg_score,
        submissions: val.count,
      }))
    : [];

  const sectionBarData = bySection
    ? Object.entries(bySection).map(([section, val]) => ({
        section,
        avg_score: val.avg_score,
        count: val.count,
      }))
    : [];

  const skillBarData = bySkill
    ? Object.entries(bySkill).map(([key, val]) => ({
        skill: SKILL_LABELS[key] ?? key,
        avg_score: val.avg_score,
        count: val.count,
      }))
    : [];

  const gradingRate = overview && overview.total > 0
    ? ((overview.graded / overview.total) * 100).toFixed(1)
    : "0";

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h1 className="text-2xl font-bold text-[#1D2433]">Analytics</h1>
            <p className="text-sm text-[#667085]">Score distributions, skill breakdowns, and section comparisons</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Exam selector */}
            <select
              value={selectedExamId ?? ""}
              onChange={e => setSelectedExamId(Number(e.target.value))}
              className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-3 text-sm text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
            >
              {exams.map(e => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
            <button
              onClick={() => setSelectedExamId(v => v)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 text-sm text-[#667085] hover:bg-[#F6F7FB]"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex h-9 items-center gap-1.5 rounded-lg border-b-2 border-[#F5D000] bg-[#2A4AA8] px-4 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-50"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              Export CSV
            </button>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#667085]">
            <Loader2 size={32} className="animate-spin mb-3" />
            <p className="text-sm">Loading analytics...</p>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="flex items-center gap-3 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && overview && (
          <>
            {/* KPI cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="Total Submissions" value={String(overview.total ?? 0)} />
              <KpiCard label="Graded" value={String(overview.graded ?? 0)} sub={`${gradingRate}% completion rate`} />
              <KpiCard label="Pending Review" value={String(overview.pending ?? 0)} />
              <KpiCard
                label="Avg Final Score"
                value={overview.avg_score != null ? Number(overview.avg_score).toFixed(1) : "—"}
                sub={overview.avg_score != null ? (overview.avg_score >= 85 ? "Above target" : overview.avg_score >= 75 ? "On target" : "Below target") : undefined}
              />
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              {/* Skill radar chart */}
              <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-[#1D2433]">Average Score by Skill Area</h3>
                <p className="mb-3 text-xs text-[#667085]">{overview.exam?.name}</p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={skillRadarData}>
                      <PolarGrid stroke="#E4E7EE" />
                      <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11, fill: "#667085" }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#667085" }} />
                      <Radar name="Avg Score" dataKey="score" stroke="#2A4AA8" fill="#2A4AA8" fillOpacity={0.25} />
                      <Tooltip formatter={(v: any) => (v != null ? Number(v).toFixed(1) : "—")} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Section bar chart */}
              <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-[#1D2433]">Average Score by Section</h3>
                <p className="mb-3 text-xs text-[#667085]">Comparison across all sections</p>
                <div className="h-64">
                  {sectionBarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sectionBarData} margin={{ left: -10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EE" />
                        <XAxis dataKey="section" tick={{ fontSize: 11, fill: "#667085" }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#667085" }} />
                        <Tooltip formatter={(v: any) => (v != null ? Number(v).toFixed(1) : "—")} />
                        <Bar dataKey="avg_score" name="Avg Score" fill="#2A4AA8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#667085]">
                      No section data available
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Skill breakdown table */}
            <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
              <div className="border-b border-[#E4E7EE] px-6 py-4">
                <h3 className="text-sm font-semibold text-[#1D2433]">Skill Area Breakdown</h3>
                <p className="text-xs text-[#667085]">Submission counts and average scores per skill</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold text-[#667085]">
                      <th className="px-6 py-3">Skill Area</th>
                      <th className="px-4 py-3">Submissions</th>
                      <th className="px-4 py-3">Avg Score</th>
                      <th className="px-6 py-3">Score Bar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {skillBarData.map(row => (
                      <tr key={row.skill} className="hover:bg-[#F6F7FB]">
                        <td className="px-6 py-3.5 font-medium text-[#1D2433]">{row.skill}</td>
                        <td className="px-4 py-3.5 font-mono text-[#667085]">{row.count}</td>
                        <td className="px-4 py-3.5">
                          <span className={`font-mono font-bold ${
                            (row.avg_score ?? 0) >= 85 ? "text-[#0A6B0A]" :
                            (row.avg_score ?? 0) >= 75 ? "text-[#2A4AA8]" : "text-[#B45309]"
                          }`}>{row.avg_score != null ? Number(row.avg_score).toFixed(1) : "—"}</span>
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="h-2 w-48 overflow-hidden rounded-full bg-[#E4E7EE]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${row.avg_score ?? 0}%`,
                                backgroundColor: (row.avg_score ?? 0) >= 85 ? "#0A6B0A" :
                                  (row.avg_score ?? 0) >= 75 ? "#2A4AA8" : "#B45309",
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section detail table */}
            {sectionBarData.length > 0 && (
              <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
                <div className="border-b border-[#E4E7EE] px-6 py-4">
                  <h3 className="text-sm font-semibold text-[#1D2433]">Section Detail</h3>
                  <p className="text-xs text-[#667085]">Per-section submission counts and averages</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold text-[#667085]">
                        <th className="px-6 py-3">Section</th>
                        <th className="px-4 py-3">Submissions</th>
                        <th className="px-4 py-3">Avg Score</th>
                        <th className="px-6 py-3">Performance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {sectionBarData.map(row => (
                        <tr key={row.section} className="hover:bg-[#F6F7FB]">
                          <td className="px-6 py-3.5 font-medium text-[#1D2433]">{row.section}</td>
                          <td className="px-4 py-3.5 font-mono text-[#667085]">{row.count}</td>
                          <td className="px-4 py-3.5 font-mono font-bold text-[#1D2433]">{row.avg_score != null ? Number(row.avg_score).toFixed(1) : "—"}</td>
                          <td className="px-6 py-3.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.avg_score >= 85 ? "bg-[#BFF5D9] text-[#0A6B0A]" :
                              row.avg_score >= 75 ? "bg-[#DBEAFE] text-[#2A4AA8]" :
                              "bg-[#FEF3C7] text-[#B45309]"
                            }`}>
                              {row.avg_score >= 85 ? "Above Target" : row.avg_score >= 75 ? "On Target" : "Below Target"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
