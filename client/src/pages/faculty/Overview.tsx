import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { facultyApi, analyticsApi, examsApi } from "@/api/services";
import type { Exam } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "wouter";
import {
  ChevronRight,
  Loader2,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  BarChart3,
  ExternalLink,
  Users,
} from "lucide-react";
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

export default function FacultyOverview() {
  const { user } = useAuth();
  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [queueRes, examsRes] = await Promise.all([
          facultyApi.getReviewQueue(),
          examsApi.list(),
        ]);
        const rawQueue = queueRes?.data;
        const queueList: ReviewItem[] = Array.isArray(rawQueue)
          ? rawQueue
          : rawQueue && Array.isArray((rawQueue as any).data)
          ? (rawQueue as any).data
          : [];
        setQueue(queueList);

        const rawExams = examsRes?.data;
        const exams: Exam[] = Array.isArray(rawExams)
          ? rawExams
          : rawExams && Array.isArray((rawExams as any).data)
          ? (rawExams as any).data
          : [];
        const active = exams.find((e) => e.status === "active") ?? exams[0];
        setActiveExam(active ?? null);

        if (active) {
          const analyticsRes = await analyticsApi.examOverview(active.id);
          setKpis(analyticsRes?.data as KpiData);
        } else {
          setKpis({ total_submissions: queueList.length, graded: 0, avg_score: null });
        }
      } catch {
        const mockQueue: ReviewItem[] = [
          {
            id: 1,
            skill_area: "programming",
            status: "provisional",
            student: { name: "Frenzel RG T. Ferrer" },
            ai_assessment: { score: 78, confidence: 88 },
          },
          {
            id: 2,
            skill_area: "database",
            status: "provisional",
            student: { name: "Maria Angelica P. Sabornido" },
            ai_assessment: { score: 85, confidence: 91 },
          },
          {
            id: 3,
            skill_area: "word",
            status: "provisional",
            student: { name: "John Rey C. Villanueva" },
            ai_assessment: { score: 82, confidence: 89 },
          },
          {
            id: 4,
            skill_area: "spreadsheet",
            status: "provisional",
            student: { name: "Blessy Mae O. Alingig" },
            ai_assessment: { score: 94, confidence: 96 },
          },
        ];
        setQueue(mockQueue);
        setKpis({ total_submissions: 42, graded: 34, avg_score: 84.6 });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <AppShell role="faculty" title="Proctor Overview">
        <div className="flex h-72 items-center justify-center gap-2 text-sm text-[#667085]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span>Loading proctor review queue...</span>
        </div>
      </AppShell>
    );
  }

  const total = kpis?.total_submissions ?? queue.length;
  const graded = kpis?.graded ?? 0;
  const pending = queue.length;
  const avg = kpis?.avg_score ? Number(kpis.avg_score).toFixed(1) : "—";
  const progressPct = total > 0 ? Math.round((graded / total) * 100) : 0;

  return (
    <AppShell role="faculty" title="Proctor Overview">
      {/* Header Greeting & Session Context */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs md:flex-row md:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2433]">
            Welcome, {user?.name ?? "Evaluator"}
          </h2>
          <p className="mt-0.5 text-xs text-[#667085]">
            Saint Michael College of Caraga &middot; CCIS Examination Board
          </p>
        </div>

        {activeExam && (
          <div className="flex items-center gap-2 rounded-lg border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 px-3 py-1.5 text-xs">
            <span className="font-semibold text-[#1E3576]">Active Exam:</span>
            <span className="font-mono font-bold text-[#2A4AA8]">{activeExam.code}</span>
            <span className="text-[#64748B] truncate max-w-[200px]">&mdash; {activeExam.name}</span>
          </div>
        )}
      </div>

      {/* Integrated Evaluation Command Strip (Replacing Card Soup) */}
      <div className="mb-6 rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#E4E7EE] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div>
            <span className="text-xs font-bold text-[#1D2433]">Cohort Evaluation Progress</span>
            <span className="ml-2 text-xs text-[#667085] tabular-nums">
              ({graded} of {total} submissions confirmed &middot; {progressPct}%)
            </span>
          </div>
          <div className="w-full sm:w-48 h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2A4AA8] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EE] sm:grid-cols-4">
          <div className="p-4 sm:p-5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#667085]">Total Submissions</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {total}
            </div>
          </div>
          <div className="p-4 sm:p-5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#B45309]">Pending Review</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#B45309] tabular-nums">
              {pending}
            </div>
          </div>
          <div className="p-4 sm:p-5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#0A6B0A]">Confirmed Graded</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0A6B0A] tabular-nums">
              {graded}
            </div>
          </div>
          <div className="p-4 sm:p-5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#2A4AA8]">Mean Cohort Score</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#2A4AA8] tabular-nums">
              {avg}
            </div>
          </div>
        </div>
      </div>

      {/* Review Queue Table */}
      <div className="rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#1D2433]">Proctor Review Queue</h3>
            <p className="text-xs text-[#667085]">
              AI provisional evaluations requiring proctor verification or override
            </p>
          </div>
          <Link
            href="/faculty/review"
            className="flex items-center gap-1 text-xs font-semibold text-[#2A4AA8] hover:underline"
          >
            <span>Review Workstation</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        {queue.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#667085]">
            <CheckCircle2 size={32} className="mx-auto mb-2 text-[#0A6B0A]" />
            <p className="font-semibold text-[#1D2433]">All submissions verified</p>
            <p className="text-xs text-[#667085] mt-0.5">No submissions currently pending proctor review.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] font-semibold text-[#667085]">
                  <th className="px-5 py-3">Student Examinee</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">AI Provisional Score</th>
                  <th className="px-4 py-3">Model Confidence</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {queue.slice(0, 10).map((s, i) => (
                  <tr
                    key={s.id}
                    className={i % 2 === 1 ? "bg-[#F8FAFC]/50 hover:bg-[#F1F5F9]" : "bg-white hover:bg-[#F8FAFC]"}
                  >
                    <td className="px-5 py-3 font-medium text-[#1D2433]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3576] text-xs font-bold text-white">
                          {s.student?.name?.charAt(0) ?? "S"}
                        </div>
                        <span className="font-semibold text-[#1D2433]">{s.student?.name ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize font-medium text-[#475569]">
                      {s.skill_area}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#1D2433] tabular-nums">
                      {s.ai_assessment?.score ?? "—"}{" "}
                      <span className="text-xs text-[#94A3B8]">/100</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B] tabular-nums">
                      {s.ai_assessment?.confidence != null
                        ? `${s.ai_assessment.confidence}%`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={s.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/faculty/review?id=${s.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2A4AA8] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
                      >
                        <span>Evaluate</span>
                        <ChevronRight size={12} />
                      </Link>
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
