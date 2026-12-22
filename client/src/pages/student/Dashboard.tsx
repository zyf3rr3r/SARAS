import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import ActiveSessionBlockedDialog from "@/components/saras/ActiveSessionBlockedDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import {
  examsApi,
  submissionsApi,
  resultsApi,
  sessionApi,
  adminApi,
  StudentResultSummary,
  Submission,
  StudentRoomAssignment,
} from "@/api/services";
import { setAssessmentSessionToken } from "@/api/client";
import { Link, useLocation } from "wouter";
import {
  ChevronRight,
  FileText,
  Loader2,
  Upload,
  Award,
  Clock,
  ShieldCheck,
  FileCode,
  RotateCcw,
  Info,
  Calendar,
  AlertTriangle,
  UserCheck,
  Download,
  PlayCircle,
  RefreshCw,
  MapPin,
} from "lucide-react";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

const CORE_DOMAINS = [
  {
    key: "word",
    name: "Word Processing",
    badge: ".DOCX",
    desc: "Document layout, heading styles, citations, and formatting.",
    accept: ".docx, .pdf",
  },
  {
    key: "spreadsheet",
    name: "Spreadsheet",
    badge: ".XLSX",
    desc: "Workbook models, lookup formulas, and summary charts.",
    accept: ".xlsx, .csv",
  },
  {
    key: "database",
    name: "Database",
    badge: ".SQL",
    desc: "Normalized tables, keys, constraints, and SQL queries.",
    accept: ".sql, .txt",
  },
  {
    key: "programming",
    name: "Programming",
    badge: ".PY / .ZIP",
    desc: "Code implementation, logic, and automated test cases.",
    accept: ".py, .java, .cpp, .zip",
  },
  {
    key: "web_development",
    name: "Web Development",
    badge: "WEB FILES",
    desc: "HTML, CSS, JavaScript, PHP, and SQL project files.",
    accept: ".html, .htm, .css, .js, .php, .sql",
  },
];

function getDomainStatusInfo(sub: Submission | undefined, isReleased: boolean) {
  if (!sub) {
    return { status: "pending", label: "Pending" };
  }

  if (isReleased) {
    return { status: "confirmed", label: "Released" };
  }

  switch (sub.status.toLowerCase()) {
    case "queued":
      return { status: "queued", label: "Queued" };
    case "grading_failed":
      return { status: "failed", label: "Grading issue" };
    case "flagged":
      return { status: "flagged", label: "Needs review" };
    case "graded":
    case "confirmed":
      return { status: "graded", label: "Awaiting Release" };
    case "faculty_review":
    case "proctor_review":
    case "reviewing":
    case "ai_grading":
    case "checking":
    case "checked":
    case "processing":
    case "provisional":
      return { status: "reviewing", label: "In Review" };
    case "in_progress":
      return { status: "active", label: "In Progress" };
    default:
      return { status: "submitted", label: "Submitted" };
  }
}

export function getDashboardCards(
  submissions: Submission[],
  summary: Pick<
    StudentResultSummary,
    "exam_id" | "student_id" | "is_released" | "required_competencies" | "competencies"
  > | null
) {
  if (!summary) return [];
  const required = new Set(summary.required_competencies);
  return CORE_DOMAINS.filter(domain => required.has(domain.key)).map(domain => {
    const result = summary.competencies.find(c => c.key === domain.key);
    const sub = submissions.find(
      s =>
        Number(s.exam_id) === Number(summary.exam_id) &&
        Number(s.student_id) === Number(summary.student_id) &&
        s.skill_area === domain.key &&
        s.files?.length
    );
    const isReleased = Boolean(sub && summary.is_released && result?.is_released);
    return {
      ...domain,
      sub,
      isReleased,
      score: isReleased ? result?.score ?? null : null,
      maxScore: result?.max_score && result.max_score > 0 ? result.max_score : null,
      statusInfo: getDomainStatusInfo(sub, isReleased),
    };
  });
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const { selectedCycle, isLoading: loadingCycles } = useSchoolYear();
  const currentLoad = useRef(0);
  const [, setLocation] = useLocation();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [activeExam, setActiveExam] = useState<any>(null);
  const [summary, setSummary] = useState<StudentResultSummary | null>(null);
  const [roomAssignment, setRoomAssignment] =
    useState<StudentRoomAssignment | null>(null);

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

  const loadDashboardData = useCallback(
    async (isRefresh = false) => {
      const load = ++currentLoad.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);

      try {
        const studentId = user?.id;
        const cycleId = selectedCycle?.id;

        const [subRes, examRes] = await Promise.allSettled([
          submissionsApi.list(),
          examsApi.list(),
        ]);
        if (load !== currentLoad.current) return;

        const rawSubs = subRes.status === "fulfilled" ? subRes.value.data : null;
        const subList = Array.isArray(rawSubs) ? rawSubs : (rawSubs as { data?: Submission[] } | null)?.data;
        if (!Array.isArray(subList)) {
          setLoadError(
            "Your submission records are temporarily unavailable. Refresh the page or check with your proctor."
          );
          setActiveExam(null);
          setSummary(null);
          return;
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
            ? examList.filter(
                (exam: any) =>
                  Number(exam.revalida_cycle_id) === Number(cycleId)
              )
            : [];
          if (scopedExams.length === 1) {
            exactExam = scopedExams[0];
          } else if (scopedExams.length > 1) {
            setLoadError(
              "Multiple exams found for this school year. Please contact your proctor."
            );
          } else {
            setLoadError("No exam scheduled for the selected school year.");
          }
        } else {
          setLoadError(
            "The exam schedule could not be loaded. Check your connection and try again."
          );
        }
        setActiveExam(exactExam);

        if (studentId && cycleId && exactExam) {
          try {
            const { data } = await resultsApi.getStudentSummary(
              studentId,
              cycleId,
              exactExam.id
            );
            if (load !== currentLoad.current) return;
            setSubmissions(subList);
            setSummary(data);
          } catch {
            if (load !== currentLoad.current) return;
            setLoadError("Your competency statuses could not be loaded. Try refreshing the dashboard.");
            setActiveExam(null);
            setSummary(null);
            return;
          }
        } else {
          setSummary(null);
        }

        if (exactExam && user?.student_id) {
          try {
            const { data } = await adminApi.lookupAssignment(
              String(user.student_id),
              exactExam.id
            );
            if (load === currentLoad.current) setRoomAssignment(data);
          } catch {
            if (load === currentLoad.current) setRoomAssignment(null);
          }
        } else {
          setRoomAssignment(null);
        }
      } catch (err: any) {
        if (load !== currentLoad.current) return;
        setLoadError(
          "Could not load your exam records. Please check your connection."
        );
      } finally {
        if (load === currentLoad.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user, selectedCycle]
  );

  useEffect(() => {
    if (loadingCycles) return;
    loadDashboardData();
    return () => {
      currentLoad.current++;
    };
  }, [loadDashboardData, loadingCycles]);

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
        setBlockedMessage(
          err.response?.data?.message ||
            "Your account already has an active exam session on another computer. Ask your proctor to reset your session if you switched workstations."
        );
        setSessionBlockedOpen(true);
      } else {
        toast.error(
          err.response?.data?.message ||
            "Failed to start exam session. Please try again."
        );
      }
    } finally {
      setIsStartingSession(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!user?.id) return;
    setDownloadingPdf(true);
    try {
      if (!selectedCycle?.id || !activeExam?.id || !summary?.can_download_pdf) {
        toast.error("Official results are not yet ready for download.");
        return;
      }
      const res = await resultsApi.downloadIndividualPdf(
        user.id,
        selectedCycle.id,
        activeExam.id
      );
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `SARAS_Revalida_Result_${user.name.replace(/\s+/g, "_")}.pdf`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Result PDF downloaded.");
    } catch (err: any) {
      if (err.response?.status === 403) {
        toast.error("Results have not yet been released by your proctor.");
      } else {
        toast.error("Failed to download PDF. Please try again.");
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const domainCards = useMemo(
    () => getDashboardCards(submissions, summary),
    [submissions, summary]
  );

  const submittedCount = domainCards.filter(d => d.sub != null).length;
  const isResultsReleased = Boolean(summary?.is_released);
  const requiredCount = domainCards.length;
  const completionPercent =
    requiredCount > 0 ? Math.round((submittedCount / requiredCount) * 100) : 0;

  const overallStatusBadge = useMemo(() => {
    if (isResultsReleased) {
      return {
        status: "confirmed",
        label: "Results Released",
      };
    }
    if (requiredCount > 0 && submittedCount === requiredCount) {
      if (summary?.is_complete) {
        return { status: "graded", label: "Awaiting Release" };
      }
      return domainCards.every(d => d.statusInfo.status === "reviewing")
        ? { status: "faculty_review", label: "In Proctor Review" }
        : { status: "submitted", label: "All files submitted" };
    }
    if (submittedCount > 0) {
      return {
        status: "active",
        label: `${submittedCount} of ${requiredCount} submitted`,
      };
    }
    return {
      status: "pending",
      label: "Not Started",
    };
  }, [isResultsReleased, summary, domainCards, requiredCount, submittedCount]);

  if (loading) {
    return (
      <AppShell role="student" title="Student Dashboard">
        <div className="flex h-80 flex-col items-center justify-center gap-3 text-sm text-[#667085]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
            <Loader2 size={24} className="animate-spin" />
          </div>
          <span className="font-semibold text-[#1D2433]">
            Loading your exam dashboard...
          </span>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell role="student" title="Student Dashboard">
      <div className="mx-auto w-full max-w-[1280px] space-y-7">
        <section className="flex flex-col gap-4 border-b border-[#D9DEE8] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-[#1D2433]">
              Student dashboard
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#667085]">
              Welcome, {studentFirstName}. Review your assignment and submit
              each required practical output.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#D9DEE8] bg-white px-4 text-sm font-semibold text-[#1D2433] transition-colors hover:bg-[#F6F7FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
            >
              <Info size={16} aria-hidden="true" />
              Exam rules
            </button>
            <button
              type="button"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#D9DEE8] bg-white px-4 text-sm font-semibold text-[#1D2433] transition-colors hover:bg-[#F6F7FB] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
                aria-hidden="true"
              />
              {refreshing ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </section>

        {loadError && (
          <section
            role="alert"
            className="flex flex-col gap-4 rounded-xl border border-[#D92D20]/30 bg-[#FEE2E2]/55 p-4 sm:flex-row sm:items-center"
          >
            <AlertTriangle
              size={20}
              className="shrink-0 text-[#D92D20]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-[#8F1D18]">
                We could not confirm your exam assignment
              </h2>
              <p className="mt-1 text-sm leading-5 text-[#8F1D18]">
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="min-h-11 rounded-lg border border-[#D92D20]/35 bg-white px-4 text-sm font-semibold text-[#8F1D18] hover:bg-[#FFF7F7] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              Try again
            </button>
          </section>
        )}

        {activeExam ? (
          <section
            aria-labelledby="current-assessment-title"
            className="overflow-hidden rounded-xl border border-[#CBD3E1] bg-white"
          >
            <div className="grid lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.55fr)]">
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  {activeExam.code && (
                    <span className="rounded-md bg-[#F5D000] px-2.5 py-1 font-mono text-xs font-bold text-[#1D2433]">
                      {activeExam.code}
                    </span>
                  )}
                  <StatusChip
                    status={overallStatusBadge.status}
                    label={overallStatusBadge.label}
                    className="tabular-nums"
                  />
                </div>

                <h2
                  id="current-assessment-title"
                  className="mt-4 text-xl font-bold tracking-[-0.02em] text-[#1D2433] sm:text-2xl"
                >
                  {isResultsReleased
                    ? "Your assessment results are ready"
                    : requiredCount > 0 && submittedCount === requiredCount
                      ? summary?.is_complete
                        ? "Your scores are awaiting release"
                        : "You’ve submitted all required files"
                      : submittedCount > 0
                        ? "Continue your practical assessment"
                        : "Start your practical assessment"}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#667085]">
                  {isResultsReleased
                    ? "Review the verified competency breakdown or download your official result report."
                    : requiredCount > 0 && submittedCount === requiredCount
                      ? "You can track each submission while you wait for your results."
                      : `Complete the required outputs for ${activeExam.name || "your assigned exam"}, then upload each file for evaluation.`}
                </p>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                  {isResultsReleased ? (
                    <>
                      <Link
                        href="/student/results"
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
                      >
                        <Award size={17} aria-hidden="true" />
                        View results
                      </Link>
                      {summary?.can_download_pdf && (
                        <button
                          type="button"
                          onClick={handleDownloadPdf}
                          disabled={downloadingPdf}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#D9DEE8] bg-white px-5 text-sm font-semibold text-[#1D2433] transition-colors hover:bg-[#F6F7FB] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
                        >
                          {downloadingPdf ? (
                            <Loader2 size={17} className="animate-spin" />
                          ) : (
                            <Download size={17} />
                          )}
                          Download PDF
                        </button>
                      )}
                    </>
                  ) : requiredCount > 0 && submittedCount === requiredCount ? (
                    <Link
                      href="/student/tracking"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
                    >
                      <FileText size={17} aria-hidden="true" />
                      Track evaluation
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartOrContinueAssessment}
                      disabled={isStartingSession}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
                    >
                      {isStartingSession ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <PlayCircle size={17} />
                      )}
                      {submittedCount > 0
                        ? "Continue assessment"
                        : "Start assessment"}
                    </button>
                  )}
                  {!isResultsReleased && submittedCount > 0 && (
                    <Link
                      href="/student/tracking"
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 px-2 text-sm font-semibold text-[#2A4AA8] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                    >
                      Review submissions
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>

              <div className="border-t border-[#E4E7EE] bg-[#F8FAFC] p-5 sm:p-6 lg:border-l lg:border-t-0">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#1D2433]">
                      Submission progress
                    </h3>
                    <p className="mt-1 text-xs text-[#667085]">
                      Required competency outputs
                    </p>
                  </div>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#1E3576]">
                    {completionPercent}%
                  </span>
                </div>
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-[#DDE3ED]"
                  aria-label={`${completionPercent}% of required outputs submitted`}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={completionPercent}
                >
                  <div
                    className="h-full rounded-full bg-[#2A4AA8] transition-[width] duration-200"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-sm font-semibold tabular-nums text-[#1D2433]">
                  {submittedCount} of {requiredCount} submitted
                </p>

                <dl className="mt-6 divide-y divide-[#E4E7EE] border-y border-[#E4E7EE] text-sm">
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-[#667085]">
                      <Calendar size={15} aria-hidden="true" />
                      School year
                    </dt>
                    <dd className="text-right font-semibold text-[#1D2433]">
                      {selectedCycle?.school_year_label || "Not selected"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-[#667085]">
                      <MapPin size={15} aria-hidden="true" />
                      Room and seat
                    </dt>
                    <dd className="text-right font-semibold text-[#1D2433]">
                      {roomAssignment?.room?.name || "Not assigned"}
                      {roomAssignment?.seat_number
                        ? `, seat ${roomAssignment.seat_number}`
                        : ""}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-[#667085]">
                      <Clock size={15} aria-hidden="true" />
                      Schedule
                    </dt>
                    <dd className="text-right font-semibold tabular-nums text-[#1D2433]">
                      {roomAssignment?.time_slot ||
                        roomAssignment?.date ||
                        activeExam.date ||
                        "Not assigned"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="flex items-center gap-2 text-[#667085]">
                      <UserCheck size={15} aria-hidden="true" />
                      Proctor
                    </dt>
                    <dd className="text-right font-semibold text-[#1D2433]">
                      {roomAssignment?.proctor?.name || "Not assigned"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>
        ) : !loadError ? (
          <section className="rounded-xl border border-[#CBD3E1] bg-white px-5 py-10 text-center sm:px-8">
            <Calendar
              size={28}
              className="mx-auto text-[#2A4AA8]"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-bold text-[#1D2433]">
              No assessment is assigned
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#667085]">
              There is no practical exam connected to the selected school year.
              Choose another school year or contact your proctor.
            </p>
          </section>
        ) : null}

        <section aria-labelledby="required-work-title">
          <div className="flex flex-col gap-3 border-b border-[#D9DEE8] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="required-work-title"
                className="text-lg font-bold text-[#1D2433]"
              >
                Required practical work
              </h2>
              <p className="mt-1 text-sm text-[#667085]">
                Each row shows the latest file and evaluation state for one
                competency.
              </p>
            </div>
            {activeExam && requiredCount > 0 && (
              <Link
                href="/student/submit"
                className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-[#2A4AA8] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] sm:self-auto"
              >
                Open submission portal
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>

          {loadError ? null : domainCards.length > 0 ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-[#D9DEE8] bg-white">
              <div className="hidden grid-cols-[minmax(230px,1.15fr)_minmax(180px,1fr)_minmax(125px,0.55fr)_auto] gap-4 border-b border-[#D9DEE8] bg-[#F8FAFC] px-5 py-3 text-xs font-bold text-[#475569] md:grid">
                <span>Competency</span>
                <span>Latest file</span>
                <span>Status</span>
                <span className="text-right">Action</span>
              </div>
              <div className="divide-y divide-[#E4E7EE]">
                {domainCards.map(domain => {
                  const sub = domain.sub;
                  const fileName = sub?.files?.[0]?.original_name;
                  return (
                    <article
                      key={domain.key}
                      className="grid gap-4 px-4 py-5 transition-colors hover:bg-[#FAFBFD] sm:px-5 md:grid-cols-[minmax(230px,1.15fr)_minmax(180px,1fr)_minmax(125px,0.55fr)_auto] md:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D9DEE8] bg-white p-1.5">
                          <SkillIcon
                            skill={domain.key}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#1D2433]">
                            {domain.name}
                          </h3>
                          <p className="mt-0.5 text-xs leading-5 text-[#667085]">
                            {domain.desc}
                          </p>
                          <span className="mt-1.5 inline-block rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
                            {domain.badge}
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 md:pr-3">
                        <span className="mb-1 block text-xs font-semibold text-[#667085] md:hidden">
                          Latest file
                        </span>
                        {sub ? (
                          <div className="flex min-w-0 items-center gap-2">
                            <FileCode
                              size={15}
                              className="shrink-0 text-[#2A4AA8]"
                              aria-hidden="true"
                            />
                            <span
                              className="truncate font-mono text-xs font-semibold text-[#1D2433]"
                              title={fileName || `Submission ${sub.id}`}
                            >
                              {fileName || `Submission ${sub.id}`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm text-[#667085]">
                            No file submitted
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="mb-1 block text-xs font-semibold text-[#667085] md:hidden">
                          Status
                        </span>
                        <StatusChip
                          status={domain.statusInfo.status}
                          label={domain.statusInfo.label}
                        />
                        {domain.isReleased && domain.score !== null && (
                          <p className="mt-1.5 font-mono text-xs font-bold tabular-nums text-[#1D2433]">
                            {domain.score.toFixed(1)} pts
                            {domain.maxScore !== null && ` / ${domain.maxScore}`}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 md:justify-end">
                        {sub && (
                          <Link
                            href={`/student/submit?skill=${domain.key}`}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#D9DEE8] bg-white text-[#475569] transition-colors hover:bg-[#F6F7FB] hover:text-[#1D2433] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                            aria-label={`Replace ${domain.name} submission`}
                            title="Replace submitted file"
                          >
                            <RotateCcw size={15} aria-hidden="true" />
                          </Link>
                        )}
                        <Link
                          href={
                            sub && domain.isReleased
                              ? `/student/results?skill=${domain.key}`
                              : `/student/submit?skill=${domain.key}`
                          }
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-4 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
                        >
                          {sub && domain.isReleased ? (
                            <Award size={15} aria-hidden="true" />
                          ) : (
                            <Upload size={15} aria-hidden="true" />
                          )}
                          {sub && domain.isReleased
                            ? "View result"
                            : sub
                              ? "Open"
                              : "Upload"}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#CBD3E1] bg-white px-5 py-10 text-center">
              <FileText
                size={26}
                className="mx-auto text-[#667085]"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-bold text-[#1D2433]">
                No competency requirements available
              </h3>
              <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-[#667085]">
                Requirements will appear here after an exam and rubric are
                assigned to your school year.
              </p>
            </div>
          )}
        </section>
      </div>

      <ActiveSessionBlockedDialog
        open={sessionBlockedOpen}
        onClose={() => setSessionBlockedOpen(false)}
        message={blockedMessage}
      />

      {/* Exam Rules Modal */}
      <Dialog open={guidelinesOpen} onOpenChange={setGuidelinesOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-2xl sm:p-6">
          <DialogHeader className="border-b border-[#E4E7EE] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                <ShieldCheck size={18} />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-[#1D2433]">
                  Exam rules and guidelines
                </DialogTitle>
                <DialogDescription className="text-xs text-[#667085]">
                  Please review before starting your practical exam
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-4 text-xs text-[#1D2433]">
            <div className="space-y-1.5">
              <div className="font-bold text-sm text-[#1D2433]">
                1. One workstation at a time
              </div>
              <p className="text-[#475569] leading-relaxed">
                Only one computer can be signed in to your exam session at a
                time. If your PC freezes or restarts, ask your proctor to reset
                your session so you can continue without losing your uploaded
                work.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="font-bold text-sm text-[#1D2433]">
                2. Required file formats
              </div>
              <ul className="space-y-1.5 pl-1 list-none text-[#475569]">
                {CORE_DOMAINS.map(domain => (
                  <li key={domain.key} className="flex items-start gap-2">
                    <SkillIcon
                      skill={domain.key}
                      className="h-4 w-4 object-contain shrink-0 mt-0.5"
                    />
                    <span>
                      <strong className="text-[#1D2433]">{domain.name}:</strong>{" "}
                      Upload{" "}
                      <span className="font-mono text-xs font-bold text-[#2A4AA8]">
                        {domain.badge}
                      </span>{" "}
                      files ({domain.accept}).
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="font-bold text-sm text-[#1D2433]">
                3. Grading and result release
              </div>
              <p className="text-[#475569] leading-relaxed">
                Uploaded files are checked automatically and reviewed by your
                proctor. Once your proctor confirms and releases your scores,
                you can view your breakdown and download your PDF report.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EE] pt-4">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(false)}
              className="min-h-[44px] rounded-lg border border-[#E4E7EE] bg-white px-4 py-2 text-sm font-semibold text-[#1D2433] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setGuidelinesOpen(false);
                handleStartOrContinueAssessment();
              }}
              className="min-h-[44px] rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
            >
              Start Exam
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
