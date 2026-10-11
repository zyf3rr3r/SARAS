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
import { useState, useEffect, useCallback } from "react";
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
  skill_area: string;
  status: string;
  student?: { id: number; name: string };
  ai_assessment?: { score: number | null; confidence: number | null };
}

interface KpiData {
  total_submissions?: number;
  graded?: number;
  avg_score?: number | string | null;
}

export default function ProctorOverview() {
  const { user } = useAuth();
  const { selectedCycle } = useSchoolYear();

  const [queue, setQueue] = useState<ReviewItem[]>([]);
  const [activeSessions, setActiveSessions] = useState<ActiveAssessmentSession[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);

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

      const [queueRes, examsRes, sessionsRes] = await Promise.all([
        proctorApi.getReviewQueue(),
        examsApi.list(),
        sessionApi.listActive({ school_year_id: cycleId }),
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
      const scopedExams = cycleId
        ? exams.filter((exam) => Number(exam.revalida_cycle_id) === Number(cycleId))
        : [];
      const active = scopedExams.length === 1 ? scopedExams[0] : null;
      if (scopedExams.length > 1) {
        setLoadError("More than one examination is assigned to this cycle. Select an exact examination before using official-result actions.");
      }
      setActiveExam(active ?? null);

      const rawSessions = sessionsRes?.data;
      const sessionList: ActiveAssessmentSession[] = Array.isArray(rawSessions)
        ? rawSessions
        : [];
      setActiveSessions(sessionList);

      if (active) {
        const analyticsRes = await analyticsApi.examOverview(active.id);
        setKpis(analyticsRes?.data as KpiData);
      } else {
        setKpis({ total_submissions: queueList.length, graded: 0, avg_score: null });
      }
    } catch (error: any) {
      console.error("Proctor data error:", error);
      setLoadError(
        error?.response?.status === 403
          ? "You do not have access to this exam data. Ask an administrator to check your roster assignment."
          : "Proctor data could not be loaded. Check your connection and try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCycle]);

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

  const handleDownloadPdf = async (studentId: number, studentName: string) => {
    if (!selectedCycle?.id || !activeExam?.id) {
      toast.error("Select an exact Revalida cycle and examination before downloading a result.");
      return;
    }
    setDownloadingStudentId(studentId);
    try {
      const res = await resultsApi.downloadIndividualPdf(studentId, selectedCycle.id, activeExam.id);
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
      <AppShell role="proctor" title="Proctor Overview">
        <div className="flex h-72 items-center justify-center gap-2 text-sm text-[#667085]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span>Loading proctor supervision dashboard...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell role="proctor" title="Proctor Overview">
        <div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {loadError}
        </div>
      </AppShell>
    );
  }

  const total = kpis?.total_submissions ?? queue.length;
  const graded = kpis?.graded ?? 0;
  const pending = queue.length;
  const avg = kpis?.avg_score ? Number(kpis.avg_score).toFixed(1) : "-";
  const progressPct = total > 0 ? Math.round((graded / total) * 100) : 0;

  return (
    <AppShell role="proctor" title="Proctor Overview">
      {/* Header Greeting & Session Context */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm md:flex-row md:items-center min-w-0 w-full max-w-full text-white">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Welcome, {user?.name ?? "Proctor"}
            </h2>
            <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
              CCIS Proctor
            </span>
          </div>
          <p className="mt-1 text-xs text-white/75">
            Saint Michael College of Caraga · College of Computing and Information Sciences
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeExam && (
            <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs shadow-2xs">
              <span className="font-semibold text-white/80 shrink-0">Revalida SY:</span>
              <span className="font-mono font-bold text-[#F5D000] shrink-0">
                {selectedCycle?.school_year_label ?? "SY 2026-2027"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition-colors"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Cohort Evaluation Progress Strip */}
      <div className="mb-6 rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="border-b border-[#E4E7EE] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div>
            <span className="text-xs font-bold text-[#1D2433]">Cohort Evaluation Progress</span>
            <span className="ml-2 text-xs text-[#667085] tabular-nums">
              ({graded} of {total} submissions confirmed · {progressPct}%)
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

      {/* ACTIVE CANDIDATE ASSESSMENT SESSIONS MONITORING (Adviser Requirement 5) */}
      <div className="mb-6 rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E4E7EE] px-5 py-3.5 bg-[#F8FAFC] gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
              <Monitor size={15} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1D2433]">
                Active Candidate Assessment Sessions
              </h3>
              <p className="text-xs text-[#667085]">
                Single-device session enforcement. Resetting invalidates device token without data loss.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A]">
            <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
            {activeSessions.length} Active {activeSessions.length === 1 ? "Session" : "Sessions"}
          </span>
        </div>

        {activeSessions.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-[#667085]">
            <CheckCircle2 size={24} className="mx-auto mb-2 text-[#0A6B0A]" />
            <p className="font-bold text-[#1D2433]">No Active Examination Sessions</p>
            <p className="mt-0.5">There are currently no candidates actively engaged in test sessions in this cohort.</p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full min-w-0">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] font-semibold text-[#667085]">
                  <th className="px-5 py-3">Student Examinee</th>
                  <th className="px-4 py-3">Workstation / IP</th>
                  <th className="px-4 py-3">Started At</th>
                  <th className="px-4 py-3">Last Heartbeat</th>
                  <th className="px-4 py-3">Session State</th>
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
                          <div className="font-bold text-[#1D2433]">{sess.student?.name ?? "Candidate"}</div>
                          <div className="font-mono text-[10px] text-[#667085]">ID #{sess.student_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      <div className="font-mono text-xs">{sess.ip_address ?? "Local Lab Host"}</div>
                      <div className="text-[10px] text-[#667085] truncate max-w-[150px]" title={sess.device_info ?? ""}>
                        {sess.device_info ? sess.device_info.slice(0, 30) + "..." : "Authorized Device"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#475569]">
                      {new Date(sess.started_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#0A6B0A]">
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
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D92D20]/30 bg-[#FEE2E2]/60 px-3 py-1 text-xs font-bold text-[#D92D20] hover:bg-[#FEE2E2] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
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

      {/* Proctor Review Queue Table */}
      <div className="rounded-xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#1D2433]">Proctor Review Queue</h3>
            <p className="text-xs text-[#667085]">
              AI provisional evaluations requiring proctor verification or score override
            </p>
          </div>
          <Link
            href="/proctor/review"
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
          <div className="overflow-x-auto w-full min-w-0">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] font-semibold text-[#667085]">
                  <th className="px-5 py-3">Student Examinee</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">AI Provisional Score</th>
                  <th className="px-4 py-3">Model Confidence</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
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
                        <span className="font-semibold text-[#1D2433]">{s.student?.name ?? "-"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize font-medium text-[#475569]">
                      {s.skill_area}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#1D2433] tabular-nums">
                      {s.ai_assessment?.score ?? "-"}{" "}
                      <span className="text-xs text-[#94A3B8]">/100</span>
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
                            onClick={() => handleDownloadPdf(s.student!.id, s.student!.name)}
                            disabled={downloadingStudentId === s.student?.id}
                            title="Download student result PDF"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1D2433] hover:bg-[#F6F7FB] transition-colors"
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
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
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

      {/* SESSION RESET CONFIRMATION DIALOG (Adviser Safe Recovery Workflow) */}
      <Dialog open={resetModalOpen} onOpenChange={setResetModalOpen}>
        <DialogContent className="max-w-md rounded-2xl border border-[#D92D20]/30 bg-white p-6 shadow-2xl">
          <DialogHeader className="border-b border-[#E4E7EE] pb-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D92D20]">
              <ShieldAlert size={16} />
              <span>PROCTOR SESSION RECOVERY</span>
            </div>
            <DialogTitle className="text-lg font-black text-[#1D2433] mt-1">
              Reset Student Assessment Session
            </DialogTitle>
            <DialogDescription className="text-xs text-[#667085]">
              Safely unlock candidate login without losing saved progress or uploaded files
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4 text-xs text-[#1D2433]">
            <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Examinee:</span>
                <span className="font-bold text-[#1D2433]">{selectedSession?.student?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Student ID:</span>
                <span className="font-mono font-bold text-[#1D2433]">{selectedSession?.student_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Session Started:</span>
                <span className="font-mono text-[#1D2433]">
                  {selectedSession?.started_at ? new Date(selectedSession.started_at).toLocaleTimeString() : "-"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-[#1D2433] block">
                Reason for Session Reset (Recorded in Audit Log)
              </label>
              <textarea
                rows={3}
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
                placeholder="e.g. Computer hardware freeze, workstation power loss, seat transfer"
                className="w-full rounded-xl border border-[#E4E7EE] p-2.5 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none"
              />
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 leading-relaxed">
              <strong>Non-Destructive Guarantee:</strong> Resetting this session will immediately invalidate the student's old device token so they can log in on an authorized computer. None of their uploaded files or submitted answers will be deleted.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EE] pt-4">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={isResetting}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#D92D20] px-4 py-2 text-xs font-bold text-white hover:bg-[#b91c1c] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              {isResetting ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
              <span>Confirm Session Reset</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
