import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import SchoolYearSelector from "@/components/saras/SchoolYearSelector";
import CompetencyScoreBarGraph from "@/components/saras/CompetencyScoreBarGraph";
import ActiveSessionBlockedDialog from "@/components/saras/ActiveSessionBlockedDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import { examsApi, submissionsApi, resultsApi, sessionApi, adminApi, StudentResultSummary, StudentCompetencyResult } from "@/api/services";
import { setAssessmentSessionToken } from "@/api/client";
import { Link, useLocation } from "wouter";
import {
  ChevronRight,
  FileText,
  Table2,
  Code2,
  Database,
  Loader2,
  Upload,
  Award,
  Clock,
  CheckCircle2,
  ShieldCheck,
  FileCode,
  ArrowRight,
  RotateCcw,
  Info,
  Calendar,
  AlertTriangle,
  Building2,
  UserCheck,
  Download,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface DomainCardInfo {
  key: string;
  name: string;
  badge: string;
  desc: string;
  accept: string;
  statusInfo: {
    status: string;
    label: string;
    chipClass: string;
  };
  sub: any | null;
  score: number | null;
  isReleased: boolean;
}

const CORE_DOMAINS = [
  {
    key: "word",
    name: "Word Processing",
    badge: ".DOCX",
    desc: "Technical document layout, formal typography, citation schemas, and structural formatting.",
    accept: ".docx, .pdf",
  },
  {
    key: "spreadsheet",
    name: "Spreadsheet",
    badge: ".XLSX",
    desc: "Dynamic workbook models, lookup formulas, nested computations, and data summaries.",
    accept: ".xlsx, .csv",
  },
  {
    key: "database",
    name: "Database",
    badge: ".SQL",
    desc: "Relational schema definitions, integrity constraints, indexes, and complex query operations.",
    accept: ".sql, .txt",
  },
  {
    key: "programming",
    name: "Programming",
    badge: ".PY / .ZIP",
    desc: "Algorithmic implementation, modular architecture, unit validation, and edge-case execution.",
    accept: ".py, .java, .cpp, .zip",
  },
];

function getDomainStatusInfo(sub: any, compResult?: StudentCompetencyResult, isReleased: boolean = false) {
  if (!sub && (!compResult || compResult.status === "pending")) {
    return {
      status: "pending",
      label: "Pending",
      chipClass: "bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]",
    };
  }

  if (isReleased && compResult && compResult.score !== null) {
    return {
      status: "released",
      label: `Released (${compResult.score.toFixed(1)} pts)`,
      chipClass: "bg-[#BFF5D9]/60 text-[#0A6B0A] border-[#0A6B0A]/30",
    };
  }

  const s = (sub?.status || compResult?.status || "submitted").toLowerCase();
  if (s === "graded" || s === "confirmed") {
    return {
      status: "graded",
      label: isReleased ? "Evaluated" : "Evaluated (Pending Release)",
      chipClass: "bg-[#BFF5D9]/40 text-[#0A6B0A] border-[#0A6B0A]/20",
    };
  }
  if (["faculty_review", "reviewing", "ai_grading", "checking", "processing", "provisional"].includes(s)) {
    return {
      status: "under_evaluation",
      label: "Under Proctor Review",
      chipClass: "bg-[#EDE9FE] text-[#6D28D9] border-[#C4B5FD]",
    };
  }
  if (s === "in_progress") {
    return {
      status: "in_progress",
      label: "In Progress",
      chipClass: "bg-[#DBEAFE] text-[#1E3576] border-[#2A4AA8]/25",
    };
  }

  return {
    status: "submitted",
    label: "Submitted",
    chipClass: "bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]",
  };
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const { selectedCycle, cycles } = useSchoolYear();
  const [, setLocation] = useLocation();

  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeExam, setActiveExam] = useState<any>(null);
  const [summary, setSummary] = useState<StudentResultSummary | null>(null);
  const [roomAssignment, setRoomAssignment] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [sessionBlockedOpen, setSessionBlockedOpen] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string>("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const studentName = user?.name ?? "Candidate";
  const studentFirstName = studentName.split(" ")[0];

  const loadDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);

    try {
      const studentId = user?.id;
      const cycleId = selectedCycle?.id;

      const [subRes, examRes, roomRes] = await Promise.allSettled([
        submissionsApi.list(),
        examsApi.list(),
        studentId && user?.student_id
          ? adminApi.lookupAssignment(String(user.student_id))
          : Promise.reject("No student ID string"),
      ]);

      let subList: any[] = [];
      if (subRes.status === "fulfilled") {
        const rawSubs = subRes.value?.data;
        subList = Array.isArray(rawSubs)
          ? rawSubs
          : rawSubs && Array.isArray((rawSubs as any).data)
          ? (rawSubs as any).data
          : [];
      }

      let exactExam: any = null;
      if (examRes.status === "fulfilled") {
        const rawExams = examRes.value?.data;
        const examList: any[] = Array.isArray(rawExams)
          ? rawExams
          : rawExams && Array.isArray((rawExams as any).data)
          ? (rawExams as any).data
          : [];

        const scopedExams = cycleId
          ? examList.filter((exam: any) => Number(exam.revalida_cycle_id) === Number(cycleId))
          : [];
        if (scopedExams.length === 1) {
          exactExam = scopedExams[0];
        } else if (scopedExams.length > 1) {
          setLoadError("More than one examination assignment exists for this cycle. Select an exact examination before viewing an official result.");
        } else {
          setLoadError("No examination assignment was found for the selected Revalida cycle.");
        }
      }
      setActiveExam(exactExam);
      setSubmissions(exactExam ? subList.filter((submission) => Number(submission.exam_id) === Number(exactExam.id)) : []);

      if (studentId && cycleId && exactExam) {
        try {
          const { data } = await resultsApi.getStudentSummary(studentId, cycleId, exactExam.id);
          setSummary(data);
        } catch {
          setSummary(null);
        }
      } else {
        setSummary(null);
      }

      // Room Assignment
      if (roomRes.status === "fulfilled" && roomRes.value?.data) {
        setRoomAssignment(roomRes.value.data);
      } else {
        setRoomAssignment(null);
      }
    } catch (err: any) {
      console.error("Failed to load student dashboard records:", err);
      setLoadError("Unable to retrieve examination records. Please verify network connectivity or contact CCIS assessment support.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, selectedCycle]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handle Assessment Session initiation (Enforcing 1 Active Session rule)
  const handleStartOrContinueAssessment = async () => {
    setIsStartingSession(true);
    try {
      const res = await sessionApi.start(activeExam?.id);
      if (res.data?.session?.session_token) {
        setAssessmentSessionToken(res.data.session.session_token);
      }
      setLocation("/student/submit");
    } catch (err: any) {
      if (err.response?.status === 409) {
        // HTTP 409 Conflict: Another active session detected!
        setBlockedMessage(
          err.response?.data?.message ||
          "This student account already has an active assessment session. Only one active Revalida session is allowed at a time. Please contact your Proctor if you need to transfer to another device or recover your session."
        );
        setSessionBlockedOpen(true);
      } else {
        toast.error(err.response?.data?.message || "Failed to initiate assessment session. Please try again.");
      }
    } finally {
      setIsStartingSession(false);
    }
  };

  // Handle Individual PDF Download (Gated by is_released)
  const handleDownloadPdf = async () => {
    if (!user?.id) return;
    setDownloadingPdf(true);
    try {
      if (!selectedCycle?.id || !activeExam?.id || !summary?.can_download_pdf) {
        toast.error("The complete official result has not been released for an exact assessment scope.");
        return;
      }
      const res = await resultsApi.downloadIndividualPdf(user.id, selectedCycle.id, activeExam.id);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `SARAS_Revalida_Result_${user.name.replace(/\s+/g, "_")}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Individual Revalida Result PDF downloaded successfully.");
    } catch (err: any) {
      if (err.response?.status === 403) {
        toast.error("Results have not yet been officially released by your Proctor.");
      } else {
        toast.error("Failed to download result PDF. Please try again.");
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Compile 4 canonical domains
  const domainCards: DomainCardInfo[] = useMemo(() => {
    const isReleased = Boolean(summary?.is_released);
    const comps = summary?.competencies || [];
    const required = new Set(summary?.required_competencies || []);

    return CORE_DOMAINS.filter((domain) => required.has(domain.key)).map((domain) => {
      // Find matching submission
      const sub = submissions.find((s) => s?.skill_area === domain.key);
      const compResult = comps.find((c) => c.key === domain.key);

      const score = isReleased && compResult && compResult.score !== null ? compResult.score : null;
      const statusInfo = getDomainStatusInfo(sub, compResult, isReleased);

      return {
        ...domain,
        sub,
        score,
        statusInfo,
        isReleased,
      };
    });
  }, [submissions, summary]);

  const submittedCount = domainCards.filter((d) => d.sub != null).length;
  const isResultsReleased = Boolean(summary?.is_released);

  // Overall Revalida Status Badge
  const overallStatusBadge = useMemo(() => {
    if (isResultsReleased) {
      return {
        label: "Official Result Released",
        cls: "bg-[#BFF5D9]/60 text-[#0A6B0A] border-[#0A6B0A]/30",
      };
    }
    const requiredCount = summary?.required_competencies.length ?? 0;
    if (requiredCount > 0 && submittedCount === requiredCount) {
      return {
        label: "Under Proctor Review",
        cls: "bg-[#EDE9FE] text-[#6D28D9] border-[#C4B5FD]",
      };
    }
    if (submittedCount > 0) {
      return {
        label: `In Progress (${submittedCount} of ${requiredCount || "assigned"} Submitted)`,
        cls: "bg-[#DBEAFE] text-[#1E3576] border-[#2A4AA8]/30",
      };
    }
    return {
      label: "Not Started",
      cls: "bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]",
    };
  }, [isResultsReleased, summary, submittedCount]);

  if (loading) {
    return (
      <AppShell role="student" title="Student Dashboard">
        <div className="flex h-80 flex-col items-center justify-center gap-3 text-sm text-[#667085]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
            <Loader2 size={24} className="animate-spin" />
          </div>
          <span className="font-semibold text-[#1D2433]">Loading SARAS assessment records...</span>
          <span className="text-xs text-[#667085]">Validating Revalida School Year and session state</span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell role="student" title="Student Dashboard">
      <div className="space-y-6">
        {/* Top Student Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#1D2433]">
                Welcome, {studentFirstName}
              </h1>
              <button
                type="button"
                onClick={() => loadDashboardData(true)}
                disabled={refreshing}
                title="Refresh dashboard data"
                aria-label="Refresh dashboard data"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EE] bg-white text-[#667085] hover:text-[#1D2433] hover:bg-[#F6F7FB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              </button>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Saint Michael College of Caraga · College of Computing and Information Sciences
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2433] shadow-2xs hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              <Info size={14} className="text-[#2A4AA8]" />
              <span>Assessment Guidelines</span>
            </button>
            <Link
              href="/student/results"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2433] shadow-2xs hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              <Award size={14} className="text-[#2A4AA8]" />
              <span>Results &amp; Feedback</span>
            </Link>
            <Link
              href="/student/tracking"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-bold text-[#1D2433] shadow-2xs hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              <FileText size={14} className="text-[#2A4AA8]" />
              <span>Track Pipeline</span>
            </Link>
          </div>
        </div>

        {/* Load Error Banner */}
        {loadError && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#D92D20]/30 bg-[#D92D20]/10 p-4 text-xs font-bold text-[#D92D20]">
            <AlertTriangle size={18} className="shrink-0" />
            <div className="flex-1">
              <p className="font-bold">Assessment Records Offline</p>
              <p className="font-normal text-xs mt-0.5">{loadError}</p>
            </div>
          </div>
        )}

        {/* Main Essential Information Grid: Logistics Card & Performance Bar Graph */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Revalida Examination Logistics Card */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#2A4AA8]/30 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 text-white shadow-sm">
            <div className="space-y-4">
              {/* Header Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white border border-white/20">
                    <ShieldCheck size={14} className="text-[#F5D000]" />
                    Official Revalida
                  </span>
                  <span className="inline-block rounded-full bg-[#F5D000] px-3 py-1 font-mono text-xs font-black text-[#1E3576]">
                    {activeExam?.code ?? "REV-2026-MY"}
                  </span>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${overallStatusBadge.cls}`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {overallStatusBadge.label}
                </span>
              </div>

              {/* Title */}
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
                  {activeExam?.name ?? "Practical IT Competency Revalida"}
                </h2>
                <p className="text-xs text-white/70 mt-1">
                  Evaluative assessment across Word Processing, Spreadsheet, Database, and Programming
                </p>
              </div>

              {/* Essential Logistics Table */}
              <div className="rounded-xl border border-white/15 bg-white/[0.08] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="text-white/70 flex items-center gap-1.5">
                    <Calendar size={13} className="text-[#F5D000]" />
                    Revalida School Year
                  </span>
                  <span className="font-bold text-white">
                    {selectedCycle?.school_year_label ?? "SY 2026-2027"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="text-white/70 flex items-center gap-1.5">
                    <Building2 size={13} className="text-[#93C5FD]" />
                    Room Venue &amp; Seat
                  </span>
                  <span className="font-bold text-white">
                    {roomAssignment?.room?.name ?? "Computer Laboratory 1"}
                    {roomAssignment?.seat_number ? ` · Seat ${roomAssignment.seat_number}` : " · Allocated"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="text-white/70 flex items-center gap-1.5">
                    <Clock size={13} className="text-[#C4B5FD]" />
                    Schedule &amp; Time Slot
                  </span>
                  <span className="font-bold text-white">
                    {roomAssignment?.time_slot ?? activeExam?.date ?? "8:00 AM - 12:00 PM"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/70 flex items-center gap-1.5">
                    <UserCheck size={13} className="text-[#6EE7B7]" />
                    Supervising Proctor
                  </span>
                  <span className="font-bold text-white">
                    {roomAssignment?.instructor?.name ?? "CCIS Board Proctor"}
                  </span>
                </div>
              </div>
            </div>

            {/* Logistics Action Section */}
            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-white/80">
                Academic classification: <strong className="text-white font-bold">Not configured</strong>
              </div>

              <div className="flex items-center gap-2">
                {isResultsReleased && (
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloadingPdf}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D000]"
                  >
                    {downloadingPdf ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Download size={14} className="text-[#F5D000]" />
                    )}
                    <span>Download Individual Revalida Result (PDF)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStartOrContinueAssessment}
                  disabled={isStartingSession}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F5D000] px-5 py-2 text-xs font-black text-[#1E3576] shadow-sm hover:bg-[#e6c400] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {isStartingSession ? (
                    <Loader2 size={15} className="animate-spin text-[#1E3576]" />
                  ) : (
                    <PlayCircle size={15} className="text-[#1E3576]" />
                  )}
                  <span>
                    {submittedCount === 0
                      ? "Start Revalida Assessment"
                      : submittedCount < 4
                      ? "Continue Assessment"
                      : "Open Assessment Portal"}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Student Competency Score Comparison Graph */}
          <div className="lg:col-span-6 flex flex-col">
            <CompetencyScoreBarGraph
              competencies={summary?.competencies || []}
              isReleased={isResultsReleased}
              className="h-full flex flex-col justify-between"
            />
          </div>
        </div>

        {/* Four Practical IT Competencies Grid */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#1D2433]">
                Practical IT Competency Domains
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                The four core technical practical requirements of the Revalida curriculum
              </p>
            </div>
            <Link
              href="/student/submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#2A4AA8] hover:text-[#1E3576] hover:underline"
            >
              <span>Go to Submission Portal</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {domainCards.map((domain) => {
              const sub = domain.sub;
              const statusInfo = domain.statusInfo;
              const fileName = sub?.files?.[0]?.original_name;

              return (
                <div
                  key={domain.key}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs transition-all hover:border-[#2A4AA8]/40 hover:shadow-sm"
                >
                  <div className="space-y-3.5">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E4E7EE] p-1.5 shadow-2xs">
                        <SkillIcon skill={domain.key} className="h-full w-full object-contain" />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${statusInfo.chipClass}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* Name & Badge */}
                    <div>
                      <h4 className="text-sm font-bold text-[#1D2433] leading-snug">
                        {domain.name}
                      </h4>
                      <span className="inline-block mt-1 rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-bold text-[#475569] border border-[#E2E8F0]">
                        {domain.badge}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-[#667085] leading-relaxed line-clamp-3">
                      {domain.desc}
                    </p>

                    {/* File Artifact Status */}
                    {sub ? (
                      <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-[#0A6B0A] text-[11px]">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>Submitted</span>
                          </span>
                          <span className="font-mono text-[10px] text-[#64748B]">
                            Ref #{sub.id}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileCode size={12} className="text-[#2A4AA8] shrink-0" />
                          <span className="truncate font-mono text-[11px] font-semibold text-[#1D2433]" title={fileName}>
                            {fileName || `Artifact #${sub.id}`}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/70 p-2.5 flex items-center justify-between text-xs text-[#64748B]">
                        <span className="flex items-center gap-1.5 text-[11px]">
                          <Clock size={12} className="text-[#64748B] shrink-0" />
                          <span>Not submitted yet</span>
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#475569]">Recorded score</span>
                      </div>
                    )}
                  </div>

                  {/* Footer Card Actions */}
                  <div className="mt-4 pt-3 border-t border-[#E4E7EE] flex items-center justify-between gap-2">
                    {domain.isReleased && domain.score !== null ? (
                      <div className="space-y-0.5">
                        <div className="font-mono text-base font-black text-[#1D2433] leading-none">
                          {domain.score.toFixed(1)} <span className="text-[10px] font-bold text-[#64748B]">/ 100</span>
                        </div>
                        <div className="text-[10px] font-bold text-[#0A6B0A]">
                          Proctor-confirmed
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-[#64748B]">
                        No classification applied
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {sub ? (
                        <>
                          <Link
                            href={`/student/submit?skill=${domain.key}`}
                            className="inline-flex min-h-[44px] h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EE] bg-white text-[#475569] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                            title="Re-submit updated file"
                            aria-label="Re-submit output"
                          >
                            <RotateCcw size={14} />
                          </Link>
                          <Link
                            href={`/student/results?skill=${domain.key}`}
                            className="inline-flex min-h-[44px] h-9 items-center gap-1 rounded-xl bg-[#2A4AA8] px-3 text-xs font-bold text-white hover:bg-[#1E3576] shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                          >
                            <span>Details</span>
                            <ArrowRight size={12} />
                          </Link>
                        </>
                      ) : (
                        <Link
                          href={`/student/submit?skill=${domain.key}`}
                          className="inline-flex min-h-[44px] h-9 items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 text-xs font-bold text-white hover:bg-[#1E3576] shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                        >
                          <Upload size={12} />
                          <span>Submit</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Blocked Active Session Modal (Adviser Single-Device Requirement) */}
      <ActiveSessionBlockedDialog
        open={sessionBlockedOpen}
        onClose={() => setSessionBlockedOpen(false)}
        message={blockedMessage}
      />

      {/* Guidelines Modal */}
      <Dialog open={guidelinesOpen} onOpenChange={setGuidelinesOpen}>
        <DialogContent className="max-w-xl rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
          <DialogHeader className="border-b border-[#E4E7EE] pb-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2A4AA8]">
              <ShieldCheck size={16} />
              <span>SMCC CCIS REVALIDA POLICIES</span>
            </div>
            <DialogTitle className="text-lg font-black text-[#1D2433] mt-1">
              Assessment &amp; Security Guidelines
            </DialogTitle>
            <DialogDescription className="text-xs text-[#667085]">
              Standard evaluative criteria for Practical IT Competency Certification
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4 text-xs text-[#1D2433]">
            <div className="space-y-2">
              <div className="font-bold text-sm text-[#1D2433]">
                1. Single Active Assessment Session Policy
              </div>
              <p className="text-[#475569] leading-relaxed">
                Only one active Revalida examination session is permitted per student account at any given time. If you experience hardware failure, inform your supervising Proctor so your session can be securely reset without loss of submitted artifacts.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-sm text-[#1D2433]">
                2. Practical IT Competency Domains
              </div>
              <ul className="space-y-1.5 pl-1 list-none text-[#475569]">
                {CORE_DOMAINS.map((domain) => (
                  <li key={domain.key} className="flex items-start gap-2">
                    <SkillIcon skill={domain.key} className="h-4 w-4 object-contain shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#1D2433]">{domain.name}:</strong> Accepts{" "}
                      <span className="font-mono text-[11px] text-[#2A4AA8] font-bold">{domain.badge}</span>. Scores remain unclassified until institutional policy is approved.
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-sm text-[#1D2433]">3. Proctor Evaluation &amp; Official Release</div>
              <p className="text-[#475569] leading-relaxed">
                Submissions undergo deterministic automated verification followed by Proctor review. Scores remain confidential until officially confirmed and released by your Proctor, after which the Individual Revalida Result PDF can be downloaded.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EE] pt-4">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setGuidelinesOpen(false);
                handleStartOrContinueAssessment();
              }}
              className="min-h-[44px] rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3576] transition-colors"
            >
              Proceed to Assessment
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
