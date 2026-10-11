/**
 * Review.tsx — Faculty evaluation workstation with granular Judge0 test telemetry,
 * AI provisional assessment breakdown, deterministic check evidence, and official scoring panel.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import { proctorApi, gradingApi, submissionsApi, resultsApi } from "@/api/services";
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
import { useState, useEffect, useCallback, useMemo, Fragment } from "react";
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

    for (const [studentId, data] of map.entries()) {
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
      const domainsTaken = new Set(c.submissions.map((s: any) => s.skill_area));
      for (const domain of domainsTaken) {
        if (domain) {
          counts[domain as string] = (counts[domain as string] || 0) + 1;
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
    setSaving(true);
    try {
      await gradingApi.confirmScore(Number(submissionId), {
        faculty_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
        feedback,
      });
      toast.success(override ? "Proctor override saved. Result release is still required." : "Score confirmed. Result release is still required.");
      setSubmission((prev: any) => ({
        ...prev,
        status: "graded",
        final_score: {
          ...prev?.final_score,
          faculty_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
          final_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
          status: override ? "overridden" : "confirmed",
          is_released: false,
        },
      }));
    } catch {
      toast.error("Failed to confirm score.");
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
      <AppShell role="proctor" title="Proctor Evaluation Panel">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading evaluation workstation...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell role="proctor" title="Proctor Review">
        <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p role="alert">{loadError}</p>
          <button onClick={handleBackToQueue} className="min-h-10 rounded-lg border border-red-300 px-3 font-semibold hover:bg-red-100">Return to review queue</button>
        </div>
      </AppShell>
    );
  }

  // REVIEW QUEUE VIEW
  if (!submissionId) {
    return (
      <AppShell role="proctor" title="Proctor Review Queue">
        <div className="space-y-6">
          {/* Queue Header & Filters */}
          <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    Candidate Evaluation Roster
                  </h2>
                  <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
                    Proctor Queue
                  </span>
                </div>
                <p className="mt-1 text-xs text-white/75 max-w-2xl">
                  Select any candidate to expand and inspect their submitted domains, review AI test evidence, and record or modify official scores.
                </p>
              </div>

              <div className="hidden lg:flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/90 shrink-0">
                <Users size={14} className="text-[#93C5FD]" />
                <span>{candidateGroups.length} Examinees ({queue.length} Domain Submissions)</span>
              </div>
            </div>

            {/* Evaluation Status & Domain Filter Bars */}
            <div className="border-t border-white/15 pt-3.5 space-y-3">
              {/* Review Status Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-white/90 shrink-0">
                  <CheckCircle2 size={14} className="text-[#34D399]" />
                  <span>Review Status:</span>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs backdrop-blur-xs overflow-x-auto no-scrollbar w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setEvaluationFilter("all")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      evaluationFilter === "all"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <span>All Candidates</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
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
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      evaluationFilter === "pending"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <Clock size={12} className={evaluationFilter === "pending" ? "text-[#B45309]" : "text-amber-300"} />
                    <span>Needs Evaluation</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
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
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      evaluationFilter === "evaluated"
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <CheckCheck size={12} className={evaluationFilter === "evaluated" ? "text-[#0A6B0A]" : "text-emerald-300"} />
                    <span>Fully Evaluated</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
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
                  <span>Domain Filter:</span>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs backdrop-blur-xs overflow-x-auto no-scrollbar w-full md:w-auto">
                  {DOMAIN_FILTER_OPTIONS.map((opt) => {
                    const isActive = activeQueueFilter === opt.key;
                    const count = domainCounts[opt.key] ?? 0;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setActiveQueueFilter(opt.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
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
                          className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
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
                placeholder="Search examinee by name, email, or student ID..."
                className="h-10 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-8 text-xs text-[#1D2433] placeholder:text-[#94A3B8] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#94A3B8] hover:text-[#1D2433] cursor-pointer"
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
                className="inline-flex min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] shadow-2xs transition-colors cursor-pointer"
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
              <div className="py-16 text-center">
                <CheckCheck size={36} className="mx-auto text-[#0A6B0A] mb-3" />
                <h3 className="text-base font-bold text-[#1D2433]">
                  {searchQuery
                    ? "No Matching Candidates"
                    : evaluationFilter === "evaluated"
                    ? "No Evaluated Candidates Yet"
                    : evaluationFilter === "pending"
                    ? "Evaluation Queue Clear"
                    : "No Candidates Found"}
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {searchQuery
                    ? "Try adjusting your search query or clearing the active domain filter."
                    : evaluationFilter === "evaluated"
                    ? "Candidates whose domains have been fully evaluated will appear here."
                    : evaluationFilter === "pending"
                    ? "All candidate domain submissions have been evaluated and confirmed."
                    : "No candidate submissions match your active filter criteria."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Candidate Examinee</th>
                      <th className="px-4 py-3.5">Submitted Domains</th>
                      <th className="px-4 py-3.5">Evaluation Progress</th>
                      <th className="px-4 py-3.5">Grade</th>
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
                            {/* Col 1: Candidate Examinee */}
                            <td className="px-5 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-sm font-bold text-[#2A4AA8] shrink-0">
                                  {c.student?.name?.charAt(0) ?? "S"}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-[#1D2433] text-sm truncate">
                                    {c.student?.name ?? "Student Candidate"}
                                  </div>
                                  <div className="text-xs text-[#64748B] whitespace-nowrap">
                                    {c.student?.email || `Student ID: ${c.studentId}`}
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
                                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A6B0A]">
                                  <CheckCheck size={15} className="text-[#0A6B0A] shrink-0" />
                                  <span>{c.totalDomains} of {c.totalDomains} Evaluated</span>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
                                    <Clock size={13} className="shrink-0" />
                                    <span>{c.evaluatedDomains} of {c.totalDomains} Evaluated</span>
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
                                <StatusChip status="graded" label="Fully Graded" />
                              ) : c.evaluatedDomains > 0 ? (
                                <StatusChip status="provisional" label="In Progress" />
                              ) : (
                                <StatusChip status="pending" label="Pending Review" />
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
                                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                  isExpanded
                                    ? "bg-[#1E3576] text-white shadow-xs"
                                    : "border border-[#2A4AA8] bg-white text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5"
                                }`}
                              >
                                <span>{isExpanded ? "Hide Domains" : "Review Domains"}</span>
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
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E7EE] pb-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                                        <Sparkles size={15} />
                                      </div>
                                      <div>
                                        <h4 className="font-bold text-sm text-[#1D2433]">
                                          Domain Submissions for {c.student?.name}
                                        </h4>
                                        <p className="text-xs text-[#64748B]">
                                          {c.evaluatedDomains} of {c.totalDomains} domains officially evaluated & confirmed. Click &ldquo;Review / Edit&rdquo; or &ldquo;Evaluate&rdquo; to open each domain workstation.
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-[#64748B]">
                                        Examinee ID: <span className="font-mono text-[#1D2433]">{c.studentId}</span>
                                      </span>
                                    </div>
                                  </div>

                                  {/* Domains Table */}
                                  <div className="overflow-x-auto">
                                    <table className="w-full min-w-[580px] text-left text-xs">
                                      <thead>
                                        <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                                          <th className="py-2.5 px-3.5">Assessment Domain</th>
                                          <th className="py-2.5 px-3">AI Provisional</th>
                                          <th className="py-2.5 px-3">AI Confidence</th>
                                          <th className="py-2.5 px-3">Official Grade</th>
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
                                                    <div className="text-[11px] text-[#64748B]">
                                                      Submission #{sub.id}
                                                    </div>
                                                  </div>
                                                </div>
                                              </td>

                                              <td className="py-3 px-3">
                                                <div className="font-mono font-bold text-xs text-[#1D2433] tabular-nums">
                                                  {sub.ai_assessment?.score ?? "-"} <span className="text-[10px] font-normal text-[#94A3B8]">/ 100</span>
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
                                                      <span className="text-[10px] font-normal text-[#64748B]">/ 100</span>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-[#0A6B0A] bg-[#BFF5D9]/50 border border-[#0A6B0A]/20 rounded px-1.5 py-0.2 mt-0.5">
                                                      <CheckCheck size={9} />
                                                      Official Grade
                                                    </span>
                                                  </div>
                                                ) : (
                                                  <div>
                                                    <span className="text-[11px] text-[#B45309] font-medium bg-[#FEF3C7] px-2 py-0.5 rounded border border-[#B45309]/20">
                                                      Awaiting Grade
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
                                                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3 py-1 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/10 transition-colors cursor-pointer"
                                                  >
                                                    <span>Review / Edit</span>
                                                    <ArrowRight size={12} />
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleSelectSubmission(sub.id)}
                                                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#2A4AA8] px-3 py-1 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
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
    <AppShell role="proctor" title="Submission Review & Final Scoring">
      <div className="space-y-6">
        {/* Breadcrumb & Action Strip */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleBackToQueue}
              className="font-semibold text-[#64748B] hover:text-[#2A4AA8] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Review Queue</span>
            </button>
            <ChevronRight size={14} className="text-[#94A3B8]" />
            <span className="font-bold text-[#1D2433]">
              Submission #{submissionId} &middot; {submission?.student?.name} ({formatDomainName(submission?.skill_area)})
            </span>
          </div>

          <div className="flex items-center gap-3">
            <StatusChip status={submission?.status} />
            {['submitted', 'grading_failed'].includes(submission?.status) && (
              <button
                onClick={handleStartGrading}
                disabled={startingGrading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
              >
                {startingGrading ? <Loader2 size={13} className="animate-spin" /> : <Cpu size={13} />}
                <span>{startingGrading ? "Running Checks..." : "Start Evaluation"}</span>
              </button>
            )}
            <button
              onClick={handleDownloadAssessmentSheetPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4AA8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5 disabled:opacity-50 transition-colors"
            >
              {downloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              <span>{downloadingPdf ? "Exporting PDF..." : "Export Assessment Sheet"}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Workstation Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column (8 cols): Evidence, Test Suites, Artifacts */}
          <div className="space-y-6 lg:col-span-8">
            {/* Candidate Metadata Banner */}
            <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-sm font-bold text-white shadow-xs border border-white/20">
                    {submission?.student?.name?.charAt(0) ?? "C"}
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      {submission?.student?.name ?? "Candidate"}
                    </h3>
                    <p className="text-xs text-white/75">
                      {submission?.student?.email} &middot; Revalida Assessment #{submissionId}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 backdrop-blur-xs text-white">
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-white p-0.5 shrink-0 shadow-2xs">
                      <SkillIcon skill={submission?.skill_area} className="h-4.5 w-4.5 object-contain" />
                    </div>
                    <span className="text-white/80">Domain:</span>
                    <span className="font-bold text-white">{formatDomainName(submission?.skill_area)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Provisional Assessment Card */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                    <Sparkles size={16} />
                  </div>
                  <h3 className="text-sm font-bold text-[#1D2433]">AI Provisional Evaluation</h3>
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
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Model Confidence</div>
                </div>

                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-xs font-mono font-bold text-[#1D2433] mt-2 truncate">
                    Deterministic + LLM
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Verification Mode</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  AI Rubric Observations & Feedback
                </h4>
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#334155]">
                  {submission?.ai_assessment?.feedback ?? "No qualitative evaluation recorded."}
                </div>
              </div>
            </div>

            {/* Deterministic Execution Evidence & Test Suite */}
            {Array.isArray(submission?.deterministic_checks) && submission.deterministic_checks.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A6B0A]/10 text-[#0A6B0A]">
                      <Terminal size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-[#1D2433]">
                      Deterministic Check Evidence & Test Suites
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
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            {check.status === "passed" ? (
                              <CheckCircle2 size={16} className="text-[#0A6B0A]" />
                            ) : (
                              <XCircle size={16} className="text-[#D92D20]" />
                            )}
                            <span className="text-xs font-bold capitalize text-[#1D2433]">
                              {check.check_type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums">
                            +{check.score ?? 10} pts
                          </span>
                        </div>

                        {details.message && (
                          <p className="text-xs text-[#64748B] pl-6">{details.message}</p>
                        )}

                        {/* Test Suite Telemetry Table */}
                        {testResults.length > 0 && (
                          <div className="mt-3 ml-6 overflow-hidden rounded-xl border border-[#E4E7EE] bg-[#F8FAFC]">
                            <div className="flex items-center justify-between border-b border-[#E4E7EE] px-4 py-2 text-xs font-bold text-[#64748B]">
                              <span>Judge0 Automated Test Results</span>
                              <span className="tabular-nums">Pass Rate: {details.pass_rate}%</span>
                            </div>

                            <div className="divide-y divide-[#E4E7EE]">
                              {testResults.map((tr: any, idx: number) => (
                                <div key={idx} className="p-3 bg-white space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      {tr.passed ? (
                                        <Check size={14} className="text-[#0A6B0A]" />
                                      ) : (
                                        <X size={14} className="text-[#D92D20]" />
                                      )}
                                      <span className="text-xs font-semibold text-[#1D2433]">
                                        {tr.description || `Test Case ${idx + 1}`}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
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
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-[#1D2433] mb-3">Submitted Student Artifacts</h3>
                <div className="space-y-2">
                  {submission.files.map((file: any) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5"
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
                          title="Open deliverable preview in the system"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-[#2A4AA8]/10 px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8] hover:text-white transition-colors"
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          disabled={downloading === file.id}
                          title="Download deliverable file"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#475467] shadow-xs hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors"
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
            <div className="sticky top-20 rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-5">
              <div className="border-b border-[#E4E7EE] pb-3">
                <h3 className="text-sm font-bold text-[#1D2433]">Proctor Scoring Workstation</h3>
                <p className="text-xs text-[#64748B]">
                  Confirm the AI score or record an authoritative proctor override.
                </p>
              </div>

              {/* Score Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-[#1D2433]">Final Score (0 - 100)</label>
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
                  max={100}
                  value={score}
                  onChange={e => setScore(e.target.value)}
                  placeholder="e.g. 85"
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-lg font-bold text-[#1D2433] tabular-nums transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
                />
              </div>

              {/* Proctor Feedback */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1D2433]">
                  Proctor Evaluator Remarks
                </label>
                <textarea
                  rows={4}
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
                  placeholder="Record formal academic feedback for student transcript..."
                  className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none"
                />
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
                  <span>Record Proctor Override</span>
                </button>
              </div>

              {submission?.final_score && (
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 text-xs text-[#64748B] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-[#1D2433] flex items-center gap-1.5">
                      <CheckCheck size={14} className="text-[#0A6B0A]" />
                      <span>Status: Score Finalized</span>
                    </div>
                    {submission.final_score.is_released && (
                      <span className="rounded-full bg-[#BFF5D9]/60 px-2 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                        Released
                      </span>
                    )}
                  </div>
                  <div className="text-xs">
                    Current recorded grade: <span className="font-mono font-bold text-[#1D2433] tabular-nums">{submission.final_score.faculty_score ?? submission.final_score.final_score}</span> / 100
                  </div>

                  <div className="pt-2 border-t border-[#E4E7EE] space-y-2">
                    <button
                      type="button"
                      onClick={handleReleaseStudentResults}
                      disabled={releasingResults}
                      className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 py-2 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A]/20 disabled:opacity-50 transition-colors"
                    >
                      {releasingResults ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                      <span>{submission.final_score.is_released ? "Re-Release Results" : "Release Results to Candidate"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadFullStudentPdf}
                      disabled={downloadingFullPdf}
                      className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#E4E7EE] bg-white py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F6F7FB] disabled:opacity-50 transition-colors"
                    >
                      {downloadingFullPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} className="text-[#2A4AA8]" />}
                      <span>Download Complete Result PDF</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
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
