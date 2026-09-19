import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { useAuth } from "@/contexts/AuthContext";
import { examsApi, submissionsApi } from "@/api/services";
import { Link } from "wouter";
import {
  ChevronRight,
  FileText,
  Table2,
  Code2,
  Database,
  Loader2,
  Upload,
  ExternalLink,
  Award,
  Clock,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowRight,
  FileCode,
  Layers,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
} from "recharts";

interface SkillDomainDef {
  key: string;
  name: string;
  shortName: string;
  badge: string;
  icon: React.ElementType;
  desc: string;
  color: {
    bg: string;
    text: string;
    border: string;
    accent: string;
  };
}

const SKILL_DOMAINS: SkillDomainDef[] = [
  {
    key: "word",
    name: "Word Processing",
    shortName: "Word",
    badge: "DOCX",
    icon: FileText,
    desc: "Technical documentation, page geometry & typography hierarchy",
    color: {
      bg: "bg-[#2A4AA8]/10",
      text: "text-[#2A4AA8]",
      border: "border-[#2A4AA8]/20",
      accent: "#2A4AA8",
    },
  },
  {
    key: "spreadsheet",
    name: "Spreadsheet Modeling",
    shortName: "Excel",
    badge: "XLSX",
    icon: Table2,
    desc: "Dynamic formula modeling, lookup functions & pivot charts",
    color: {
      bg: "bg-[#0A6B0A]/10",
      text: "text-[#0A6B0A]",
      border: "border-[#0A6B0A]/20",
      accent: "#0A6B0A",
    },
  },
  {
    key: "database",
    name: "Database Design & SQL",
    shortName: "SQL",
    badge: "SQL",
    icon: Database,
    desc: "3NF relational schema normalization, constraints & queries",
    color: {
      bg: "bg-[#B45309]/10",
      text: "text-[#B45309]",
      border: "border-[#B45309]/20",
      accent: "#B45309",
    },
  },
  {
    key: "programming",
    name: "Programming & Logic",
    shortName: "Logic",
    badge: "Python / ZIP",
    icon: Code2,
    desc: "Modular object-oriented design, test execution & efficiency",
    color: {
      bg: "bg-[#6D28D9]/10",
      text: "text-[#6D28D9]",
      border: "border-[#6D28D9]/20",
      accent: "#6D28D9",
    },
  },
];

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

export default function StudentDashboard() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeExam, setActiveExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [subRes, examRes] = await Promise.all([
          submissionsApi.list(),
          examsApi.list(),
        ]);
        const rawSubs = subRes?.data;
        const subList: any[] = Array.isArray(rawSubs)
          ? rawSubs
          : rawSubs && Array.isArray((rawSubs as any).data)
          ? (rawSubs as any).data
          : [];
        setSubmissions(subList);

        const rawExams = examRes?.data;
        const examList: any[] = Array.isArray(rawExams)
          ? rawExams
          : rawExams && Array.isArray((rawExams as any).data)
          ? (rawExams as any).data
          : [];
        const active = examList.find((e: any) => e.status === "active");
        setActiveExam(
          active ?? {
            id: 1,
            name: "Practical Revalida Examination 2026 — Midyear",
            code: "REV-2026-MY",
            status: "active",
          }
        );
      } catch {
        const mockSubs = [
          {
            id: 412,
            skill_area: "word",
            status: "graded",
            files: [{ original_name: "FERRER_WordTask.docx" }],
            final_score: { final_score: 87 },
            created_at: "2026-07-21T09:14:00",
          },
          {
            id: 428,
            skill_area: "spreadsheet",
            status: "graded",
            files: [{ original_name: "FERRER_SalesSummary.xlsx" }],
            final_score: { final_score: 91 },
            created_at: "2026-07-21T13:47:00",
          },
          {
            id: 441,
            skill_area: "programming",
            status: "provisional",
            files: [{ original_name: "FERRER_InventoryQueue.zip" }],
            final_score: { final_score: 78 },
            created_at: "2026-07-22T10:05:00",
          },
          {
            id: 450,
            skill_area: "database",
            status: "submitted",
            files: [{ original_name: "FERRER_DBTask.sql" }],
            created_at: "2026-07-22T14:30:00",
          },
        ];
        setSubmissions(mockSubs);
        setActiveExam({
          id: 1,
          name: "Practical Revalida Examination 2026 — Midyear",
          code: "REV-2026-MY",
          status: "active",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const subList = Array.isArray(submissions) ? submissions : [];

  // For each domain, select the canonical submission: prefer graded/confirmed with final_score, then highest score, then latest
  const getDomainCanonicalSub = (domainKey: string) => {
    const matching = subList.filter((s) => s?.skill_area === domainKey);
    if (matching.length === 0) return null;
    const sorted = [...matching].sort((a, b) => {
      const aScore = a?.final_score?.final_score ?? a?.finalScore?.final_score ?? a?.ai_assessment?.score;
      const bScore = b?.final_score?.final_score ?? b?.finalScore?.final_score ?? b?.ai_assessment?.score;
      const aGraded = a?.status === "graded" || a?.status === "confirmed" || aScore != null;
      const bGraded = b?.status === "graded" || b?.status === "confirmed" || bScore != null;
      if (aGraded && !bGraded) return -1;
      if (!aGraded && bGraded) return 1;
      return (b?.id || 0) - (a?.id || 0);
    });
    return sorted[0];
  };

  const domainSummaries = useMemo(() => {
    return SKILL_DOMAINS.map((domain) => {
      const sub = getDomainCanonicalSub(domain.key);
      const rawScore = sub?.final_score?.final_score ?? sub?.finalScore?.final_score ?? sub?.ai_assessment?.score;
      const score = rawScore != null && !isNaN(Number(rawScore)) ? Number(rawScore) : null;
      const rating = score != null ? getCompetencyRating(score) : null;
      const isCompleted = sub?.status === "graded" || sub?.status === "confirmed" || score != null;
      return {
        ...domain,
        sub,
        score,
        rating,
        isCompleted,
      };
    });
  }, [subList]);

  const completedCount = domainSummaries.filter((d) => d.isCompleted).length;
  const scoredDomains = domainSummaries.filter((d) => d.score != null);
  const avg =
    scoredDomains.length > 0
      ? scoredDomains.reduce((acc, curr) => acc + (curr.score || 0), 0) / scoredDomains.length
      : 0;
  const overallRating = getCompetencyRating(avg);

  const radarData = useMemo(() => {
    return domainSummaries.map((d) => ({
      area: d.shortName,
      score: d.score != null ? d.score : 0,
      fullMark: 100,
    }));
  }, [domainSummaries]);

  const [selectedFilter, setSelectedFilter] = useState<string>("all");

  const filteredSubmissions = useMemo(() => {
    if (selectedFilter === "all") return subList;
    return subList.filter((s) => s?.skill_area === selectedFilter);
  }, [subList, selectedFilter]);

  if (loading) {
    return (
      <AppShell role="student" title="Student Dashboard">
        <div className="flex h-72 items-center justify-center gap-2 text-sm text-[#667085]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span>Loading Revalida assessment status...</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell role="student" title="Student Dashboard">
      <div className="space-y-6">
        {/* Institutional Hero Banner */}
        <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1D2433]">
                  Welcome back, {user?.name?.split(" ")[0] ?? "Candidate"}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0A6B0A]/10 text-[#0A6B0A] border border-[#0A6B0A]/20 px-2.5 py-0.5 text-xs font-bold">
                  <CheckCircle2 size={12} /> Official Candidate
                </span>
              </div>
              <p className="text-xs text-[#667085]">
                Saint Michael College of Caraga &middot; College of Computing and Information Sciences &middot; BS Information Technology
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {activeExam && (
                <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] px-3.5 py-2 text-xs">
                  <Clock size={14} className="text-[#2A4AA8] shrink-0" />
                  <div>
                    <span className="font-mono font-bold text-[#1D2433]">{activeExam.code}</span>
                    <span className="text-[#667085] ml-1.5 hidden sm:inline">&middot; {activeExam.name}</span>
                  </div>
                </div>
              )}

              <Link
                href="/student/results"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
              >
                <Award size={14} />
                <span>Official Results</span>
              </Link>

              <Link
                href="/student/submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
              >
                <Upload size={14} />
                <span>Submit Artifact</span>
              </Link>
            </div>
          </div>

          {/* Milestone Progress Strip */}
          <div className="pt-3 border-t border-[#E4E7EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#1D2433]">
                <Layers size={14} className="text-[#2A4AA8]" />
                <span>{completedCount} of 4 Competencies Complete</span>
              </div>
              <span className="text-[#CBD5E1]">&middot;</span>
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold ${overallRating.badgeCls}`}>
                {completedCount === 4 ? "Revalida Status: Competency Met ✓" : "In Progress"}
              </span>
            </div>

            <div className="flex items-center gap-3 min-w-[200px] sm:max-w-xs w-full">
              <div className="h-2 flex-1 rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0A6B0A] transition-all duration-500"
                  style={{ width: `${(completedCount / 4) * 100}%` }}
                />
              </div>
              <span className="font-mono text-xs font-bold text-[#1D2433] tabular-nums">
                {Math.round((completedCount / 4) * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Main Grid: Differentiated Domain Cards on Left, Competency Profile on Right */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Domain Cards */}
          <div className="lg:col-span-2 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1D2433]">
                Competency Domain Assessments
              </h3>
              <span className="text-xs font-semibold text-[#667085]">
                Standard 75.0% Passing Mark
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {domainSummaries.map((domain) => {
                const sub = domain.sub;
                const Icon = domain.icon;
                const score = domain.score;
                const rating = domain.rating;
                const fileName = sub?.files?.[0]?.original_name;

                return (
                  <div
                    key={domain.key}
                    className="flex flex-col justify-between rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs transition-all hover:border-[#2A4AA8]/40 hover:shadow-sm"
                  >
                    <div className="space-y-3">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${domain.color.bg} ${domain.color.text}`}
                          >
                            <Icon size={18} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#1D2433]">
                              {domain.name}
                            </div>
                            <span className="inline-block rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-mono font-bold text-[#64748B]">
                              {domain.badge}
                            </span>
                          </div>
                        </div>

                        {sub ? (
                          <StatusChip status={sub.status} />
                        ) : (
                          <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#64748B]">
                            Pending
                          </span>
                        )}
                      </div>

                      {/* Scope / Description */}
                      <p className="text-xs text-[#667085] leading-relaxed">
                        {domain.desc}
                      </p>

                      {/* Submitted Work Info */}
                      {sub ? (
                        <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <FileCode size={13} className="text-[#2A4AA8] shrink-0" />
                            <span className="truncate font-mono text-[#1D2433] font-bold" title={fileName}>
                              {fileName || `Artifact #${sub.id}`}
                            </span>
                          </div>
                          <span className="font-mono text-[#94A3B8] text-[11px] shrink-0 tabular-nums">
                            Ref #{sub.id}
                          </span>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 text-center text-xs text-[#667085]">
                          No submission artifact uploaded yet
                        </div>
                      )}
                    </div>

                    {/* Score & Action Footer */}
                    <div className="mt-4 pt-3.5 border-t border-[#E4E7EE] flex items-center justify-between gap-2">
                      <div>
                        {score != null ? (
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-mono text-xl font-extrabold text-[#1D2433] tabular-nums">
                              {score.toFixed(1)}
                            </span>
                            <span className="text-xs font-semibold text-[#667085]">/ 100</span>
                            {rating && (
                              <span className={`ml-1 text-[11px] font-bold ${rating.textCls}`}>
                                &middot; {rating.rating}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs text-[#94A3B8] font-semibold">
                            Score pending evaluation
                          </div>
                        )}
                      </div>

                      {sub ? (
                        <Link
                          href={`/student/results?skill=${domain.key}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#2A4AA8] hover:text-[#1E3576] hover:underline shrink-0"
                        >
                          <span>Review</span>
                          <ArrowRight size={13} />
                        </Link>
                      ) : (
                        <Link
                          href={`/student/submit?skill=${domain.key}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#2A4AA8] hover:text-[#1E3576] hover:underline shrink-0"
                        >
                          <span>Upload</span>
                          <Upload size={13} />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Competency Profile & Mastery Radar */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                <div className="flex items-center gap-2">
                  <Award size={18} className="text-[#2A4AA8]" />
                  <h3 className="text-sm font-bold text-[#1D2433]">
                    Competency Profile
                  </h3>
                </div>
                <span className="text-xs font-bold text-[#0A6B0A] bg-[#0A6B0A]/10 px-2.5 py-0.5 rounded-full border border-[#0A6B0A]/20">
                  {completedCount}/4 Graded
                </span>
              </div>

              {/* Radar Chart */}
              <div className="mt-2 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="70%">
                    <PolarGrid stroke="#E4E7EE" />
                    <PolarAngleAxis
                      dataKey="area"
                      tick={{ fontSize: 11, fill: "#1D2433", fontWeight: 700 }}
                    />
                    <PolarRadiusAxis
                      domain={[0, 100]}
                      tick={false}
                      axisLine={false}
                    />
                    <Radar
                      dataKey="score"
                      stroke="#2A4AA8"
                      fill="#2A4AA8"
                      fillOpacity={0.25}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Overall Average Hero Card */}
            <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#2A4AA8] bg-white shadow-xs">
                  <span className="font-mono text-lg font-extrabold text-[#2A4AA8] tabular-nums">
                    {avg > 0 ? avg.toFixed(0) : "—"}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                    Score
                  </span>
                </div>

                <div>
                  <div className="text-xs font-bold text-[#667085] uppercase tracking-wider">
                    Revalida GPA Average
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#1D2433] tabular-nums mt-0.5">
                    {avg > 0 ? avg.toFixed(1) : "—"}{" "}
                    <span className="text-xs font-normal text-[#667085]">/ 100</span>
                  </div>
                  <span className={`text-xs font-bold ${overallRating.textCls}`}>
                    {overallRating.rating}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#667085] font-semibold">
                  <span>Passing Benchmark</span>
                  <span>75.0 pts</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2A4AA8] transition-all duration-500"
                    style={{ width: `${Math.min(Math.max(avg, 0), 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Domain Breakdown Ranked Bars */}
            <div className="space-y-2 pt-1 border-t border-[#E4E7EE]">
              <div className="text-xs font-bold text-[#1D2433]">
                Competency Breakdown
              </div>
              <div className="space-y-2">
                {domainSummaries.map((d) => (
                  <div key={d.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#475569] font-medium">{d.name}</span>
                      <span className="font-mono font-bold text-[#1D2433] tabular-nums">
                        {d.score != null ? `${d.score.toFixed(1)} pts` : "—"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${d.score != null ? Math.min(d.score, 100) : 0}%`,
                          backgroundColor: d.color.accent,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Submissions Audit Log */}
        <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden space-y-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E7EE] p-5">
            <div>
              <h3 className="text-sm font-bold text-[#1D2433]">
                Submission &amp; Verification Audit Log
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                Real-time audit trail of all uploaded Revalida assessment artifacts
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/student/tracking"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2A4AA8] hover:text-[#1E3576] hover:underline"
              >
                <span>Live Pipeline Tracker</span>
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 px-5 py-3 border-b border-[#E4E7EE] bg-[#F8FAFC]">
            {[
              { key: "all", label: "All Artifacts" },
              { key: "word", label: "Word" },
              { key: "spreadsheet", label: "Spreadsheet" },
              { key: "database", label: "Database" },
              { key: "programming", label: "Programming" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSelectedFilter(tab.key)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
                  selectedFilter === tab.key
                    ? "bg-[#2A4AA8] text-white shadow-xs"
                    : "bg-white text-[#667085] border border-[#E4E7EE] hover:text-[#1D2433]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-[#667085]">
              No examination outputs found for this filter.{" "}
              <Link href="/student/submit" className="text-[#2A4AA8] font-bold underline">
                Upload your output
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E4E7EE] text-[#667085] font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-5">Artifact &amp; Submission Ref</th>
                    <th className="py-3 px-4">Domain Assessment</th>
                    <th className="py-3 px-4">Submission Timestamp</th>
                    <th className="py-3 px-4 text-center">Score</th>
                    <th className="py-3 px-4 text-center">Competency Rating</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EE]">
                  {filteredSubmissions.map((s: any, idx: number) => {
                    const domainMatch = SKILL_DOMAINS.find((d) => d.key === s.skill_area);
                    const Icon = domainMatch?.icon ?? FileText;
                    const scoreVal = s?.final_score?.final_score ?? s?.finalScore?.final_score ?? s?.ai_assessment?.score;
                    const scoreNum = scoreVal != null && !isNaN(Number(scoreVal)) ? Number(scoreVal) : null;
                    const subRating = scoreNum != null ? getCompetencyRating(scoreNum) : null;

                    return (
                      <tr
                        key={s.id}
                        className={idx % 2 === 1 ? "bg-[#F8FAFC]/40 hover:bg-[#F1F5F9]" : "bg-white hover:bg-[#F8FAFC]"}
                      >
                        <td className="py-3.5 px-5 font-medium text-[#1D2433]">
                          <div className="truncate max-w-[240px] font-bold text-[#1D2433]" title={s.files?.[0]?.original_name}>
                            {s.files?.[0]?.original_name ?? `Artifact #${s.id}`}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#64748B] border border-[#E2E8F0]">
                              {domainMatch?.badge ?? "FILE"}
                            </span>
                            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                              Ref #{s.id}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#1D2433]">
                            <Icon size={14} className={domainMatch?.color.text ?? "text-[#2A4AA8]"} />
                            {domainMatch?.name ?? s.skill_area}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[#667085] tabular-nums whitespace-nowrap">
                          {s.created_at ? (
                            <>
                              {new Date(s.created_at).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                              <span className="text-[#94A3B8] ml-1.5">
                                {new Date(s.created_at).toLocaleTimeString(undefined, {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center font-mono font-bold text-[#1D2433] tabular-nums whitespace-nowrap">
                          {scoreNum != null ? (
                            <span>
                              <span className="text-sm font-extrabold">{scoreNum.toFixed(1)}</span>
                              <span className="text-[11px] text-[#667085]"> / 100</span>
                            </span>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {subRating ? (
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${subRating.badgeCls}`}>
                              {subRating.rating}
                            </span>
                          ) : (
                            <span className="text-[#94A3B8] text-xs font-medium">Pending</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <StatusChip status={s.status} />
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-3">
                            <Link
                              href={`/student/tracking?id=${s.id}`}
                              className="font-bold text-xs text-[#667085] hover:text-[#1D2433] transition-colors"
                            >
                              Track
                            </Link>
                            <Link
                              href={`/student/results?skill=${s.skill_area}`}
                              className="font-bold text-xs text-[#2A4AA8] hover:text-[#1E3576] transition-colors"
                            >
                              Rubric &rarr;
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
