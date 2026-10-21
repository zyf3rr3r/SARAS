/**
 * Review.tsx: Faculty and Proctor evaluation workstation with granular Judge0 test telemetry,
 * AI provisional assessment breakdown, deterministic check evidence, and official scoring panel.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import { proctorApi, gradingApi, submissionsApi, resultsApi } from "@/api/services";
import type { ScoreHistoryEntry } from "@/api/services";
import { Link, useLocation, useSearchParams } from "wouter";
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  CheckCircle2,
  XCircle,
  Sparkles,
  Terminal,
  Check,
  X,
  Clock,
  User,
  Users,
  ShieldCheck,
  Cpu,
  ArrowRight,
  Filter,
  CheckCheck,
  AlertTriangle,
  ArrowLeft,
  Send,
  Eye,
  Search,
} from "lucide-react";
import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";
import FilePreviewModal from "@/components/saras/FilePreviewModal";

const DOMAIN_FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "word", label: "Word" },
  { key: "spreadsheet", label: "Spreadsheet" },
  { key: "programming", label: "Programming" },
  { key: "database", label: "Database" },
  { key: "web_development", label: "Web Dev" },
];

function formatDomainName(domain?: string | null): string {
  if (!domain) return "-";
  if (domain === "web_development") return "Web Development";
  if (domain === "word") return "Word Processing";
  if (domain === "spreadsheet") return "Spreadsheet Modeling";
  if (domain === "programming") return "Programming & Logic";
  if (domain === "database") return "Database Design & SQL";
  return domain.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function FacultyReview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
  const [submissionId, setSubmissionId] = useState<string | null>(queryId);

  const [submission, setSubmission] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [remark, setRemark] = useState("");
  const [scoreHistory, setScoreHistory] = useState<ScoreHistoryEntry[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLastPage, setHistoryLastPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const activeHistoryId = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [startingGrading, setStartingGrading] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [releasingResults, setReleasingResults] = useState(false);
  const [downloadingFullPdf, setDownloadingFullPdf] = useState(false);
  const [activeQueueFilter, setActiveQueueFilter] = useState<string>("all");
  const [evaluationFilter, setEvaluationFilter] = useState<"all" | "pending" | "evaluated">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCandidateIds, setExpandedCandidateIds] = useState<Set<string | number>>(new Set());
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadScoreHistory = useCallback(async (id: number, page: number) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const { data } = await proctorApi.getScoreHistory(id, page);
      if (activeHistoryId.current !== id) return;
      setScoreHistory((current) => page === 1 ? data.data : [...current, ...data.data]);
      setHistoryPage(data.current_page);
      setHistoryLastPage(data.last_page);
    } catch {
      if (activeHistoryId.current !== id) return;
      if (page === 1) setScoreHistory([]);
      setHistoryError("Score history could not be loaded. Try again.");
    } finally {
      if (activeHistoryId.current === id) setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    activeHistoryId.current = submissionId ? Number(submissionId) : null;
    setRemark("");
    setScoreHistory([]);
    setHistoryPage(1);
    setHistoryLastPage(1);
    if (submissionId) {
      loadScoreHistory(Number(submissionId), 1);
    }
  }, [submissionId, loadScoreHistory]);

  const isSubmissionEvaluated = useCallback((item: any) => {
    return item?.status === "graded" || item?.status === "confirmed" || Boolean(item?.final_score?.confirmed_at);
  }, []);

  const candidateGroups = useMemo<any[]>(() => {
    const map = new Map<string | number, { student: any; submissions: any[] }>();

    for (const item of queue) {
      const key = item.student?.id ?? item.student_id ?? `sub-${item.id}`;
      if (!map.has(key)) {
        map.set(key, {
          student: item.student || { id: item.student_id, name: "Student Candidate" },
          submissions: [],
        });
      }
      map.get(key)!.submissions.push(item);
    }

    const groups: any[] = [];

    for (const [studentId, data] of Array.from(map.entries())) {
      const subs = data.submissions;
      const total = subs.length;

      let evaluatedCount = 0;
      let officialScoresTotal = 0;
      let officialScoresCount = 0;
      let provisionalScoresTotal = 0;
      let provisionalScoresCount = 0;

      for (const sub of subs) {
        const isEval = isSubmissionEvaluated(sub);
        if (isEval) {
          evaluatedCount++;
          const officialScore = sub.final_score?.final_score ?? sub.final_score?.faculty_score ?? sub.final_score?.proctor_score;
          if (officialScore != null && !isNaN(Number(officialScore))) {
            officialScoresTotal += Number(officialScore);
            officialScoresCount++;
          }
        }
        if (sub.ai_assessment?.score != null && !isNaN(Number(sub.ai_assessment.score))) {
          provisionalScoresTotal += Number(sub.ai_assessment.score);
          provisionalScoresCount++;
        }
      }

      const pendingCount = total - evaluatedCount;

      groups.push({
        studentId,
        student: data.student,
        submissions: subs,
        totalDomains: total,
        evaluatedDomains: evaluatedCount,
        pendingDomains: pendingCount,
        officialAvgScore: officialScoresCount > 0 ? Math.round((officialScoresTotal / officialScoresCount) * 10) / 10 : null,
        provisionalAvgScore: provisionalScoresCount > 0 ? Math.round((provisionalScoresTotal / provisionalScoresCount) * 10) / 10 : null,
      });
    }

    return groups.sort((a, b) => {
      if (a.pendingDomains > 0 && b.pendingDomains === 0) return -1;
      if (a.pendingDomains === 0 && b.pendingDomains > 0) return 1;
      const nameA = a.student?.name || "";
      const nameB = b.student?.name || "";
      return nameA.localeCompare(nameB);
    });
  }, [queue, isSubmissionEvaluated]);

  const pendingCandidatesCount = useMemo(() => {
    return candidateGroups.filter((c) => c.pendingDomains > 0).length;
  }, [candidateGroups]);

  const evaluatedCandidatesCount = useMemo(() => {
    return candidateGroups.filter((c) => c.pendingDomains === 0).length;
  }, [candidateGroups]);

  const domainCounts = useMemo(() => {
    const subset =
      evaluationFilter === "all"
        ? candidateGroups
        : candidateGroups.filter((c) =>
            evaluationFilter === "evaluated" ? c.pendingDomains === 0 : c.pendingDomains > 0
          );

    const counts: Record<string, number> = { all: subset.length };
    for (const c of subset) {
      const domainsTaken = new Set<string>(c.submissions.map((s: any) => s.skill_area));
      for (const domain of Array.from(domainsTaken)) {
        if (domain) {
          counts[domain] = (counts[domain] || 0) + 1;
        }
      }
    }
    return counts;
  }, [candidateGroups, evaluationFilter]);

  const filteredCandidates = useMemo(() => {
    return candidateGroups.filter((c) => {
      if (evaluationFilter === "pending" && c.pendingDomains === 0) return false;
      if (evaluationFilter === "evaluated" && c.pendingDomains > 0) return false;
      if (activeQueueFilter !== "all") {
        const hasDomain = c.submissions.some((s: any) => s.skill_area === activeQueueFilter);
        if (!hasDomain) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (c.student?.name || "").toLowerCase();
        const email = (c.student?.email || "").toLowerCase();
        const sId = String(c.student?.id || "").toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !sId.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [candidateGroups, evaluationFilter, activeQueueFilter, searchQuery]);

  const toggleCandidateExpand = useCallback((studentId: string | number) => {
    setExpandedCandidateIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    setExpandedCandidateIds(new Set(filteredCandidates.map((c) => c.studentId)));
  }, [filteredCandidates]);

  const collapseAll = useCallback(() => {
    setExpandedCandidateIds(new Set());
  }, []);

  useEffect(() => {
    const qId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
    setSubmissionId(qId);
  }, [searchParams]);

  useEffect(() => {
    const handlePopState = () => {
      const qId = new URLSearchParams(window.location.search).get("id");
      setSubmissionId(qId);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleSelectSubmission = useCallback((id: string | number) => {
    const strId = String(id);
    const foundSub = queue.find((q) => String(q.id) === strId);
    if (foundSub) {
      const studentKey = foundSub.student?.id ?? foundSub.student_id ?? `sub-${foundSub.id}`;
      setExpandedCandidateIds((prev) => new Set(prev).add(studentKey));
    }
    setSubmissionId(strId);
    setSearchParams({ id: strId });
  }, [queue, setSearchParams]);

  const handleBackToQueue = useCallback(() => {
    setSubmissionId(null);
    setSearchParams({});
  }, [setSearchParams]);

  const handleDownloadAssessmentSheetPdf = async () => {
    if (!submissionId) return;
    setDownloadingPdf(true);
    try {
      const res = await submissionsApi.downloadPdf(Number(submissionId));
      const filename = `SMCC_Revalida_Assessment_${submission?.skill_area || "submission"}_${submissionId}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Official Revalida Assessment Sheet PDF exported!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export PDF assessment sheet.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    setLoadError(null);
    if (submissionId) {
      setLoading(true);
      proctorApi
        .getSubmission(Number(submissionId))
        .then(({ data }) => {
          setSubmission(data);
          setScore(String(data.final_score?.faculty_score ?? data.ai_assessment?.score ?? ""));
          setFeedback(data.final_score?.faculty_feedback ?? data.ai_assessment?.feedback ?? "");
        })
        .catch((error: any) => {
          setSubmission(null);
          setScore("");
          setFeedback("");
          setLoadError(error?.response?.status === 403 ? "This submission is outside your assigned roster." : "This submission could not be loaded. Check your connection and try again.");
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(true);
      proctorApi
        .getReviewQueue()
        .then(({ data }) => {
          const list = Array.isArray(data)
            ? data
            : data && Array.isArray((data as any).data)
            ? (data as any).data
            : [];
          setQueue(list);
        })
        .catch((error: any) => {
          setQueue([]);
          setLoadError(error?.response?.status === 403 ? "You do not have permission to view this review queue." : "The review queue could not be loaded. Check your connection and try again.");
        })
        .finally(() => setLoading(false));
    }
  }, [submissionId]);

  const handleConfirm = async (override: boolean) => {
    if (!submissionId) return;
    const chosenScore = override ? Number(score) : Number(submission?.ai_assessment?.score ?? score);
    const baseline = submission?.final_score?.final_score ?? submission?.final_score?.ai_score ?? submission?.ai_assessment?.score;
    const scoreChanged = baseline == null || Math.round(chosenScore * 100) !== Math.round(Number(baseline) * 100);
    if (scoreChanged && !remark.trim()) {
      toast.error("Add an internal remark explaining the score change.");
      return;
    }
    setSaving(true);
    try {
      await gradingApi.confirmScore(Number(submissionId), {
        faculty_score: chosenScore,
        feedback,
        remark: remark.trim(),
      });
      toast.success(override ? "Proctor override saved. Result release is still required." : "Score confirmed. Result release is still required.");
      setSubmission((prev: any) => ({
        ...prev,
        status: "graded",
        final_score: {
          ...prev?.final_score,
          faculty_score: chosenScore,
          final_score: chosenScore,
          status: override ? "overridden" : "confirmed",
          is_released: false,
        },
      }));
      setRemark("");
      loadScoreHistory(Number(submissionId), 1);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to confirm score.");
    } finally {
      setSaving(false);
    }
  };

  const handleStartGrading = async () => {
    if (!submissionId) return;
    setStartingGrading(true);
    try {
      await gradingApi.startGrading(Number(submissionId));
      const { data } = await proctorApi.getSubmission(Number(submissionId));
      setSubmission(data);
      setScore(String(data.final_score?.faculty_score ?? data.ai_assessment?.score ?? ""));
      setFeedback(data.final_score?.faculty_feedback ?? data.ai_assessment?.feedback ?? "");
      toast.success("Automated checks and provisional scoring completed for Proctor review.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Unable to start the scoring pipeline.");
    } finally {
      setStartingGrading(false);
    }
  };

  const handleDownload = async (file: any) => {
    if (!submissionId) return;
    setDownloading(file.id);
    try {
      const res = await submissionsApi.downloadFile(Number(submissionId), file.id);
      const filename = file.original_name || `submission_file_${file.id}`;
      await downloadBlob(res.data, filename);
      toast.success("File downloaded successfully!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download file.");
    } finally {
      setDownloading(null);
    }
  };

  const handleReleaseStudentResults = async () => {
    const cycleId = submission?.exam?.revalida_cycle_id;
    const examId = submission?.exam_id;
    if (!submission?.student_id || !cycleId || !examId) {
      toast.error("This result does not have an unambiguous Revalida cycle and examination scope.");
      return;
    }
    setReleasingResults(true);
    try {
      const res = await resultsApi.releaseResults(submission.student_id, cycleId, examId);
      toast.success(res.data?.message || "Assessment results officially released to student.");
      setSubmission((prev: any) => ({
        ...prev,
        final_score: {
          ...prev?.final_score,
          is_released: true,
        },
      }));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to release student results.");
    } finally {
      setReleasingResults(false);
    }
  };

  const handleDownloadFullStudentPdf = async () => {
    const cycleId = submission?.exam?.revalida_cycle_id;
    const examId = submission?.exam_id;
    if (!submission?.student_id || !cycleId || !examId) {
      toast.error("This result does not have an unambiguous Revalida cycle and examination scope.");
      return;
    }
    setDownloadingFullPdf(true);
    try {
      const res = await resultsApi.downloadIndividualPdf(submission.student_id, cycleId, examId);
      const candidateName = submission.student?.name || `Student_${submission.student_id}`;
      const filename = `SARAS_Revalida_Result_${candidateName.replace(/\s+/g, "_")}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Individual Revalida Result PDF exported.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export complete result PDF.");
    } finally {
      setDownloadingFullPdf(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Proctor Evaluation Panel">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading evaluation workstation...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell title="Proctor Review">
        <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p role="alert">{loadError}</p>
          <button onClick={handleBackToQueue} className="min-h-[44px] rounded-lg border border-red-300 px-3 font-semibold hover:bg-red-100">Return to review queue</button>
        </div>
      </AppShell>
    );
  }

  // REVIEW QUEUE VIEW
  if (!submissionId) {
    return (
      <AppShell title="Submission Review">
        <div className="space-y-6">
          {/* Queue Header & Filters */}
          <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Submission Review
                </h2>
                <p className="mt-1 text-xs text-white/75 max-w-2xl">
                  Select a student to inspect submissions, check test results, and confirm final scores.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/90 shrink-0 tabular-nums">
                <Users size={14} className="text-[#93C5FD]" />
                <span>{candidateGroups.length} Students · {queue.length} Submissions</span>
              </div>
            </div>

            {/* Evaluation Status & Domain Filter Bars */}
            <div className="border-t border-white/15 pt-3.5 space-y-3">
              {/* Review Status Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-white/90 shrink-0">
                  <CheckCircle2 size={14} className="text-[#34D399]" />
                  <span>Status:</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs backdrop-blur-xs w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setEvaluationFilter("all")}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                      evaluationFilter === "all"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span>All</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                        evaluationFilter === "all"
                          ? "bg-[#1E3576]/10 text-[#1E3576]"
                          : "bg-white/15 text-white/90"
                      }`}
                    >
                      {candidateGroups.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEvaluationFilter("pending")}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                      evaluationFilter === "pending"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <Clock size={12} className={evaluationFilter === "pending" ? "text-[#B45309]" : "text-amber-300"} />
                    <span>Pending</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                        evaluationFilter === "pending"
                          ? "bg-[#1E3576]/10 text-[#1E3576]"
                          : "bg-white/15 text-white/90"
                      }`}
                    >
                      {pendingCandidatesCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEvaluationFilter("evaluated")}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                      evaluationFilter === "evaluated"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <CheckCheck size={12} className={evaluationFilter === "evaluated" ? "text-[#0A6B0A]" : "text-emerald-300"} />
                    <span>Graded</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                        evaluationFilter === "evaluated"
                          ? "bg-[#1E3576]/10 text-[#1E3576]"
                          : "bg-white/15 text-white/90"
                      }`}
                    >
                      {evaluatedCandidatesCount}
                    </span>
                  </button>
                </div>
              </div>

              {/* Dedicated Domain Filter Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-white/90 shrink-0">
                  <Filter size={14} className="text-[#93C5FD]" />
                  <span>Domain:</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs backdrop-blur-xs w-full md:w-auto">
                  {DOMAIN_FILTER_OPTIONS.map((opt) => {
                    const isActive = activeQueueFilter === opt.key;
                    const count = domainCounts[opt.key] ?? 0;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setActiveQueueFilter(opt.key)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                          isActive
                            ? "bg-white text-[#1E3576] shadow-xs font-bold"
                            : "text-white/80 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        {opt.key !== "all" && (
                          <div className="flex h-4 w-4 items-center justify-center rounded bg-white p-0.5 shrink-0 shadow-2xs">
                            <SkillIcon skill={opt.key} className="h-3 w-3 object-contain" />
                          </div>
                        )}
                        <span>{opt.label}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                            isActive
                              ? "bg-[#1E3576]/10 text-[#1E3576]"
                              : "bg-white/15 text-white/90"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Search & Bulk Expand Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student by name, email, or ID..."
                className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-8 text-xs text-[#1D2433] placeholder:text-[#94A3B8] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center text-xs font-bold text-[#94A3B8] hover:text-[#1D2433] cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  if (expandedCandidateIds.size > 0) {
                    collapseAll();
                  } else {
                    expandAll();
                  }
                }}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] shadow-2xs transition-colors cursor-pointer"
              >
                {expandedCandidateIds.size > 0 ? (
                  <>
                    <ChevronUp size={14} className="text-[#2A4AA8]" />
                    <span>Collapse All</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} className="text-[#2A4AA8]" />
                    <span>Expand All</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Candidate Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs">
            {filteredCandidates.length === 0 ? (
              <div className="py-16 text-center px-4">
                <CheckCheck size={36} className="mx-auto text-[#0A6B0A] mb-3" />
                <h3 className="text-base font-bold text-[#1D2433]">
                  {searchQuery
                    ? "No Matching Students"
                    : evaluationFilter === "evaluated"
                    ? "No Graded Students Yet"
                    : evaluationFilter === "pending"
                    ? "Review Queue Clear"
                    : "No Submissions Found"}
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {searchQuery
                    ? "Try adjusting your search or clearing the active filter."
                    : evaluationFilter === "evaluated"
                    ? "Students with confirmed scores will appear here."
                    : evaluationFilter === "pending"
                    ? "All student submissions have been graded."
                    : "No submissions match your active filters."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-4 py-3.5">Domains</th>
                      <th className="px-4 py-3.5">Progress</th>
                      <th className="px-4 py-3.5">Average</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {filteredCandidates.map((c) => {
                      const isExpanded = expandedCandidateIds.has(c.studentId);

                      return (
                        <Fragment key={c.studentId}>
                          {/* Main Candidate Row */}
                          <tr
                            onClick={() => toggleCandidateExpand(c.studentId)}
                            className={`transition-colors cursor-pointer ${
                              isExpanded ? "bg-[#F8FAFC]/90" : "hover:bg-[#F8FAFC]/60"
                            }`}
                          >
                            {/* Col 1: Student */}
                            <td className="px-5 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-sm font-bold text-[#2A4AA8] shrink-0">
                                  {c.student?.name?.charAt(0) ?? "S"}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-[#1D2433] text-sm truncate">
                                    {c.student?.name ?? "Student"}
                                  </div>
                                  <div className="text-xs text-[#64748B] whitespace-nowrap">
                                    {c.student?.email || `ID: ${c.studentId}`}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Col 2: Submitted Domains */}
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap items-center gap-1.5 max-w-sm">
                                {c.submissions.map((sub: any) => (
                                  <span
                                    key={sub.id}
                                    title={formatDomainName(sub.skill_area)}
                                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475569] shadow-2xs whitespace-nowrap"
                                  >
                                    <SkillIcon skill={sub.skill_area} className="h-3 w-3 object-contain shrink-0" />
                                    <span className="capitalize">{sub.skill_area?.replace(/_/g, " ")}</span>
                                  </span>
                                ))}
                              </div>
                            </td>

                            {/* Col 3: Evaluation Progress */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {c.pendingDomains === 0 ? (
                                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A6B0A] tabular-nums">
                                  <CheckCheck size={15} className="text-[#0A6B0A] shrink-0" />
                                  <span>{c.totalDomains} of {c.totalDomains} Graded</span>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309] tabular-nums">
                                    <Clock size={13} className="shrink-0" />
                                    <span>{c.evaluatedDomains} of {c.totalDomains} Graded</span>
                                  </div>
                                  <div className="h-1.5 w-24 bg-[#E4E7EE] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[#B45309] rounded-full"
                                      style={{ width: `${(c.evaluatedDomains / c.totalDomains) * 100}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Col 4: Grade */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {c.officialAvgScore != null ? (
                                <div>
                                  <div className="font-mono font-bold text-sm text-[#0A6B0A] tabular-nums">
                                    {c.officialAvgScore} <span className="text-xs font-normal text-[#64748B]">/ 100</span>
                                  </div>
                                  <span className="text-[10px] font-semibold text-[#0A6B0A]">
                                    Official Avg
                                  </span>
                                </div>
                              ) : c.provisionalAvgScore != null ? (
                                <div>
                                  <div className="font-mono font-bold text-sm text-[#1D2433] tabular-nums">
                                    {c.provisionalAvgScore} <span className="text-xs font-normal text-[#94A3B8]">/ 100</span>
                                  </div>
                                  <span className="text-[10px] text-[#64748B]">
                                    AI Provisional
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#94A3B8]">-</span>
                              )}
                            </td>

                            {/* Col 5: Status */}
                            <td className="px-4 py-4 whitespace-nowrap">
                              {c.pendingDomains === 0 ? (
                                <StatusChip status="graded" label="Graded" />
                              ) : c.evaluatedDomains > 0 ? (
                                <StatusChip status="provisional" label="In Progress" />
                              ) : (
                                <StatusChip status="pending" label="Pending" />
                              )}
                            </td>

                            {/* Col 6: Actions */}
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCandidateExpand(c.studentId);
                                }}
                                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                  isExpanded
                                    ? "bg-[#1E3576] text-white shadow-xs"
                                    : "border border-[#2A4AA8] bg-white text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5"
                                }`}
                              >
                                <span>{isExpanded ? "Hide Domains" : "View Domains"}</span>
                                {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                            </td>
                          </tr>

                          {/* In-Place Expanded Sub-Table */}
                          {isExpanded && (
                            <tr className="bg-[#F8FAFC]">
                              <td colSpan={6} className="px-4 sm:px-6 py-4 border-b border-[#E4E7EE]">
                                <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                                  {/* Expanded Header */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                                        <Sparkles size={15} />
                                      </div>
                                      <div>
                                        <h4 className="font-bold text-sm text-[#1D2433]">
                                          Submissions for {c.student?.name}
                                        </h4>
                                        <p className="text-xs text-[#64748B] tabular-nums">
                                          {c.evaluatedDomains} of {c.totalDomains} domains graded.
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-[#64748B]">
                                        Student ID: <span className="font-mono text-[#1D2433] tabular-nums">{c.studentId}</span>
                                      </span>
                                    </div>
                                  </div>

                                  {/* Domains Table */}
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[580px] text-left text-xs">
                                      <thead>
                                        <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                                          <th className="py-2.5 px-3.5">Domain</th>
                                          <th className="py-2.5 px-3">AI Score</th>
                                          <th className="py-2.5 px-3">Confidence</th>
                                          <th className="py-2.5 px-3">Final Score</th>
                                          <th className="py-2.5 px-3">Status</th>
                                          <th className="py-2.5 px-3.5 text-right">Actions</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E4E7EE]">
                                        {c.submissions.map((sub: any) => {
                                          const isSubEval = isSubmissionEvaluated(sub);
                                          const officialScore = sub.final_score?.final_score ?? sub.final_score?.faculty_score ?? sub.final_score?.proctor_score;

                                          return (
                                            <tr key={sub.id} className="hover:bg-[#F8FAFC]/70 transition-colors">
                                              <td className="py-3 px-3.5">
                                                <div className="flex items-center gap-2.5">
                                                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1 shrink-0 shadow-2xs">
                                                    <SkillIcon skill={sub.skill_area} className="h-4.5 w-4.5 object-contain" />
                                                  </div>
                                                  <div>
                                                    <div className="font-bold text-[#1D2433]">
                                                      {formatDomainName(sub.skill_area)}
                                                    </div>
                                                    <div className="text-[11px] text-[#64748B] tabular-nums">
                                                      #{sub.id}
                                                    </div>
                                                  </div>
                                                </div>
                                              </td>

                                              <td className="py-3 px-3">
                                                <div className="font-mono font-bold text-xs text-[#1D2433] tabular-nums">
                                                  {sub.ai_assessment?.score ?? "-"} <span className="text-[10px] font-normal text-[#94A3B8]">/ {sub.final_score?.max_score ?? 20}</span>
                                                </div>
                                              </td>

                                              <td className="py-3 px-3 font-mono text-xs text-[#64748B] tabular-nums">
                                                {sub.ai_assessment?.confidence ? `${sub.ai_assessment.confidence}%` : "-"}
                                              </td>

                                              <td className="py-3 px-3">
                                                {isSubEval ? (
                                                  <div>
                                                    <div className="font-mono font-bold text-xs text-[#0A6B0A] tabular-nums">
                                                      {officialScore != null ? officialScore : (sub.ai_assessment?.score ?? "-")}{" "}
                                                      <span className="text-[10px] font-normal text-[#64748B]">/ {sub.final_score?.max_score ?? 20}</span>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-[#0A6B0A] bg-[#BFF5D9]/50 border border-[#0A6B0A]/20 rounded px-1.5 py-0.2 mt-0.5">
                                                      <CheckCheck size={9} />
                                                      Confirmed
                                                    </span>
                                                  </div>
                                                ) : (
                                                  <div>
                                                    <span className="text-[11px] text-[#B45309] font-medium bg-[#FEF3C7] px-2 py-0.5 rounded border border-[#B45309]/20">
                                                      Pending
                                                    </span>
                                                  </div>
                                                )}
                                              </td>

                                              <td className="py-3 px-3">
                                                <StatusChip status={sub.status} />
                                              </td>

                                              <td className="py-3 px-3.5 text-right">
                                                {isSubEval ? (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleSelectSubmission(sub.id)}
                                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/10 transition-colors cursor-pointer"
                                                  >
                                                    <span>Review / Edit</span>
                                                    <ArrowRight size={12} />
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleSelectSubmission(sub.id)}
                                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2A4AA8] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
                                                  >
                                                    <span>Evaluate</span>
                                                    <ArrowRight size={12} />
                                                  </button>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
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

  // EVALUATION WORKSTATION VIEW FOR SINGLE SUBMISSION
  const aiScore = submission?.ai_assessment?.score;
  const facultyNumericScore = Number(score);
  const scoreDiff = !isNaN(facultyNumericScore) && aiScore != null ? facultyNumericScore - Number(aiScore) : 0;

  return (
    <AppShell title="Submission Review">
      <div className="space-y-6">
        {/* Breadcrumb & Action Strip */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleBackToQueue}
              className="min-h-[44px] font-semibold text-[#64748B] hover:text-[#2A4AA8] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Review Queue</span>
            </button>
            <ChevronRight size={14} className="text-[#94A3B8]" />
            <span className="font-bold text-[#1D2433]">
              #{submissionId} · {submission?.student?.name} ({formatDomainName(submission?.skill_area)})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <StatusChip status={submission?.status} />
            {['submitted', 'grading_failed'].includes(submission?.status) && (
              <button
                onClick={handleStartGrading}
                disabled={startingGrading}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
              >
                {startingGrading ? <Loader2 size={13} className="animate-spin" /> : <Cpu size={13} />}
                <span>{startingGrading ? "Running Checks..." : "Run Automated Checks"}</span>
              </button>
            )}
            <button
              onClick={handleDownloadAssessmentSheetPdf}
              disabled={downloadingPdf}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#2A4AA8] bg-white px-3.5 py-2 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5 disabled:opacity-50 transition-colors"
            >
              {downloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              <span>{downloadingPdf ? "Exporting..." : "Assessment Sheet PDF"}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Workstation Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column (8 cols): Evidence, Test Suites, Artifacts */}
          <div className="space-y-6 lg:col-span-8 min-w-0">
            {/* Candidate Metadata Banner */}
            <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-sm font-bold text-white shadow-xs border border-white/20">
                    {submission?.student?.name?.charAt(0) ?? "S"}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-white truncate">
                      {submission?.student?.name ?? "Student"}
                    </h3>
                    <p className="text-xs text-white/75 truncate">
                      {submission?.student?.email} · Submission #{submissionId}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 backdrop-blur-xs text-xs text-white">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-white p-0.5 shrink-0 shadow-2xs">
                    <SkillIcon skill={submission?.skill_area} className="h-4.5 w-4.5 object-contain" />
                  </div>
                  <span className="font-bold text-white">{formatDomainName(submission?.skill_area)}</span>
                </div>
              </div>
            </div>

            {/* AI Provisional Assessment Card */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                    <Sparkles size={16} />
                  </div>
                  <h3 className="text-sm font-bold text-[#1D2433]">AI Provisional Score</h3>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  Model: {submission?.ai_assessment?.model_used ?? "qwen2.5-coder"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-2xl font-mono font-extrabold text-[#2A4AA8] tabular-nums">
                    {submission?.ai_assessment?.score ?? "-"}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Provisional Score</div>
                </div>

                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-2xl font-mono font-extrabold text-[#1D2433] tabular-nums">
                    {submission?.ai_assessment?.confidence ?? "-"}%
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Confidence</div>
                </div>

                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-xs font-mono font-bold text-[#1D2433] mt-2 truncate">
                    Automated + AI
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Method</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  AI Feedback
                </h4>
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#334155]">
                  {submission?.ai_assessment?.feedback ?? "No AI feedback recorded."}
                </div>
              </div>
            </div>

            {/* Deterministic Execution Evidence & Test Suite */}
            {Array.isArray(submission?.deterministic_checks) && submission.deterministic_checks.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A6B0A]/10 text-[#0A6B0A]">
                      <Terminal size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-[#1D2433]">
                      Automated Checks & Test Results
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] tabular-nums">
                    {submission.deterministic_checks.filter((c: any) => c.status === "passed").length}/
                    {submission.deterministic_checks.length} Passed
                  </span>
                </div>

                <div className="divide-y divide-[#F1F5F9]">
                  {submission.deterministic_checks.map((check: any) => {
                    const details = typeof check.details === "string" ? JSON.parse(check.details) : (check.details || {});
                    const testResults = details.results || [];

                    return (
                      <div key={check.id} className="py-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {check.evaluation_status === "MET" || check.status === "passed" ? (
                              <CheckCircle2 size={16} className="text-[#0A6B0A] shrink-0" />
                            ) : check.evaluation_status === "PARTIAL" ? (
                              <AlertTriangle size={16} className="text-[#D97706] shrink-0" />
                            ) : check.evaluation_status === "NEEDS_REVIEW" ? (
                              <Clock size={16} className="text-[#2563EB] shrink-0" />
                            ) : (
                              <XCircle size={16} className="text-[#D92D20] shrink-0" />
                            )}
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold capitalize text-[#1D2433]">
                                {check.check_type.replace(/_/g, " ")}
                              </span>
                              {check.eval_type && (
                                <span className="rounded bg-[#F1F5F9] border border-[#CBD5E1] px-1.5 py-0.2 text-[10px] font-mono font-medium text-[#475569] uppercase">
                                  {check.eval_type}
                                </span>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.2 text-[10px] font-bold uppercase ${
                                  check.evaluation_status === "MET" || check.status === "passed"
                                    ? "bg-[#0A6B0A]/10 text-[#0A6B0A]"
                                    : check.evaluation_status === "PARTIAL"
                                    ? "bg-[#D97706]/10 text-[#D97706]"
                                    : check.evaluation_status === "NEEDS_REVIEW"
                                    ? "bg-[#2563EB]/10 text-[#2563EB]"
                                    : "bg-[#D92D20]/10 text-[#D92D20]"
                                }`}
                              >
                                {check.evaluation_status || (check.status === "passed" ? "MET" : "NOT_MET")}
                              </span>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums shrink-0">
                            {check.score != null ? `+${check.score}` : "Needs Review"}{" "}
                            <span className="text-[10px] font-normal text-[#64748B]">/ {check.max_score ?? 10} pts</span>
                          </span>
                        </div>

                        {details.message && (
                          <p className="text-xs text-[#64748B] sm:pl-6">{details.message}</p>
                        )}

                        {/* Test Suite Telemetry Table */}
                        {testResults.length > 0 && (
                          <div className="mt-3 sm:ml-6 overflow-hidden rounded-xl border border-[#E4E7EE] bg-[#F8FAFC]">
                            <div className="flex items-center justify-between border-b border-[#E4E7EE] px-4 py-2 text-xs font-bold text-[#64748B]">
                              <span>Test Cases</span>
                              <span className="tabular-nums">Pass Rate: {details.pass_rate}%</span>
                            </div>

                            <div className="divide-y divide-[#E4E7EE]">
                              {testResults.map((tr: any, idx: number) => (
                                <div key={idx} className="p-3 bg-white space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      {tr.passed ? (
                                        <Check size={14} className="text-[#0A6B0A] shrink-0" />
                                      ) : (
                                        <X size={14} className="text-[#D92D20] shrink-0" />
                                      )}
                                      <span className="text-xs font-semibold text-[#1D2433]">
                                        {tr.description || `Test Case ${idx + 1}`}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      {tr.execution_time && (
                                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                                          {tr.execution_time}
                                        </span>
                                      )}
                                      <span
                                        className={`rounded px-2 py-0.5 text-xs font-bold ${
                                          tr.passed
                                            ? "bg-[#0A6B0A]/10 text-[#0A6B0A]"
                                            : "bg-[#D92D20]/10 text-[#D92D20]"
                                        }`}
                                      >
                                        {tr.status}
                                      </span>
                                    </div>
                                  </div>

                                  {(tr.input || tr.expected_output) && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono bg-[#F8FAFC] p-2 rounded-lg border border-[#E4E7EE]">
                                      <div>
                                        <div className="text-xs uppercase font-bold text-[#64748B]">Input</div>
                                        <div className="text-[#1D2433] whitespace-pre-wrap">{tr.input || "-"}</div>
                                      </div>
                                      <div>
                                        <div className="text-xs uppercase font-bold text-[#64748B]">Expected Output</div>
                                        <div className="text-[#1D2433] whitespace-pre-wrap">{tr.expected_output || "-"}</div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Submitted Source Code & Artifacts */}
            {Array.isArray(submission?.files) && submission.files.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs">
                <h3 className="text-sm font-bold text-[#1D2433] mb-3">Submitted Files</h3>
                <div className="space-y-2">
                  {submission.files.map((file: any) => (
                    <div
                      key={file.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText size={16} className="text-[#2A4AA8] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1D2433] truncate">
                            {file.original_name}
                          </p>
                          <p className="text-xs text-[#64748B] tabular-nums">
                            {Math.round((file.file_size || 0) / 1024)} KB
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewFile(file);
                            setPreviewOpen(true);
                          }}
                          className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-[#2A4AA8]/10 px-3.5 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8] hover:text-white transition-colors"
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          disabled={downloading === file.id}
                          className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475467] shadow-xs hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors"
                        >
                          {downloading === file.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Download size={13} />
                          )}
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column (4 cols): Sticky Official Decision Panel */}
          <div className="space-y-6 lg:col-span-4">
            <div className="sticky top-20 rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-5">
              <div className="border-b border-[#E4E7EE] pb-3">
                <h3 className="text-sm font-bold text-[#1D2433]">Final Scoring</h3>
                <p className="text-xs text-[#64748B]">
                  Confirm the AI score or enter a custom score.
                </p>
              </div>

              {/* Score Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-[#1D2433]">
                    Official Score (0 - {submission?.final_score?.max_points ?? 100})
                  </label>
                  {aiScore != null && (
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      AI: {aiScore}
                      {scoreDiff !== 0 && (
                        <span className={`ml-1 font-bold ${scoreDiff > 0 ? "text-[#0A6B0A]" : "text-[#D92D20]"}`}>
                          ({scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff})
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={Number(submission?.final_score?.max_points || 100)}
                  step={0.5}
                  value={score}
                  onChange={e => setScore(e.target.value)}
                  placeholder={`0 - ${submission?.final_score?.max_points ?? 100}`}
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-lg font-bold text-[#1D2433] tabular-nums transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
                />
              </div>

              {/* Proctor Feedback */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1D2433]">
                  Proctor Remarks
                </label>
                <textarea
                  rows={4}
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
                  placeholder="Add feedback for the student..."
                  className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="score-change-remark" className="text-xs font-bold text-[#1D2433]">
                  Internal change remark
                </label>
                <textarea
                  id="score-change-remark"
                  rows={3}
                  maxLength={2000}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  placeholder="Why was the score changed?"
                  className="w-full resize-y rounded-xl border border-[#E4E7EE] p-3 text-sm leading-relaxed text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
                />
                <p className="text-xs text-[#667085]">Required for score changes. Staff only; not shown to students.</p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={() => handleConfirm(false)}
                  disabled={saving}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0A6B0A] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#085508] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  <span>Confirm AI Score</span>
                </button>

                <button
                  onClick={() => handleConfirm(true)}
                  disabled={saving}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                  <span>Save Custom Score</span>
                </button>
              </div>

              {submission?.final_score && (
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 text-xs text-[#64748B] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-[#1D2433] flex items-center gap-1.5">
                      <CheckCheck size={14} className="text-[#0A6B0A]" />
                      <span>Score Confirmed</span>
                    </div>
                    {submission.final_score.is_released && (
                      <span className="rounded-full bg-[#BFF5D9]/60 px-2 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                        Released
                      </span>
                    )}
                  </div>
                  <div className="text-xs">
                    Recorded grade: <span className="font-mono font-bold text-[#1D2433] tabular-nums">{submission.final_score.faculty_score ?? submission.final_score.final_score}</span> / {submission.final_score.max_score ?? 20}
                  </div>

                  <div className="pt-2 border-t border-[#E4E7EE] space-y-2">
                    <button
                      type="button"
                      onClick={handleReleaseStudentResults}
                      disabled={releasingResults}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 py-2 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A]/20 disabled:opacity-50 transition-colors"
                    >
                      {releasingResults ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                      <span>{submission.final_score.is_released ? "Re-Release Results" : "Release Results"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadFullStudentPdf}
                      disabled={downloadingFullPdf}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E4E7EE] bg-white py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F6F7FB] disabled:opacity-50 transition-colors"
                    >
                      {downloadingFullPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} className="text-[#2A4AA8]" />}
                      <span>Download Result PDF</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <section className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs sm:p-6" aria-labelledby="score-history-heading">
              <div className="flex items-center justify-between gap-3">
                <h3 id="score-history-heading" className="text-sm font-bold text-[#1D2433]">Score history</h3>
                <span className="text-xs text-[#667085]">Staff only</span>
              </div>
              {historyError && (
                <div className="mt-4 space-y-2 text-sm text-[#B42318]">
                  <p role="alert">{historyError}</p>
                  <button type="button" onClick={() => loadScoreHistory(Number(submissionId), historyPage)} className="min-h-11 font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">Retry</button>
                </div>
              )}
              {historyLoading && scoreHistory.length === 0 && <p className="mt-4 text-sm text-[#667085]" role="status">Loading score history...</p>}
              {!historyLoading && !historyError && scoreHistory.length === 0 && (
                <p className="mt-4 text-sm text-[#667085]">No score changes have been recorded for this submission.</p>
              )}
              {scoreHistory.length > 0 && (
                <ol className="mt-4 divide-y divide-[#E4E7EE] border-t border-[#E4E7EE]">
                  {scoreHistory.map((entry) => (
                    <li key={entry.id} className="space-y-1.5 py-4 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="font-mono font-bold tabular-nums text-[#1D2433]">
                          {entry.old_score == null ? "Not set" : Number(entry.old_score).toFixed(1)} to {Number(entry.new_score).toFixed(1)} / {submission.final_score?.max_score ?? 20}
                        </span>
                        <time dateTime={entry.created_at} className="text-xs tabular-nums text-[#667085]">{new Date(entry.created_at).toLocaleString()}</time>
                      </div>
                      <p className="text-xs text-[#667085]">{entry.actor?.name ?? "Former staff member"}</p>
                      <p className="break-words text-sm text-[#344054]">{entry.remark?.trim() || "No remark recorded."}</p>
                    </li>
                  ))}
                </ol>
              )}
              {scoreHistory.length > 0 && historyPage < historyLastPage && (
                <button type="button" onClick={() => loadScoreHistory(Number(submissionId), historyPage + 1)} disabled={historyLoading} className="mt-3 min-h-11 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm font-semibold text-[#2A4AA8] hover:bg-[#F6F7FB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8] disabled:opacity-50">
                  {historyLoading ? "Loading..." : "Load more changes"}
                </button>
              )}
            </section>
          </div>
        </div>
      </div>

      <FilePreviewModal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        file={previewFile}
        submissionId={submissionId}
        studentName={submission?.student?.name}
      />
    </AppShell>
  );
}
