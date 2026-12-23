/**
 * Review.tsx: Faculty and Proctor evaluation workstation with granular Judge0 test telemetry,
 * AI provisional assessment breakdown, deterministic check evidence, and official scoring panel.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import { proctorApi, gradingApi, submissionsApi, resultsApi } from "@/api/services";
import type { ScoreHistoryEntry, ItemizedCriterionScore } from "@/api/services";
import { compareReviews, loadedReview, type ReviewDraft } from "@/lib/reviewDraft";
import { discardReview, useReviewGuard } from "@/lib/useReviewGuard";
import { prepareReviewScores } from "@/lib/reviewScores";
import { useAuth } from "@/contexts/AuthContext";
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
  History,
  ArrowDown,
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
  Layers,
} from "lucide-react";
import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react";
import { toast } from "sonner";
import ReleaseDialog, { type ReleaseScope } from "@/components/saras/ReleaseDialog";
import { downloadBlob } from "@/lib/utils";
import { maxPointsOf } from "@/lib/scoreFormat";
import FilePreviewModal from "@/components/saras/FilePreviewModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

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

export function formatEvaluatorRole(role?: string | null): string {
  if (!role) return "Evaluator";
  if (role === "proctor" || role === "faculty") return "Proctor Evaluator";
  if (role === "dean") return "College Dean";
  if (role === "program_chair") return "Program Chair";
  if (role === "admin" || role === "edp") return "EDP Administrator";
  return role.replace(/_/g, " ");
}

export function resolveReviewPermissions(
  can: (cap: any) => boolean,
  isReleased: boolean
) {
  const canValidateScores = can("can_validate_scores");
  const canModifyScores = can("can_modify_scores");
  const canReleaseResults = can("can_release_results");
  const canRunPipeline = can("can_run_pipeline");
  return {
    canValidateScores,
    canModifyScores,
    canReleaseResults,
    canRunPipeline,
    canEditScoringForm: (canValidateScores || canModifyScores) && !isReleased,
  };
}

export default function FacultyReview() {
  const { user, can } = useAuth();
  const canValidateScores = can("can_validate_scores");
  const canModifyScores = can("can_modify_scores");
  const canReleaseResults = can("can_release_results");
  const canRunPipeline = can("can_run_pipeline");
  const canEditScoringForm = canValidateScores || canModifyScores;
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
  const [submissionId, setSubmissionId] = useState<string | null>(queryId);

  const [submission, setSubmission] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewRefresh, setReviewRefresh] = useState(0);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [remark, setRemark] = useState("");
  const [supportingEvidence, setSupportingEvidence] = useState("");
  const [criterionDrafts, setCriterionDrafts] = useState<ItemizedCriterionScore[]>([]);
  const [savedDraft, setSavedDraft] = useState<ReviewDraft | null>(null);
  const [conflict, setConflict] = useState<any>(null);
  const [saveWarning, setSaveWarning] = useState("");
  const draft = { score, criteria: criterionDrafts, feedback, remark, supportingEvidence };
  const dirty = !!(submissionId && savedDraft && String(submission?.id) === submissionId &&
    JSON.stringify(savedDraft) !== JSON.stringify(draft));
  useReviewGuard(dirty);
  const applyDraft = useCallback((next: ReviewDraft) => {
    setScore(next.score);
    setFeedback(next.feedback);
    setRemark(next.remark);
    setSupportingEvidence(next.supportingEvidence);
    setCriterionDrafts(next.criteria);
  }, []);
  const comparison = savedDraft && conflict ? compareReviews(savedDraft, draft, loadedReview(conflict)) : null;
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
  const [releaseScope, setReleaseScope] = useState<ReleaseScope | null>(null);
  const [downloadingFullPdf, setDownloadingFullPdf] = useState(false);
  const [activeQueueFilter, setActiveQueueFilter] = useState<string>("all");
  const [evaluationFilter, setEvaluationFilter] = useState<"all" | "pending" | "evaluated">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCandidateForModal, setSelectedCandidateForModal] = useState<any | null>(null);
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Score adjustments modal states
  const [domainHistoryModalSub, setDomainHistoryModalSub] = useState<any | null>(null);
  const [domainHistoryEntries, setDomainHistoryEntries] = useState<ScoreHistoryEntry[]>([]);
  const [domainHistoryLoading, setDomainHistoryLoading] = useState(false);
  const [domainHistoryError, setDomainHistoryError] = useState<string | null>(null);

  const [allAdjustmentsModalOpen, setAllAdjustmentsModalOpen] = useState(false);
  const [allAdjustmentsList, setAllAdjustmentsList] = useState<ScoreHistoryEntry[]>([]);
  const [allAdjustmentsLoading, setAllAdjustmentsLoading] = useState(false);
  const [allAdjustmentsError, setAllAdjustmentsError] = useState<string | null>(null);
  const [allAdjustmentsPage, setAllAdjustmentsPage] = useState(1);
  const [allAdjustmentsLastPage, setAllAdjustmentsLastPage] = useState(1);
  const [allAdjustmentsTotal, setAllAdjustmentsTotal] = useState(0);

  const [workstationHistoryModalOpen, setWorkstationHistoryModalOpen] = useState(false);

  const openDomainHistoryModal = useCallback(async (sub: any) => {
    setDomainHistoryModalSub(sub);
    setDomainHistoryEntries([]);
    setDomainHistoryLoading(true);
    setDomainHistoryError(null);
    try {
      const { data } = await proctorApi.getScoreHistory(sub.id, 1);
      setDomainHistoryEntries(data.data || []);
    } catch {
      setDomainHistoryError("Failed to load adjustment history for this domain.");
    } finally {
      setDomainHistoryLoading(false);
    }
  }, []);

  const closeDomainHistoryModal = useCallback(() => {
    setDomainHistoryModalSub(null);
    setDomainHistoryEntries([]);
  }, []);

  const loadAllAdjustments = useCallback(async (page = 1) => {
    setAllAdjustmentsLoading(true);
    setAllAdjustmentsError(null);
    try {
      const { data } = await proctorApi.getAllScoreAdjustments({ page, per_page: 15 });
      setAllAdjustmentsList(data.data || []);
      setAllAdjustmentsPage(data.current_page || 1);
      setAllAdjustmentsLastPage(data.last_page || 1);
      setAllAdjustmentsTotal(data.total || 0);
    } catch {
      setAllAdjustmentsError("Could not load score adjustments log.");
    } finally {
      setAllAdjustmentsLoading(false);
    }
  }, []);

  const openAllAdjustmentsModal = useCallback(() => {
    setAllAdjustmentsModalOpen(true);
    loadAllAdjustments(1);
  }, [loadAllAdjustments]);

  const closeAllAdjustmentsModal = useCallback(() => {
    setAllAdjustmentsModalOpen(false);
  }, []);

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

      let totalAdjustments = 0;
      for (const sub of subs) {
        if (sub.score_adjustments_count) {
          totalAdjustments += Number(sub.score_adjustments_count);
        }
      }

      groups.push({
        studentId,
        student: data.student,
        submissions: subs,
        totalDomains: total,
        evaluatedDomains: evaluatedCount,
        pendingDomains: pendingCount,
        totalAdjustments,
        hasAdjustments: totalAdjustments > 0,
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

  const totalQueueAdjustmentsCount = useMemo(() => {
    return queue.reduce((sum, item: any) => sum + (Number(item?.score_adjustments_count) || 0), 0);
  }, [queue]);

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

  const openCandidateModal = useCallback((candidate: any) => {
    setSelectedCandidateForModal(candidate);
  }, []);

  const closeCandidateModal = useCallback(() => {
    setSelectedCandidateForModal(null);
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
    setSelectedCandidateForModal(null);
    setSubmissionId(strId);
    setSearchParams({ id: strId });
  }, [setSearchParams]);

  const handleBackToQueue = useCallback(() => {
    if (dirty && !discardReview()) return;
    setSubmissionId(null);
    setSearchParams({});
  }, [dirty, setSearchParams]);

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
    let active = true;
    setLoadError(null);
    setSaveWarning("");
    setSavedDraft(null);
    setConflict(null);
    setReleaseScope(null);
    setSubmission(null);
    applyDraft(loadedReview({}));
    if (submissionId) {
      setLoading(true);
      proctorApi
        .getSubmission(Number(submissionId))
        .then(({ data }) => {
          if (!active) return;
          const initial = loadedReview(data);
          setSubmission(data);
          setSavedDraft(initial);
          applyDraft(initial);
        })
        .catch((error: any) => {
          if (!active) return;
          setSubmission(null);
          setScore("");
          setFeedback("");
          setLoadError(error?.response?.status === 403 ? "This submission is outside your assigned roster." : "This submission could not be loaded. Check your connection and try again.");
        })
        .finally(() => { if (active) setLoading(false); });
    } else {
      setLoading(true);
      proctorApi
        .getReviewQueue()
        .then(({ data }) => {
          if (!active) return;
          const list = Array.isArray(data)
            ? data
            : data && Array.isArray((data as any).data)
            ? (data as any).data
            : [];
          setQueue(list);
        })
        .catch((error: any) => {
          if (!active) return;
          setQueue([]);
          setLoadError(error?.response?.status === 403 ? "You do not have permission to view this review queue." : "The review queue could not be loaded. Check your connection and try again.");
        })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [submissionId, reviewRefresh, applyDraft]);

  const derivedTotalScore = useMemo(() => {
    if (criterionDrafts.length > 0) {
      const sum = criterionDrafts.reduce((acc, item) => acc + (Number(item.awarded_points) || 0), 0);
      return Math.round(sum * 100) / 100;
    }
    return Number(score) || 0;
  }, [criterionDrafts, score]);

  const derivedMaxPoints = useMemo(() => {
    if (criterionDrafts.length > 0) {
      const sum = criterionDrafts.reduce((acc, item) => acc + (Number(item.max_points) || 0), 0);
      return sum > 0 ? Math.round(sum * 100) / 100 : 100;
    }
    return Number(submission?.final_score?.max_points || 100);
  }, [criterionDrafts, submission?.final_score?.max_points]);

  const resolveConflict = (keepEdits: boolean) => {
    if (!conflict || !comparison) return;
    const latest = loadedReview(conflict);
    setSubmission(conflict);
    setSavedDraft(latest);
    applyDraft(keepEdits ? comparison.merged : latest);
    setConflict(null);
    setSaveWarning("");
    loadScoreHistory(Number(submissionId), 1);
  };

  const handleConfirm = async (override: boolean) => {
    if (!submissionId || saving || conflict || String(submission?.id) !== submissionId) return;
    if (override ? !canModifyScores : !canValidateScores) {
      toast.error(
        override
          ? "You do not have permission to modify criterion scores."
          : "You do not have permission to validate academic scores."
      );
      return;
    }

    const originalCriteria: ItemizedCriterionScore[] =
      submission?.criterion_scores || submission?.itemized_scoring?.criteria || [];

    const baseline =
      submission?.itemized_scoring?.calculated_total ??
      submission?.final_score?.faculty_score ??
      submission?.final_score?.final_score ??
      submission?.ai_assessment?.score;
    const review = prepareReviewScores(originalCriteria, criterionDrafts, baseline, score, override);
    if ("error" in review) {
      toast.error(review.error);
      return;
    }
    if (review.changed && !remark.trim()) {
      toast.error("Provide a mandatory justification explaining the criterion score adjustment.");
      return;
    }

    setSaveWarning("");
    setSaving(true);
    try {
      await gradingApi.confirmScore(Number(submissionId), {
        review_revision: submission?.review_revision,
        ...review.payload,
        feedback,
        remark: remark.trim(),
        justification: remark.trim(),
        supporting_evidence: supportingEvidence.trim() || null,
      });
      if (activeHistoryId.current !== Number(submissionId)) return;
      setSavedDraft(null);
      toast.success(
        override
          ? "Itemized criterion scores saved. Result release is still required."
          : "Criterion scores confirmed. Result release is still required."
      );
      setReviewRefresh((refresh) => refresh + 1);
      setRemark("");
      setSupportingEvidence("");
      loadScoreHistory(Number(submissionId), 1);
    } catch (error: any) {
      if (activeHistoryId.current !== Number(submissionId)) return;
      const denied = () => {
        setSavedDraft(null);
        applyDraft(loadedReview({}));
        setSubmission(null);
        setLoadError("You can no longer review this assessment.");
      };
      const unavailable = (cause: any) => {
        if ([401, 403, 404].includes(cause?.response?.status)) denied();
        else setSaveWarning("Save not verified. Your draft is still in this tab. Check your connection and retry.");
      };
      if (error?.response?.status === 409) {
        try {
          const { data } = await proctorApi.getSubmission(Number(submissionId));
          if (activeHistoryId.current !== Number(submissionId)) return;
          if (String(data.id) !== submissionId) return denied();
          setConflict(data);
          toast.error("Another review was saved. Compare the versions before continuing.");
        } catch (cause) {
          if (activeHistoryId.current === Number(submissionId)) unavailable(cause);
        }
      } else if (error?.response?.status === 422) {
        toast.error(error.response.data?.message || "Check the score and feedback fields.");
      } else {
        unavailable(error);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStartGrading = async () => {
    if (!submissionId) return;
    setStartingGrading(true);
    try {
      await gradingApi.startGrading(Number(submissionId));
      setReviewRefresh((refresh) => refresh + 1);
      toast.success("Grading queued.");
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

  const handleReleaseStudentResults = () => {
    const cycleId = submission?.exam?.revalida_cycle_id;
    const examId = submission?.exam_id;
    if (!submission?.student_id || !cycleId || !examId) {
      toast.error("Check the student, examination and cycle for this result.");
      return;
    }
    setReleaseScope({ studentId: submission.student_id, cycleId, examId });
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

  const editingLocked = saving || startingGrading || !!conflict || Boolean(submission?.final_score?.is_released);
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

          {/* Search & Roster Count Toolbar */}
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

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={openAllAdjustmentsModal}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D2433] shadow-xs hover:bg-[#F8FAFC] hover:border-[#2A4AA8] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                title="View all recent score adjustments made by proctors across examinees"
              >
                <History size={15} className="text-[#2A4AA8]" />
                <span>Score Adjustments Log</span>
                {totalQueueAdjustmentsCount > 0 && (
                  <span className="rounded-full bg-[#FEF3C7] border border-[#B45309]/30 text-[#B45309] px-2 py-0.5 text-[10px] font-mono font-bold tabular-nums">
                    {totalQueueAdjustmentsCount}
                  </span>
                )}
              </button>

              <div className="text-xs text-[#64748B] tabular-nums font-medium shrink-0">
                Showing <span className="font-bold text-[#1D2433]">{filteredCandidates.length}</span> candidates
              </div>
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
                      return (
                        <tr
                          key={c.studentId}
                          onClick={() => openCandidateModal(c)}
                          className="hover:bg-[#F8FAFC]/80 transition-colors cursor-pointer"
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
                            <div className="flex items-center gap-2">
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
                              {c.hasAdjustments && (
                                <span
                                  title={`${c.totalAdjustments} score adjustment event${c.totalAdjustments > 1 ? "s" : ""} recorded`}
                                  className="inline-flex items-center gap-1 rounded bg-[#FEF3C7] border border-[#B45309]/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]"
                                >
                                  <Clock size={10} />
                                  Adjusted
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Col 4: Grade */}
                          <td className="px-4 py-4 whitespace-nowrap">
                            {c.officialAvgScore != null ? (
                              <div>
                                <div className="font-mono font-bold text-sm text-[#0A6B0A] tabular-nums">
                                  {c.officialAvgScore} <span className="text-xs font-normal text-[#64748B]">pts avg</span>
                                </div>
                                <span className="text-[10px] font-semibold text-[#0A6B0A]">
                                  Official Avg
                                </span>
                              </div>
                            ) : c.provisionalAvgScore != null ? (
                              <div>
                                <div className="font-mono font-bold text-sm text-[#1D2433] tabular-nums">
                                  {c.provisionalAvgScore} <span className="text-xs font-normal text-[#94A3B8]">pts avg</span>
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
                                openCandidateModal(c);
                              }}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                            >
                              <span>View Domains</span>
                              <Layers size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Candidate Domains Modal */}
          <Dialog
            open={Boolean(selectedCandidateForModal)}
            onOpenChange={(open) => {
              if (!open) closeCandidateModal();
            }}
          >
            <DialogContent className="w-[calc(100vw-2rem)] max-w-4xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl">
              {/* Modal Header */}
              <DialogHeader className="p-5 sm:p-6 border-b border-[#E4E7EE] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-sm font-bold text-[#2A4AA8] shrink-0 border border-[#2A4AA8]/20">
                    {selectedCandidateForModal?.student?.name?.charAt(0) ?? "S"}
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="font-bold text-base sm:text-lg text-[#1D2433] truncate">
                      Submissions for {selectedCandidateForModal?.student?.name}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-[#64748B] tabular-nums mt-0.5">
                      {selectedCandidateForModal?.evaluatedDomains} of {selectedCandidateForModal?.totalDomains} domains graded · Student ID: <span className="font-mono font-semibold text-[#1D2433]">{selectedCandidateForModal?.studentId}</span>
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedCandidateForModal?.officialAvgScore != null ? (
                    <div className="rounded-xl border border-[#0A6B0A]/20 bg-[#BFF5D9]/30 px-3 py-1.5 text-right">
                      <div className="font-mono font-bold text-sm text-[#0A6B0A] tabular-nums leading-none">
                        {selectedCandidateForModal.officialAvgScore} <span className="text-[11px] font-normal text-[#64748B]">pts avg</span>
                      </div>
                      <span className="text-[10px] font-semibold text-[#0A6B0A]">Official Avg</span>
                    </div>
                  ) : selectedCandidateForModal?.provisionalAvgScore != null ? (
                    <div className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-right">
                      <div className="font-mono font-bold text-sm text-[#1D2433] tabular-nums leading-none">
                        {selectedCandidateForModal.provisionalAvgScore} <span className="text-[11px] font-normal text-[#64748B]">pts avg</span>
                      </div>
                      <span className="text-[10px] text-[#64748B]">AI Provisional</span>
                    </div>
                  ) : null}

                  {selectedCandidateForModal && (
                    <StatusChip
                      status={
                        selectedCandidateForModal.pendingDomains === 0
                          ? "graded"
                          : selectedCandidateForModal.evaluatedDomains > 0
                          ? "provisional"
                          : "pending"
                      }
                      label={
                        selectedCandidateForModal.pendingDomains === 0
                          ? "Graded"
                          : selectedCandidateForModal.evaluatedDomains > 0
                          ? "In Progress"
                          : "Pending"
                      }
                    />
                  )}
                </div>
              </DialogHeader>

              {/* Modal Body: Domains Table */}
              <div className="p-5 sm:p-6 overflow-y-auto overflow-x-auto flex-1">
                <table className="w-full min-w-[620px] text-left text-xs">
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
                    {selectedCandidateForModal?.submissions?.map((sub: any) => {
                      const isSubEval = isSubmissionEvaluated(sub);
                      const officialScore = sub.final_score?.final_score ?? sub.final_score?.faculty_score ?? sub.final_score?.proctor_score;

                      return (
                        <tr key={sub.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                          <td className="py-3.5 px-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1.5 shrink-0 shadow-2xs">
                                <SkillIcon skill={sub.skill_area} className="h-4.5 w-4.5 object-contain" />
                              </div>
                              <div>
                                <div className="font-bold text-[#1D2433]">
                                  {formatDomainName(sub.skill_area)}
                                </div>
                                <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                                  #{sub.id}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="font-mono font-bold text-xs text-[#1D2433] tabular-nums">
                              {sub.ai_assessment?.score ?? "-"} <span className="text-[10px] font-normal text-[#94A3B8]">/ {maxPointsOf(sub.final_score)}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 font-mono text-xs text-[#64748B] tabular-nums">
                            {sub.ai_assessment?.confidence ? `${sub.ai_assessment.confidence}%` : "-"}
                          </td>

                          <td className="py-3.5 px-3">
                            {isSubEval ? (
                              <div>
                                <div className="font-mono font-bold text-xs text-[#0A6B0A] tabular-nums">
                                  {officialScore != null ? officialScore : (sub.ai_assessment?.score ?? "-")}{" "}
                                  <span className="text-[10px] font-normal text-[#64748B]">/ {maxPointsOf(sub.final_score)}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-[#0A6B0A] bg-[#BFF5D9]/50 border border-[#0A6B0A]/20 rounded px-1.5 py-0.5">
                                    <CheckCheck size={9} />
                                    Confirmed
                                  </span>
                                  {Boolean(sub.score_adjustments_count && sub.score_adjustments_count > 0) && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openDomainHistoryModal(sub);
                                      }}
                                      className="inline-flex items-center gap-1 text-[9px] font-bold text-[#B45309] bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#B45309]/30 rounded px-1.5 py-0.5 transition-colors cursor-pointer"
                                      title="Click to view score adjustments log for this deliverable"
                                    >
                                      <Clock size={9} />
                                      <span>{sub.score_adjustments_count} Adjustment{sub.score_adjustments_count > 1 ? "s" : ""}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <span className="text-[11px] text-[#B45309] font-medium bg-[#FEF3C7] px-2 py-0.5 rounded border border-[#B45309]/20">
                                  Pending
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3">
                            <StatusChip status={sub.status} />
                          </td>

                          <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                            {isSubEval ? (
                              <button
                                type="button"
                                onClick={() => handleSelectSubmission(sub.id)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                              >
                                <span>Review / Edit</span>
                                <ArrowRight size={13} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSelectSubmission(sub.id)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                              >
                                <span>Evaluate</span>
                                <ArrowRight size={13} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Modal Footer */}
              <div className="p-4 sm:p-5 border-t border-[#E4E7EE] bg-[#F8FAFC] flex justify-end">
                <button
                  type="button"
                  onClick={closeCandidateModal}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                >
                  Close
                </button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Domain Score Adjustment History Modal */}
          <Dialog
            open={Boolean(domainHistoryModalSub)}
            onOpenChange={(open) => {
              if (!open) closeDomainHistoryModal();
            }}
          >
            <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl z-[60]">
              <DialogHeader className="p-5 border-b border-[#E4E7EE] bg-[#F8FAFC]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
                      <Clock size={16} />
                    </div>
                    <div>
                      <DialogTitle className="font-bold text-base text-[#1D2433]">
                        Score Adjustment History
                      </DialogTitle>
                      <DialogDescription className="text-xs text-[#64748B] mt-0.5">
                        {selectedCandidateForModal?.student?.name} · {formatDomainName(domainHistoryModalSub?.skill_area)} (Submission #{domainHistoryModalSub?.id})
                      </DialogDescription>
                    </div>
                  </div>
                  {domainHistoryEntries.length > 0 && (
                    <span className="rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                      {domainHistoryEntries.length} event{domainHistoryEntries.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </DialogHeader>

              <div className="p-5 overflow-y-auto flex-1 space-y-3.5">
                {domainHistoryLoading && (
                  <div className="flex items-center justify-center py-8 text-xs text-[#64748B] gap-2">
                    <Loader2 size={16} className="animate-spin text-[#2A4AA8]" />
                    <span>Loading score adjustment audit log...</span>
                  </div>
                )}

                {domainHistoryError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                    {domainHistoryError}
                  </div>
                )}

                {!domainHistoryLoading && !domainHistoryError && domainHistoryEntries.length === 0 && (
                  <div className="py-8 text-center text-xs text-[#64748B]">
                    No score adjustments recorded for this domain deliverable.
                  </div>
                )}

                {!domainHistoryLoading && domainHistoryEntries.map((entry, idx) => {
                  const prevVal = entry.previous_score ?? entry.old_score;
                  const evaluatorName = entry.evaluator?.name ?? entry.actor?.name ?? "Authorized Proctor";
                  const timeStr = entry.timestamp ?? entry.created_at;

                  return (
                    <div
                      key={entry.id || idx}
                      className="rounded-xl border border-[#E4E7EE] bg-white p-4 shadow-2xs space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1E3576] bg-[#2A4AA8]/10 px-2 py-0.5 rounded">
                            {entry.criterion_code || "Criterion"}
                          </span>
                          <span className="font-bold text-xs text-[#1D2433]">
                            {entry.criterion_name || "General Score Override"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                          <span className="text-[#64748B] line-through">{prevVal != null ? prevVal : "–"}</span>
                          <span className="text-[#64748B]">→</span>
                          <span className="font-bold text-[#0A6B0A] bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                            {entry.new_score}
                          </span>
                          {entry.max_points != null && (
                            <span className="text-[10px] text-[#64748B]">/ {entry.max_points} pts</span>
                          )}
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <div className="text-[#1D2433] bg-[#F8FAFC] rounded-lg p-2.5 border border-[#E4E7EE]/80">
                          <span className="font-semibold text-[#475569] block text-[11px] mb-0.5">Evaluator Justification:</span>
                          <p className="italic text-[#334155]">"{entry.justification ?? entry.remark ?? "Score confirmed by proctor."}"</p>
                        </div>
                        {entry.supporting_evidence && (
                          <div className="text-[11px] text-[#64748B] pt-1">
                            <span className="font-semibold text-[#475569]">Evidence: </span>
                            {entry.supporting_evidence}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[11px] text-[#64748B] border-t border-[#F8FAFC]">
                        <div className="flex items-center gap-1.5">
                          <User size={12} className="text-[#2A4AA8]" />
                          <span className="font-semibold text-[#1D2433]">{evaluatorName}</span>
                          <span className="text-[10px] bg-[#E4E7EE] px-1.5 py-0.2 rounded text-[#475569]">
                            {formatEvaluatorRole(entry.evaluator?.role)}
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-[10px] text-[#64748B]">
                          {timeStr ? new Date(timeStr).toLocaleString() : "Recent"}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 sm:p-5 border-t border-[#E4E7EE] bg-[#F8FAFC] flex items-center justify-between">
                <button
                  type="button"
                  onClick={closeDomainHistoryModal}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                >
                  Close
                </button>
                {domainHistoryModalSub && (
                  <button
                    type="button"
                    onClick={() => {
                      const sId = domainHistoryModalSub.id;
                      closeDomainHistoryModal();
                      handleSelectSubmission(sId);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#2A4AA8] text-xs font-semibold text-white hover:bg-[#1E3576] transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <span>Open in Workstation</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Centralized Roster Score Adjustments Log Modal */}
          <Dialog
            open={allAdjustmentsModalOpen}
            onOpenChange={(open) => {
              if (!open) closeAllAdjustmentsModal();
            }}
          >
            <DialogContent className="w-[calc(100vw-2rem)] max-w-4xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl">
              <DialogHeader className="p-5 sm:p-6 border-b border-[#E4E7EE] bg-[#F8FAFC]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A4AA8]/10 border border-[#2A4AA8]/20 text-[#2A4AA8] shrink-0">
                      <History size={18} />
                    </div>
                    <div>
                      <DialogTitle className="font-bold text-base sm:text-lg text-[#1D2433]">
                        Score Adjustments Log
                      </DialogTitle>
                      <DialogDescription className="text-xs text-[#64748B] mt-0.5">
                        Chronological append-only ledger of proctor score modifications across all assigned examinees.
                      </DialogDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 tabular-nums">
                      {allAdjustmentsTotal} Total Adjustment{allAdjustmentsTotal !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              </DialogHeader>

              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3">
                {allAdjustmentsLoading && (
                  <div className="flex items-center justify-center py-12 text-xs text-[#64748B] gap-2">
                    <Loader2 size={16} className="animate-spin text-[#2A4AA8]" />
                    <span>Loading centralized adjustment log...</span>
                  </div>
                )}

                {allAdjustmentsError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                    {allAdjustmentsError}
                  </div>
                )}

                {!allAdjustmentsLoading && !allAdjustmentsError && allAdjustmentsList.length === 0 && (
                  <div className="py-12 text-center text-xs text-[#64748B]">
                    No score adjustments recorded yet across your assigned examinees.
                  </div>
                )}

                {!allAdjustmentsLoading && allAdjustmentsList.length > 0 && (
                  <div className="divide-y divide-[#E4E7EE] border border-[#E4E7EE] rounded-xl overflow-hidden bg-white">
                    {allAdjustmentsList.map((entry) => {
                      const prevVal = entry.previous_score ?? entry.old_score;
                      const evaluatorName = entry.evaluator?.name ?? entry.actor?.name ?? "Authorized Proctor";
                      const timeStr = entry.timestamp ?? entry.created_at;

                      return (
                        <div key={entry.id} className="p-4 hover:bg-[#F8FAFC] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-xs text-[#1D2433]">
                                {entry.student?.name || "Student Examinee"}
                              </span>
                              <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                                ({entry.student?.student_id || entry.student?.email || "ID"})
                              </span>
                              <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569] capitalize">
                                {entry.skill_area?.replace(/_/g, " ") || "Assessment Domain"}
                              </span>
                              <span className="text-[11px] font-mono text-[#94A3B8]">
                                Sub #{entry.submission_id}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#1E3576] bg-[#2A4AA8]/10 px-1.5 py-0.2 rounded text-[11px]">
                                {entry.criterion_code || "Criterion"}
                              </span>
                              <span className="text-[#334155] font-medium text-xs">
                                {entry.criterion_name || "General Score Override"}
                              </span>
                              <span className="text-[#64748B]">·</span>
                              <div className="flex items-center gap-1 font-mono text-xs tabular-nums">
                                <span className="text-[#64748B] line-through">{prevVal != null ? prevVal : "–"}</span>
                                <span className="text-[#64748B]">→</span>
                                <span className="font-bold text-[#0A6B0A] bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                  {entry.new_score}
                                </span>
                                {entry.max_points != null && (
                                  <span className="text-[10px] text-[#64748B]">/ {entry.max_points} pts</span>
                                )}
                              </div>
                            </div>

                            <div className="text-xs text-[#475569] bg-[#F8FAFC] rounded-md px-2.5 py-1.5 border border-[#E4E7EE]/60 italic">
                              "{entry.justification ?? entry.remark ?? "Score confirmed by proctor."}"
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-[#64748B] pt-0.5">
                              <span>Evaluator: <strong className="text-[#1D2433]">{evaluatorName}</strong></span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{timeStr ? new Date(timeStr).toLocaleString() : "Recent"}</span>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center md:self-center">
                            {entry.submission_id && (
                              <button
                                type="button"
                                onClick={() => {
                                  closeAllAdjustmentsModal();
                                  handleSelectSubmission(entry.submission_id!);
                                }}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/10 transition-colors cursor-pointer"
                              >
                                <span>Inspect Deliverable</span>
                                <ArrowRight size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Pagination Controls */}
                {allAdjustmentsLastPage > 1 && (
                  <div className="flex items-center justify-between pt-3 text-xs text-[#64748B]">
                    <span>Page {allAdjustmentsPage} of {allAdjustmentsLastPage}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={allAdjustmentsPage <= 1}
                        onClick={() => loadAllAdjustments(allAdjustmentsPage - 1)}
                        className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white disabled:opacity-40 hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={allAdjustmentsPage >= allAdjustmentsLastPage}
                        onClick={() => loadAllAdjustments(allAdjustmentsPage + 1)}
                        className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white disabled:opacity-40 hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 border-t border-[#E4E7EE] bg-[#F8FAFC] flex justify-end">
                <button
                  type="button"
                  onClick={closeAllAdjustmentsModal}
                  className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </DialogContent>
          </Dialog>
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
      {releaseScope && <ReleaseDialog scope={releaseScope} close={() => setReleaseScope(null)}
        released={() => setReviewRefresh(n => n + 1)} />}
      <div className="space-y-6">
        {comparison && (
          <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-900">
            <h2 className="font-bold">This assessment changed while you were editing</h2>
            <p className="mt-1">Review the differences. Keeping edits applies only the fields you changed. Check them again before saving.</p>
            {!comparison.sameRubric && <p>The rubric changed. Copy any notes you need before loading the new rubric.</p>}
            {conflict.final_score?.is_released && <p>The result has been released. Further changes are locked.</p>}
            {comparison.rows.length > 0 && (
              <table className="my-3 w-full table-fixed text-left text-xs">
                <thead><tr><th>Field</th><th>Latest saved</th><th>Your draft</th></tr></thead>
                <tbody>{comparison.rows.map((row, index) => (
                  <tr key={index} className="border-t border-amber-200 align-top">
                    {[row.label, row.saved, row.mine].map((value, i) =>
                      <td className="whitespace-pre-wrap break-words py-2 pr-2" key={i}>{value || "—"}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="rounded border bg-white px-3 py-2" onClick={() => resolveConflict(false)}>Discard draft and load latest</button>
              {comparison.sameRubric && !conflict.final_score?.is_released && dirty &&
                <button className="rounded bg-blue-800 px-3 py-2 text-white" onClick={() => resolveConflict(true)}>Keep my edits for review</button>}
            </div>
          </section>
        )}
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
            <button
              type="button"
              onClick={() => setWorkstationHistoryModalOpen(true)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                scoreHistory.length > 0
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              }`}
              title="View Score Adjustment History Modal"
            >
              <History size={14} className={scoreHistory.length > 0 ? "text-amber-700" : "text-[#2A4AA8]"} />
              <span>
                {scoreHistory.length > 0
                  ? `Score Adjusted (${scoreHistory.length} event${scoreHistory.length > 1 ? "s" : ""})`
                  : "Score History"}
              </span>
            </button>
            {canRunPipeline && ['submitted', 'grading_failed'].includes(submission?.status) && (
              <button
                onClick={handleStartGrading}
                disabled={startingGrading || dirty || !!conflict || saving}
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
                  Model: {submission?.ai_assessment?.model_used ?? "Qwen3 8B (Local Ollama)"}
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
                {submission?.ai_assessment?.provenance?.feedback_warnings?.length > 0 && (
                  <div role="alert" className="mb-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    <strong>Check the AI explanation against the evidence</strong>
                    {submission.ai_assessment.provenance.feedback_warnings.map((warning: string) =>
                      <p key={warning}>{warning}</p>)}
                    <p>Write your own student feedback. The flagged text stays out of the draft.</p>
                  </div>
                )}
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
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1D2433]">Itemized Rubric Scoring</h3>
                  {submission?.itemized_scoring?.rubric_version && (
                    <span className="rounded-md border border-[#E4E7EE] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#475569] tabular-nums">
                      Rubric v{submission.itemized_scoring.rubric_version}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  Total score is calculated from each criterion record below and cannot be edited independently.
                </p>
              </div>

              {!canEditScoringForm && (
                <div className="rounded-xl border border-[#2A4AA8]/25 bg-[#F8FAFC] p-3 text-xs text-[#1E3576]">
                  <strong>Oversight &amp; Technical View:</strong> You have read-only review access for this submission. Only authorized academic evaluators may validate, adjust, or release official scores.
                </div>
              )}

              {submission?.final_score?.is_released && (
                <div className="rounded-xl border border-[#0A6B0A]/25 bg-[#BFF5D9]/25 p-3 text-xs text-[#0A6B0A]">
                  <strong>Officially Released Record:</strong> Criterion scores are locked against direct overwriting after official release.
                </div>
              )}

              {/* Itemized Criterion Score Inputs */}
              {criterionDrafts.length > 0 ? (
                <div className="space-y-3">
                  {criterionDrafts.map((crit, idx) => (
                    <div
                      key={crit.criterion_id ?? crit.criterion_code ?? idx}
                      className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-[#2A4AA8]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2A4AA8] tabular-nums">
                              {crit.criterion_code || `ID #${crit.criterion_id}`}
                            </span>
                            <span className="text-xs font-bold text-[#1D2433]">{crit.criterion}</span>
                          </div>
                          {crit.description && (
                            <p className="mt-0.5 text-[11px] text-[#64748B] leading-relaxed">
                              {crit.description}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-[#475569] tabular-nums">
                          Max {Number(crit.max_points).toFixed(1)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-[#475569]">
                            Awarded points (0 to {crit.max_points})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={Number(crit.max_points)}
                            step={0.5}
                            disabled={!canModifyScores || editingLocked}
                            value={crit.awarded_points ?? ""}
                            onChange={(e) => {
                              const val = e.target.value === "" ? null : Number(e.target.value);
                              setCriterionDrafts((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, awarded_points: val } : row
                                )
                              );
                            }}
                            className="h-9 w-24 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-right font-mono text-xs font-bold text-[#1D2433] tabular-nums focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 disabled:opacity-60"
                          />
                        </div>
                        <input
                          type="text"
                          disabled={!canEditScoringForm || editingLocked}
                          value={crit.criterion_feedback ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCriterionDrafts((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, criterion_feedback: val } : row
                              )
                            );
                          }}
                          placeholder="Criterion feedback for examinee..."
                          className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 disabled:opacity-60"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-[#1D2433]">
                      Criterion Score (0 to {submission?.final_score?.max_points ?? 100})
                    </label>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={Number(submission?.final_score?.max_points || 100)}
                    step={0.5}
                    disabled={!canModifyScores || editingLocked}
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder={`0 to ${submission?.final_score?.max_points ?? 100}`}
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-lg font-bold text-[#1D2433] tabular-nums transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 disabled:opacity-60"
                  />
                </div>
              )}

              {/* Derived Total Summary */}
              <div className="flex items-center justify-between rounded-xl border border-[#2A4AA8]/25 bg-[#2A4AA8]/5 px-4 py-3">
                <div>
                  <div className="text-xs font-bold text-[#1E3576]">Calculated Total</div>
                  <div className="text-[11px] text-[#64748B]">Derived from criterion records</div>
                </div>
                <div className="text-right font-mono text-lg font-extrabold text-[#1E3576] tabular-nums">
                  {derivedTotalScore.toFixed(1)}{" "}
                  <span className="text-xs font-normal text-[#64748B]">/ {derivedMaxPoints.toFixed(1)} pts</span>
                  {aiScore != null && scoreDiff !== 0 && (
                    <div className={`text-[11px] font-bold ${scoreDiff > 0 ? "text-[#0A6B0A]" : "text-[#D92D20]"}`}>
                      AI: {aiScore} ({scoreDiff > 0 ? `+${scoreDiff.toFixed(1)}` : scoreDiff.toFixed(1)})
                    </div>
                  )}
                </div>
              </div>

              {/* Proctor Feedback */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1D2433]">
                  Overall Proctor Remarks
                </label>
                <textarea
                  rows={3}
                  disabled={!canEditScoringForm || editingLocked}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Add summary feedback for the student..."
                  className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="score-change-remark" className="text-xs font-bold text-[#1D2433]">
                  Mandatory justification for score adjustment
                </label>
                <textarea
                  id="score-change-remark"
                  rows={2}
                  maxLength={2000}
                  disabled={!canEditScoringForm || editingLocked}
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  placeholder="Explain why the criterion score was adjusted..."
                  className="w-full resize-y rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 disabled:opacity-60"
                />
                <p className="text-[11px] text-[#667085]">Required whenever any criterion score is adjusted. Preserved in append-only audit history.</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="supporting-evidence-input" className="text-xs font-bold text-[#1D2433]">
                  Supporting evidence (optional)
                </label>
                <input
                  id="supporting-evidence-input"
                  type="text"
                  disabled={!canEditScoringForm || editingLocked}
                  value={supportingEvidence}
                  onChange={(event) => setSupportingEvidence(event.target.value)}
                  placeholder="e.g., Worksheet cell range D12:D20, SQL query #3, or test case output"
                  className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 disabled:opacity-60"
                />
              </div>

              {saveWarning && <p className="text-sm text-red-800" role="alert">{saveWarning}</p>}
              {dirty && <p className="text-xs text-amber-900" role="status">Unsaved edits are kept in this tab. Save before leaving or releasing results.</p>}
              {conflict && <p className="text-sm text-amber-900">Compare the versions above before continuing.</p>}
              {/* Action Buttons */}
              {canEditScoringForm && !submission?.final_score?.is_released && (
                <div className="space-y-2.5 pt-2">
                  {canValidateScores && !isSubmissionEvaluated(submission) && (
                    <button
                      onClick={() => handleConfirm(false)}
                      disabled={editingLocked}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0A6B0A] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#085508] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      <span>Confirm Baseline Criterion Scores</span>
                    </button>
                  )}

                  {canModifyScores && (
                    <button
                      onClick={() => handleConfirm(true)}
                      disabled={editingLocked}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                      <span>Save Adjusted Criterion Scores</span>
                    </button>
                  )}
                </div>
              )}

              {submission?.final_score && isSubmissionEvaluated(submission) && (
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
                    Calculated total:{" "}
                    <span className="font-mono font-bold text-[#1D2433] tabular-nums">
                      {submission.final_score.faculty_score ?? submission.final_score.final_score}
                    </span>{" "}
                    / {derivedMaxPoints}
                  </div>

                  <div className="pt-2 border-t border-[#E4E7EE] space-y-2">
                    {canReleaseResults && !submission.final_score.is_released && (
                      <button
                        type="button"
                        onClick={handleReleaseStudentResults}
                        disabled={!!releaseScope || dirty || saving || !!conflict}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 py-2 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A]/20 disabled:opacity-50 transition-colors"
                      >
                        <Send size={13} />
                        <span>Preview and release</span>
                      </button>
                    )}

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

            {/* Score Adjustment History Card & Modal Trigger */}
            <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition-all ${
              scoreHistory.length > 0 ? "border-amber-200 bg-amber-50/20" : "border-[#E4E7EE] bg-white"
            }`}>
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    scoreHistory.length > 0 ? "bg-amber-100 text-amber-800" : "bg-[#2A4AA8]/10 text-[#2A4AA8]"
                  }`}>
                    <History size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#1D2433]">Score Adjustment History</h3>
                    <p className="text-[10px] text-[#64748B]">Immutable append-only audit trail</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums">
                  {scoreHistory.length} {scoreHistory.length === 1 ? "event" : "events"}
                </span>
              </div>

              {scoreHistory.length > 0 ? (
                <div className="space-y-2 mt-3">
                  <div className="rounded-lg bg-white p-2.5 border border-[#E4E7EE] text-[11px] space-y-1">
                    <div className="flex items-center justify-between font-medium text-[#1D2433]">
                      <span className="truncate max-w-[170px]">Latest: {scoreHistory[scoreHistory.length - 1]?.criterion_name || "Score Edit"}</span>
                      <span className="font-mono font-bold text-[#0A6B0A] tabular-nums">
                        {scoreHistory[scoreHistory.length - 1]?.new_score} pts
                      </span>
                    </div>
                    <p className="text-[#64748B] italic truncate">
                      "{scoreHistory[scoreHistory.length - 1]?.justification || "Score verified."}"
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWorkstationHistoryModalOpen(true)}
                    className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <History size={14} />
                    <span>View Score Adjustment History Modal</span>
                  </button>
                </div>
              ) : (
                <div className="mt-2 text-center py-2">
                  <p className="text-[11px] text-[#64748B] mb-2.5">
                    No score adjustments recorded for this deliverable yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setWorkstationHistoryModalOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <History size={13} />
                    <span>Open Score History Modal</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Workstation Score Adjustment History Modal */}
      <Dialog
        open={workstationHistoryModalOpen}
        onOpenChange={setWorkstationHistoryModalOpen}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-3xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl">
          <DialogHeader className="p-5 sm:p-6 border-b border-[#E4E7EE] bg-[#F8FAFC]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-700 shrink-0 shadow-2xs">
                  <History size={20} />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="font-bold text-base sm:text-lg text-[#1D2433] truncate">
                    Score Adjustment History
                  </DialogTitle>
                  <DialogDescription className="text-xs text-[#64748B] mt-0.5 truncate">
                    {submission?.student?.name} · {formatDomainName(submission?.skill_area)} · Submission #{submissionId}
                  </DialogDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 tabular-nums">
                  {scoreHistory.length} Recorded Event{scoreHistory.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
          </DialogHeader>

          {/* Modal Body: Historical Edits Ledger */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3.5">
            {historyLoading && scoreHistory.length === 0 && (
              <div className="flex items-center justify-center py-12 text-xs text-[#64748B] gap-2">
                <Loader2 size={16} className="animate-spin text-[#2A4AA8]" />
                <span>Loading score adjustment audit history...</span>
              </div>
            )}

            {historyError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-center justify-between">
                <span>{historyError}</span>
                <button
                  type="button"
                  onClick={() => loadScoreHistory(Number(submissionId), historyPage)}
                  className="font-bold underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {!historyLoading && !historyError && scoreHistory.length === 0 && (
              <div className="py-12 text-center text-xs text-[#64748B] space-y-1">
                <Clock size={28} className="mx-auto text-[#94A3B8] mb-2" />
                <p className="font-bold text-[#1D2433]">No Score Adjustments Recorded</p>
                <p className="text-[#64748B]">All scores for this deliverable currently match the initial evaluated grades.</p>
              </div>
            )}

            {!historyLoading && scoreHistory.map((entry, idx) => {
              const prevVal = entry.previous_score ?? entry.old_score;
              const maxVal = entry.max_points ?? derivedMaxPoints;
              const evaluatorName = entry.evaluator?.name ?? entry.actor?.name ?? "Authorized Proctor";
              const timeStr = entry.timestamp ?? entry.created_at;
              const justificationText = entry.justification ?? entry.remark;

              return (
                <div
                  key={entry.id || idx}
                  className="rounded-xl border border-[#E4E7EE] bg-white p-4 shadow-2xs space-y-3 hover:border-amber-200 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1E3576] bg-[#2A4AA8]/10 px-2 py-0.5 rounded">
                        {entry.criterion_code || "Criterion"}
                      </span>
                      <span className="font-bold text-xs text-[#1D2433]">
                        {entry.criterion_name || "General Score Override"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                      <span className="text-[#64748B] line-through">
                        {prevVal != null ? Number(prevVal).toFixed(1) : "–"}
                      </span>
                      <span className="text-[#64748B]">→</span>
                      <span className="font-bold text-[#0A6B0A] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {Number(entry.new_score).toFixed(1)}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        / {Number(maxVal).toFixed(1)} pts
                      </span>
                    </div>
                  </div>

                  <div className="text-xs space-y-1">
                    <div className="text-[#1D2433] bg-[#F8FAFC] rounded-lg p-3 border border-[#E4E7EE]/80">
                      <span className="font-semibold text-[#475569] block text-[11px] mb-1">
                        Mandatory Proctor Justification:
                      </span>
                      <p className="italic text-[#334155] leading-relaxed">
                        "{justificationText?.trim() || "Proctor verified criterion requirements."}"
                      </p>
                    </div>
                    {entry.supporting_evidence && (
                      <div className="text-[11px] text-[#64748B] pt-1">
                        <span className="font-semibold text-[#475569]">Supporting Evidence: </span>
                        {entry.supporting_evidence}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-[#64748B] border-t border-[#F8FAFC]">
                    <div className="flex items-center gap-1.5">
                      <User size={13} className="text-[#2A4AA8]" />
                      <span className="font-semibold text-[#1D2433]">{evaluatorName}</span>
                      <span className="text-[10px] bg-[#E4E7EE] px-1.5 py-0.2 rounded text-[#475569]">
                        Proctor
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-[#64748B]">
                      {timeStr ? new Date(timeStr).toLocaleString() : "Recent"}
                    </div>
                  </div>
                </div>
              );
            })}

            {scoreHistory.length > 0 && historyPage < historyLastPage && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => loadScoreHistory(Number(submissionId), historyPage + 1)}
                  disabled={historyLoading}
                  className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#2A4AA8] hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {historyLoading ? "Loading more changes..." : "Load Older Adjustment Events"}
                </button>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5 border-t border-[#E4E7EE] bg-[#F8FAFC] flex justify-end">
            <button
              type="button"
              onClick={() => setWorkstationHistoryModalOpen(false)}
              className="min-h-[44px] px-5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </DialogContent>
      </Dialog>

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
