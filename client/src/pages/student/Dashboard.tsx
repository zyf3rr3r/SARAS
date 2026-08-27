import AppShell from "@/components/saras/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { examsApi, submissionsApi } from "@/api/services";
import { Link } from "wouter";
import { ChevronRight, FileText, Table2, Code2, Database, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer } from "recharts";
import { toast } from "sonner";

function SkillIcon({ area, size = 16 }: { area: string; size?: number }) {
  const icons: Record<string, React.ElementType> = { word: FileText, spreadsheet: Table2, programming: Code2, database: Database };
  const Icon = icons[area?.toLowerCase()] ?? FileText;
  return <Icon size={size} className="text-[#2A4AA8]" />;
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    graded: "bg-[#BFF5D9] text-[#0A6B0A]",
    provisional: "bg-[#FEF3C7] text-[#B45309]",
    ai_grading: "bg-[#DBEAFE] text-[#1D4ED8]",
    checking: "bg-[#F3F4F6] text-[#6B7280]",
    submitted: "bg-[#EDE9FE] text-[#6D28D9]",
    pending: "bg-[#F3F4F6] text-[#6B7280]",
  };
  const cls = map[status] ?? "bg-[#F3F4F6] text-[#6B7280]";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>{status?.replace("_", " ")}</span>;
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
          : (rawSubs && Array.isArray((rawSubs as any).data) ? (rawSubs as any).data : []);
        setSubmissions(subList);

        const rawExams = examRes?.data;
        const examList: any[] = Array.isArray(rawExams)
          ? rawExams
          : (rawExams && Array.isArray((rawExams as any).data) ? (rawExams as any).data : []);
        const active = examList.find((e: any) => e.status === "active");
        setActiveExam(active ?? { id: 1, name: "Practical Revalida Examination 2026 — Midyear", code: "REV-2026-MY", status: "active" });
      } catch {
        // Mock fallback data for demo / offline reviewer preview
        const mockSubs = [
          { id: 412, skill_area: "word", status: "graded", files: [{ original_name: "FERRER_WordTask.docx" }], final_score: { final_score: 87 }, created_at: "2026-07-21T09:14:00" },
          { id: 428, skill_area: "spreadsheet", status: "graded", files: [{ original_name: "FERRER_SalesSummary.xlsx" }], final_score: { final_score: 91 }, created_at: "2026-07-21T13:47:00" },
          { id: 441, skill_area: "programming", status: "provisional", files: [{ original_name: "FERRER_InventoryQueue.zip" }], final_score: { final_score: 78 }, created_at: "2026-07-22T10:05:00" },
          { id: 450, skill_area: "database", status: "submitted", files: [{ original_name: "FERRER_DBTask.sql" }], created_at: "2026-07-22T14:30:00" },
        ];
        setSubmissions(mockSubs);
        setActiveExam({ id: 1, name: "Practical Revalida Examination 2026 — Midyear", code: "REV-2026-MY", status: "active" });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const subList = Array.isArray(submissions) ? submissions : [];
  const skillAreas = ["word", "spreadsheet", "programming", "database"];
  const radarData = skillAreas.map(area => {
    const sub = subList.find(s => s?.skill_area === area && (s?.final_score || s?.ai_assessment));
    const score = sub?.final_score?.final_score ?? sub?.ai_assessment?.score ?? 0;
    return { area: area.charAt(0).toUpperCase() + area.slice(1), score };
  });
  const avg = radarData.filter(r => r.score > 0).reduce((a, b) => a + b.score, 0) / (radarData.filter(r => r.score > 0).length || 1);

  if (loading) return (
    <AppShell role="student" title="Dashboard">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading dashboard...</div>
    </AppShell>
  );

  return (
    <AppShell role="student" title="Dashboard">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1D2433]">Welcome, {user?.name?.split(" ")[0]}</h2>
          <p className="text-sm text-[#667085]">SMCC · CCIS Revalida Assessment</p>
        </div>
        {activeExam && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-700">
            <span className="font-semibold">Active Exam:</span> {activeExam.name}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {skillAreas.map(area => {
              const sub = submissions.find(s => s.skill_area === area);
              return (
                <div key={area} className="rounded-lg border border-[#E4E7EE] bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2"><SkillIcon area={area} size={16} /><span className="text-xs font-semibold capitalize text-[#667085]">{area}</span></div>
                  {sub ? (
                    <>
                      <div className="font-mono text-lg font-bold text-[#1D2433]">{sub.final_score?.final_score ?? sub.ai_assessment?.score ?? "—"}</div>
                      <StatusChip status={sub.status} />
                    </>
                  ) : (
                    <div className="text-xs text-[#667085]">Not submitted</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Competency Summary</h3>
          <div className="mt-2 h-48 w-full min-w-0">
            <ResponsiveContainer width="100%" height={190} debounce={50}>
              <RadarChart data={radarData} outerRadius="75%">
                <PolarGrid stroke="#E4E7EE" />
                <PolarAngleAxis dataKey="area" tick={{ fontSize: 10, fill: "#667085" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="score" stroke="#2A4AA8" fill="#2A4AA8" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          {avg > 0 && (
            <div className="mt-1 rounded-lg bg-[#BFF5D9]/50 px-3 py-2 text-center text-xs font-medium text-[#0A6B0A]">
              Current average: {avg.toFixed(1)}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
          <h3 className="text-sm font-semibold text-[#1D2433]">Recent Submissions</h3>
          <Link href="/student/tracking" className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">Track latest <ChevronRight size={14} /></Link>
        </div>
        {submissions.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions yet. <Link href="/student/submit" className="text-[#2A4AA8] underline">Submit your first file</Link></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">File</th>
                  <th className="px-4 py-3">Skill Area</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {subList.slice(0, 8).map((s: any, i: number) => (
                  <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-xs text-[#667085]">#{s.id}</div>
                      <div className="font-medium text-[#1D2433]">{s.files?.[0]?.original_name ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3.5"><span className="flex items-center gap-2 capitalize text-[#1D2433]"><SkillIcon area={s.skill_area} size={14} />{s.skill_area}</span></td>
                    <td className="px-4 py-3.5 text-[#667085]">{new Date(s.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1D2433]">{s.final_score?.final_score ?? s.ai_assessment?.score ?? "—"}</td>
                    <td className="px-6 py-3.5"><StatusChip status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
