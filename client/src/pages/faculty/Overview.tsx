import AppShell from "@/components/saras/AppShell";
import { facultyApi, analyticsApi, examsApi } from "@/api/services";
import type { Exam } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "wouter";
import { ChevronRight, Loader2, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

interface ReviewItem {
  id: number;
  skill_area: string;
  status: string;
  student?: { name: string };
  ai_assessment?: { score: number | null; confidence: number | null };
}

interface KpiData {
  total_submissions?: number;
  graded?: number;
  avg_score?: number | string | null;
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    graded: "bg-[#BFF5D9] text-[#0A6B0A]",
    provisional: "bg-[#FEF3C7] text-[#B45309]",
    ai_grading: "bg-[#DBEAFE] text-[#1D4ED8]",
    submitted: "bg-[#EDE9FE] text-[#6D28D9]",
    pending: "bg-[#F3F4F6] text-[#6B7280]",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>{status?.replace("_", " ")}</span>;
}

export default function FacultyOverview() {
  const { user } = useAuth();
  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // Fetch review queue and exam list in parallel
        const [queueRes, examsRes] = await Promise.all([
          facultyApi.getReviewQueue(),
          examsApi.list(),
        ]);
        setQueue(queueRes.data as ReviewItem[]);

        // Use the first active exam for KPIs, fall back to first exam
        const exams = examsRes.data as Exam[];
        const activeExam = exams.find(e => e.status === 'active') ?? exams[0];
        if (activeExam) {
          const analyticsRes = await analyticsApi.examOverview(activeExam.id);
          setKpis(analyticsRes.data as KpiData);
        }
      } catch {
        toast.error("Failed to load faculty dashboard.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return (
    <AppShell role="faculty" title="Faculty Overview">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  const stats = [
    { label: "Total Submissions", value: kpis?.total_submissions ?? 0, icon: CheckCircle2, color: "text-[#2A4AA8]" },
    { label: "Pending Review", value: queue.length, icon: Clock, color: "text-amber-500" },
    { label: "Graded", value: kpis?.graded ?? 0, icon: CheckCircle2, color: "text-[#0A6B0A]" },
    { label: "Avg Score", value: kpis?.avg_score ? Number(kpis.avg_score).toFixed(1) : "—", icon: AlertCircle, color: "text-[#667085]" },
  ];

  return (
    <AppShell role="faculty" title="Faculty Overview">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#1D2433]">Welcome, {user?.name}</h2>
        <p className="text-sm text-[#667085]">SMCC CCIS · Revalida Assessment Dashboard</p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#667085]">{s.label}</span>
              <s.icon size={16} className={s.color} />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1D2433]">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
          <h3 className="text-sm font-semibold text-[#1D2433]">Review Queue</h3>
          <Link href="/faculty/review" className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">View all <ChevronRight size={14} /></Link>
        </div>
        {queue.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions pending review.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Skill Area</th>
                  <th className="px-4 py-3">AI Score</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 10).map((s, i) => (
                  <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                    <td className="px-6 py-3.5 font-medium text-[#1D2433]">{s.student?.name ?? "—"}</td>
                    <td className="px-4 py-3.5 capitalize text-[#667085]">{s.skill_area}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1D2433]">{s.ai_assessment?.score ?? "—"}</td>
                    <td className="px-4 py-3.5 text-[#667085]">{s.ai_assessment?.confidence != null ? s.ai_assessment.confidence + "%" : "—"}</td>
                    <td className="px-4 py-3.5"><StatusChip status={s.status} /></td>
                    <td className="px-6 py-3.5">
                      <Link href={`/faculty/review?id=${s.id}`} className="text-xs font-medium text-[#2A4AA8] hover:underline">Review →</Link>
                    </td>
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
