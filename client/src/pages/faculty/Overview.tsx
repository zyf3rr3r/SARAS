import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { proctorApi, analyticsApi, examsApi, sessionApi, resultsApi, type Exam, type ActiveAssessmentSession } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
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
  RotateCcw,
  ShieldAlert,
  Monitor,
  Download,
  AlertTriangle,
  RefreshCw,
  Calendar,
} from "lucide-react";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface ReviewItem {
  id: number;
  student_id?: number;
  exam_id?: number;
  skill_area: string;
  status: string;
  student?: { id: number; name: string };
  exam?: { id: number; name: string; code: string };
  ai_assessment?: { score: number | null; confidence: number | null };
}

export interface OverviewKpiData {
  total?: number;
  total_submissions?: number;
  graded?: number;
  avg_score?: number | string | null;
}

export async function fetchOverviewResources(options: {
  cycleId?: number;
  canMonitorSessions: boolean;
  getReviewQueue?: typeof proctorApi.getReviewQueue;
  listExams?: typeof examsApi.list;
  listActiveSessions?: typeof sessionApi.listActive;
}) {
  const getReviewQueue = options.getReviewQueue ?? proctorApi.getReviewQueue;
  const listExams = options.listExams ?? examsApi.list;
  const listActiveSessions = options.listActiveSessions ?? sessionApi.listActive;

  return Promise.all([
    getReviewQueue(),
    listExams(),
    options.canMonitorSessions
      ? listActiveSessions({ school_year_id: options.cycleId }).catch(() => ({ data: [] }))
      : Promise.resolve({ data: [] as ActiveAssessmentSession[] }),
  ]);
}

export function computeOverviewMetrics(
  kpis: OverviewKpiData | null,
  filteredQueue: Array<{ status: string }>
) {
  const total = kpis?.total ?? kpis?.total_submissions ?? filteredQueue.length;
  const graded = kpis?.graded ?? 0;
  const pending = filteredQueue.filter(
    (s) => !["graded", "confirmed"].includes(s.status)
  ).length;
  const avg = kpis?.avg_score != null ? Number(kpis.avg_score).toFixed(1) : "-";
  const progressPct = total > 0 ? Math.round((graded / total) * 100) : 0;
  return { total, graded, pending, avg, progressPct };
}

export default function ProctorOverview() {
  const { user, can } = useAuth();
  const { selectedCycle } = useSchoolYear();
  const canMonitorSessions = can("can_monitor_sessions");
  const isOversight = user?.role === "dean" || user?.role === "program_chair";
  const isAdmin = user?.role === "admin" || user?.role === "edp";

  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const [activeSessions, setActiveSessions] = useState<ActiveAssessmentSession[]>([]);
  const [kpis, setKpis] = useState<OverviewKpiData | null>(null);
  const [availableExams, setAvailableExams] = useState<Exam[]>([]);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const activeExamIdRef = useRef<number | null>(null);

  useEffect(() => {
    activeExamIdRef.current = activeExam?.id ?? null;
  }, [activeExam]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Session Reset Modal state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<ActiveAssessmentSession | null>(null);
  const [resetReason, setResetReason] = useState("Workstation hardware failure / seat transfer");
  const [isResetting, setIsResetting] = useState(false);
  const [downloadingStudentId, setDownloadingStudentId] = useState<number | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);

    try {
      const cycleId = selectedCycle?.id;

      const [queueRes, examsRes, sessionsRes] = await fetchOverviewResources({
        cycleId,
        canMonitorSessions,
      });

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
      const scopedExams = cycleId
        ? exams.filter((exam) => Number(exam.revalida_cycle_id) === Number(cycleId))
        : exams;
      setAvailableExams(scopedExams);

      const currentId = activeExamIdRef.current;
      const resolvedExam =
        (currentId ? scopedExams.find((e) => e.id === currentId) : undefined) ??
        (scopedExams.length > 0 ? scopedExams[0] : null);
      setActiveExam(resolvedExam);

      const rawSessions = sessionsRes?.data;
      const sessionList: ActiveAssessmentSession[] = Array.isArray(rawSessions)
        ? rawSessions
        : [];
      setActiveSessions(sessionList);

      if (resolvedExam) {
        try {
          const analyticsRes = await analyticsApi.examOverview(resolvedExam.id);
          setKpis(analyticsRes?.data as OverviewKpiData);
        } catch {
          setKpis({ total_submissions: queueList.length, graded: 0, avg_score: null });
        }
      } else {
        setKpis({ total_submissions: queueList.length, graded: 0, avg_score: null });
      }
    } catch (error: any) {
      setLoadError(
        error?.response?.status === 403
          ? "You do not have access to this exam data. Ask an administrator to check your roster assignment."
          : "Proctor data could not be loaded. Check your connection and try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCycle, canMonitorSessions]);

  const handleExamChange = async (examId: number) => {
    const selected = availableExams.find((e) => e.id === examId) ?? null;
    setActiveExam(selected);
    if (selected) {
      try {
        const analyticsRes = await analyticsApi.examOverview(selected.id);
        setKpis(analyticsRes?.data as OverviewKpiData);
      } catch {
        setKpis({ total_submissions: queue.length, graded: 0, avg_score: null });
      }
    } else {
      setKpis({ total_submissions: queue.length, graded: 0, avg_score: null });
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenResetModal = (session: ActiveAssessmentSession) => {
    setSelectedSession(session);
    setResetReason("Workstation hardware failure / seat transfer");
    setResetModalOpen(true);
  };

  const handleConfirmReset = async () => {
    if (!selectedSession) return;
    setIsResetting(true);
    try {
      await sessionApi.reset(selectedSession.id, resetReason);
      toast.success(
        `Active session for ${selectedSession.student?.name ?? "student"} has been reset. Candidate may resume on an authorized workstation.`
      );
      setResetModalOpen(false);
      setSelectedSession(null);
      await loadData(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to reset session. Please try again.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleDownloadPdf = async (studentId: number, studentName: string, examId?: number) => {
    const targetExamId = examId ?? activeExam?.id;
    if (!selectedCycle?.id || !targetExamId) {
      toast.error("Select an exact Revalida cycle and examination before downloading a result.");
      return;
    }
    setDownloadingStudentId(studentId);
    try {
      const res = await resultsApi.downloadIndividualPdf(studentId, selectedCycle.id, targetExamId);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `SARAS_Revalida_Result_${studentName.replace(/\s+/g, "_")}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Result PDF for ${studentName} downloaded successfully.`);
    } catch (err: any) {
      if (err.response?.status === 403) {
        toast.error("This student result has not been released or is outside your supervised cohort.");
      } else {
        toast.error("Failed to download student result PDF.");
      }
    } finally {
      setDownloadingStudentId(null);
    }
  };

  if (loading) {
    return (
      <AppShell title="Proctor Overview">
        <div className="flex h-72 items-center justify-center gap-2 text-sm text-[#667085]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span>Loading supervision dashboard...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell title="Proctor Overview">
        <div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {loadError}
        </div>
      </AppShell>
    );
  }

  const filteredQueue = activeExam
    ? queue.filter((s) => !s.exam_id || Number(s.exam_id) === Number(activeExam.id))
    : queue;

  const { total, graded, pending, avg, progressPct } = computeOverviewMetrics(
    kpis,
    filteredQueue
  );

  const pageTitle = isAdmin
    ? "Supervision Overview"
    : isOversight
      ? "Academic Oversight Overview"
      : "Proctor Overview";
  const roleBadge = isAdmin
    ? "EDP Administrator"
    : isOversight
      ? "Dean / Program Chair"
      : "Proctor Evaluator";

  return (
    <AppShell title={pageTitle}>
      {/* Header Greeting & Session Context */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm md:flex-row md:items-center min-w-0 w-full max-w-full text-white">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Welcome, {user?.name ?? "Proctor"}
            </h2>
            <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
              {roleBadge}
            </span>
          </div>
          <p className="mt-1 text-xs text-white/75">
            SMCC · College of Computing and Information Sciences
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto min-w-0">
          {selectedCycle && (
            <div className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs shadow-2xs">
              <span className="font-semibold text-white/80 shrink-0">SY:</span>
              <span className="font-mono font-bold text-[#F5D000] shrink-0 tabular-nums">
                {selectedCycle.school_year_label ?? "2026-2027"}
              </span>
            </div>
          )}

          {availableExams.length > 1 ? (
            <div className="flex items-center gap-1.5 min-w-0 max-w-full">
              <label htmlFor="proctor-exam-select" className="text-xs font-semibold text-white/80 shrink-0">
                Exam:
              </label>
              <select
                id="proctor-exam-select"
                value={activeExam?.id ?? ""}
                onChange={(e) => handleExamChange(Number(e.target.value))}
                aria-label="Select examination"
                className="h-11 w-full sm:w-auto min-w-0 max-w-full sm:max-w-xs truncate rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white shadow-2xs outline-none focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] cursor-pointer backdrop-blur-xs"
              >
                {availableExams.map((exam) => (
                  <option key={exam.id} value={exam.id} className="bg-[#1E3576] text-white">
                    {exam.code} - {exam.name}
                  </option>
                ))}
              </select>
            </div>
          ) : activeExam ? (
            <div className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs shadow-2xs">
              <span className="font-semibold text-white/80 shrink-0">Exam:</span>
              <span className="font-bold text-white truncate max-w-[200px]" title={activeExam.name}>
                {activeExam.code}
              </span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin text-[#F5D000]" : "text-white"} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {availableExams.length === 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-600 shrink-0" />
          <span>No exams found for {selectedCycle?.school_year_label ?? "this school year"}.</span>
        </div>
      )}

      {/* Cohort Evaluation Progress Strip */}
      <div className="mb-6 rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#E4E7EE] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div>
            <span className="text-xs font-bold text-[#1D2433]">Grading Progress</span>
            <span className="ml-2 text-xs text-[#667085] tabular-nums">
              ({graded} of {total} confirmed · {progressPct}%)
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
            <div className="text-xs font-semibold text-[#667085]">Submissions</div>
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
            <div className="text-xs font-semibold text-[#0A6B0A]">Confirmed</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0A6B0A] tabular-nums">
              {graded}
            </div>
          </div>
          <div className="p-4 sm:p-5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#2A4AA8]">Average Score</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#2A4AA8] tabular-nums">
              {avg}
            </div>
          </div>
        </div>
      </div>

      {/* Active Exam Sessions Monitoring (Proctors & EDP only) */}
      {canMonitorSessions && (
      <div className="mb-6 rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E4E7EE] px-5 py-3.5 bg-[#F8FAFC] gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
              <Monitor size={15} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1D2433]">
                Active Exam Sessions
              </h3>
              <p className="text-xs text-[#667085]">
                Reset a locked session if a student needs to switch computers.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            {activeSessions.length} Active
          </span>
        </div>

        {activeSessions.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-[#667085]">
            <CheckCircle2 size={24} className="mx-auto mb-2 text-[#0A6B0A]" />
            <p className="font-bold text-[#1D2433]">No Active Exam Sessions</p>
            <p className="mt-0.5">No students are currently signed in to an active exam session.</p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full min-w-0">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] font-semibold text-[#667085]">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Workstation / IP</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Last Active</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {activeSessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-5 py-3 font-medium text-[#1D2433]">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3576] text-xs font-bold text-white">
                          {sess.student?.name?.charAt(0) ?? "S"}
                        </div>
                        <div>
                          <div className="font-bold text-[#1D2433]">{sess.student?.name ?? "Student"}</div>
                          <div className="font-mono text-[10px] text-[#667085] tabular-nums">ID #{sess.student_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      <div className="font-mono text-xs tabular-nums">{sess.ip_address ?? "Local Lab Host"}</div>
                      <div className="text-[10px] text-[#667085] truncate max-w-[150px]" title={sess.device_info ?? ""}>
                        {sess.device_info ? sess.device_info.slice(0, 30) + "..." : "Lab Workstation"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#475569] tabular-nums">
                      {new Date(sess.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#0A6B0A] tabular-nums">
                      {new Date(sess.last_activity_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#BFF5D9]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#0A6B0A] border border-[#0A6B0A]/20">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0A6B0A]" />
                        ACTIVE
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenResetModal(sess)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D92D20]/30 bg-[#FEE2E2]/60 px-3 py-1.5 text-xs font-bold text-[#D92D20] hover:bg-[#FEE2E2] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                      >
                        <RotateCcw size={12} />
                        <span>Reset Session</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Proctor Review Queue Table */}
      <div className="rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E7EE] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#1D2433]">Review Queue</h3>
            <p className="text-xs text-[#667085]">
              Submissions awaiting score confirmation or override.
            </p>
          </div>
          <Link
            href="/proctor/review"
            className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[#2A4AA8] hover:underline"
          >
            <span>Open Review Queue</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        {filteredQueue.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#667085]">
            <CheckCircle2 size={32} className="mx-auto mb-2 text-[#0A6B0A]" />
            <p className="font-semibold text-[#1D2433]">All submissions reviewed</p>
            <p className="text-xs text-[#667085] mt-0.5">
              {activeExam
                ? `No submissions pending review for ${activeExam.code}.`
                : "No submissions pending review."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full min-w-0">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] font-semibold text-[#667085]">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">AI Score</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredQueue.slice(0, 10).map((s, i) => (
                  <tr
                    key={s.id}
                    className={i % 2 === 1 ? "bg-[#F8FAFC]/50 hover:bg-[#F1F5F9]" : "bg-white hover:bg-[#F8FAFC]"}
                  >
                    <td className="px-5 py-3 font-medium text-[#1D2433]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3576] text-xs font-bold text-white">
                          {s.student?.name?.charAt(0) ?? "S"}
                        </div>
                        <div>
                          <span className="font-semibold text-[#1D2433]">{s.student?.name ?? "-"}</span>
                          {s.exam?.code && (
                            <span className="block font-mono text-[10px] text-[#667085]">{s.exam.code}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize font-medium text-[#475569]">
                      {s.skill_area.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#1D2433] tabular-nums">
                      {s.ai_assessment?.score ?? "-"}{" "}
                      <span className="text-xs text-[#94A3B8]">{s.ai_assessment?.score != null ? "pts" : ""}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B] tabular-nums">
                      {s.ai_assessment?.confidence != null
                        ? `${s.ai_assessment.confidence}%`
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={s.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {s.student?.id && (
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(s.student!.id, s.student!.name, s.exam_id ?? s.exam?.id)}
                            disabled={downloadingStudentId === s.student?.id}
                            title="Download student result PDF"
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-bold text-[#1D2433] hover:bg-[#F6F7FB] transition-colors"
                          >
                            {downloadingStudentId === s.student?.id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Download size={12} className="text-[#2A4AA8]" />
                            )}
                            <span className="hidden sm:inline">PDF</span>
                          </button>
                        )}
                        <Link
                          href={`/proctor/review?id=${s.id}`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
                        >
                          <span>{s.status === "graded" || s.status === "confirmed" ? "Review" : "Evaluate"}</span>
                          <ChevronRight size={12} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Session Reset Confirmation Dialog */}
      <Dialog open={resetModalOpen} onOpenChange={setResetModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#D92D20]/30 bg-white p-5 sm:p-6 shadow-2xl">
          <DialogHeader className="border-b border-[#E4E7EE] pb-4 text-left">
            <DialogTitle className="flex items-center gap-2 text-lg font-black text-[#1D2433]">
              <ShieldAlert size={18} className="text-[#D92D20] shrink-0" />
              <span>Reset Student Session</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#667085] mt-1">
              Unlock this student's login without losing uploaded files.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4 text-xs text-[#1D2433]">
            <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Student:</span>
                <span className="font-bold text-[#1D2433] text-right">{selectedSession?.student?.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Student ID:</span>
                <span className="font-mono font-bold text-[#1D2433] tabular-nums">{selectedSession?.student_id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Started:</span>
                <span className="font-mono text-[#1D2433] tabular-nums">
                  {selectedSession?.started_at ? new Date(selectedSession.started_at).toLocaleTimeString() : "-"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-[#1D2433] block">
                Reason for Reset (Audit Log)
              </label>
              <textarea
                rows={3}
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
                placeholder="e.g. Computer freeze, power loss, or seat transfer"
                className="w-full rounded-xl border border-[#E4E7EE] p-2.5 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none"
              />
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 leading-relaxed">
              Resetting clears the previous device lock so the student can sign in on another computer. Uploaded files are kept.
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-[#E4E7EE] pt-4">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-[44px] w-full sm:w-auto rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={isResetting}
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D92D20] px-4 py-2 text-xs font-bold text-white hover:bg-[#b91c1c] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              {isResetting ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
              <span>Confirm Reset</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
