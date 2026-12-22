/**
 * Submit.tsx - Student Revalida Submission Portal
 * Dynamic skills partitioned by Year Level (BSIT 1-4) and Track (Word vs. Excel).
 * Supports multi-file direct upload for Web Development without forcing .zip archives.
 */
import AppShell from "@/components/saras/AppShell";
import SkillIcon from "@/components/saras/SkillIcon";
import { examsApi, sessionApi, submissionsApi } from "@/api/services";
import { setAssessmentSessionToken } from "@/api/client";
import { submissionRows, uploadedFileFor } from "./studentSubmissions";
import type { Exam, Submission } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { getExamCurriculumSkills, SkillDomainMeta } from "@/lib/revalida-curriculum";
import {
  CheckCircle2,
  CloudUpload,
  FileText,
  Table2,
  Code2,
  Database,
  Globe,
  Info,
  Loader2,
  X,
  Download,
  AlertTriangle,
  Lock,
  Sparkles,
  Pencil,
  Check,
  RotateCcw,
  Plus,
  FileCode,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";

type UploadPhase = "idle" | "uploading" | "complete" | "error";

function formatUploadBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function SubmissionUploadButton({
  phase,
  progress,
  loadedBytes,
  totalBytes,
  onClick,
}: {
  phase: UploadPhase;
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  onClick: () => void;
}) {
  const isBusy = phase === "uploading" || phase === "complete";
  const prefersReducedMotion = useReducedMotion();
  const visualProgress = phase === "complete" ? 100 : Math.max(4, progress);
  const label =
    phase === "uploading"
      ? "Uploading"
      : phase === "complete"
      ? "Uploaded"
      : phase === "error"
      ? "Try upload again"
      : "Upload submission";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      aria-busy={phase === "uploading"}
      className={`saras-upload-button group relative min-h-[56px] flex-1 overflow-hidden rounded-xl text-xs font-bold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2 disabled:cursor-wait ${
        phase === "error" ? "bg-[#D92D20]" : "bg-[#172033]"
      }`}
    >
      {(phase === "uploading" || phase === "complete") && (
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ width: `${visualProgress}%` }}
          transition={
            prefersReducedMotion
              ? { duration: 0.12, ease: "easeOut" }
              : { type: "spring", stiffness: 84, damping: 24, mass: 0.48 }
          }
          className={`saras-upload-fill absolute inset-y-0 left-0 bg-[#2A4AA8] ${
            phase === "complete" ? "saras-upload-fill-complete" : ""
          }`}
        />
      )}

      <span className="relative z-10 flex min-h-[56px] items-stretch">
        <span className="flex min-w-0 flex-1 flex-col items-center justify-center px-3">
          <span>{label}</span>
          {phase === "uploading" && (
            <span className="mt-0.5 font-mono text-[10px] font-semibold tabular-nums text-white/80">
              {formatUploadBytes(loadedBytes)} / {formatUploadBytes(totalBytes)}
            </span>
          )}
          {phase === "complete" && (
            <span className="mt-0.5 text-[10px] font-semibold text-white/80">File received</span>
          )}
        </span>

        <span
          aria-hidden="true"
          className={`flex w-14 shrink-0 items-center justify-center border-l transition-colors duration-200 ${
            phase === "complete"
              ? "border-[#2A4AA8]/15 bg-[#BFF5D9] text-[#064E3B]"
              : "border-white/10 bg-black/15 text-white"
          }`}
        >
          {phase === "complete" ? (
            <Check size={19} strokeWidth={3} className="saras-upload-check" />
          ) : phase === "uploading" ? (
            <span className="font-mono text-[11px] font-black tabular-nums">{progress}%</span>
          ) : (
            <CloudUpload size={19} strokeWidth={2.5} />
          )}
        </span>
      </span>

      <span className="sr-only" aria-live="polite">
        {phase === "uploading" ? `Upload ${progress} percent complete` : label}
      </span>
    </button>
  );
}

function getFileExtensionBadge(filename: string): { label: string; badgeCls: string } {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  switch (ext) {
    case "html":
    case "htm":
      return { label: "HTML", badgeCls: "bg-orange-50 text-orange-700 border-orange-200" };
    case "css":
      return { label: "CSS", badgeCls: "bg-sky-50 text-sky-700 border-sky-200" };
    case "js":
      return { label: "JS", badgeCls: "bg-amber-50 text-amber-700 border-amber-200" };
    case "php":
      return { label: "PHP", badgeCls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
    case "sql":
      return { label: "SQL", badgeCls: "bg-purple-50 text-purple-700 border-purple-200" };
    case "c":
      return { label: "C", badgeCls: "bg-blue-50 text-blue-700 border-blue-200" };
    case "java":
      return { label: "JAVA", badgeCls: "bg-red-50 text-red-700 border-red-200" };
    case "py":
      return { label: "PYTHON", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "docx":
    case "doc":
      return { label: "DOCX", badgeCls: "bg-blue-50 text-blue-700 border-blue-200" };
    case "xlsx":
    case "xls":
      return { label: "XLSX", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    default:
      return { label: ext.toUpperCase() || "FILE", badgeCls: "bg-slate-50 text-slate-700 border-slate-200" };
  }
}

export default function SubmissionPortal() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [active, setActive] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [customBaseName, setCustomBaseName] = useState<string>("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [loadingExams, setLoadingExams] = useState(true);
  const [examLoadError, setExamLoadError] = useState("");
  const [downloadingStarter, setDownloadingStarter] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Curriculum-aware tabs derived from the active exam
  const curriculumTabs = useMemo(() => {
    return getExamCurriculumSkills(selectedExam);
  }, [selectedExam]);

  const safeActive = Math.min(active, Math.max(0, curriculumTabs.length - 1));
  const tab = curriculumTabs[safeActive] || curriculumTabs[0] || {
    key: "word",
    name: "Word Processing",
    shortName: "Word",
    badge: "DOCX",
    desc: "Technical documentation & formatting",
    accept: ".docx",
    max: "20 MB",
    title: "Technical Documentation",
    instruction: "Submit your document.",
    color: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", accent: "#2A4AA8" },
  };

  const existing = user && selectedExam
    ? uploadedFileFor(submissions, user.id, selectedExam.id, tab.key)
    : undefined;
  const isWebDev = tab.key === "web_development";
  // Provisional 20 MiB (20,971,520 bytes) per-file limit for official competencies
  const maxBytes = isWebDev ? 50_000_000 : 20_971_520;

  // Sync tab with URL search parameter if provided (e.g. ?skill=programming)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const skillParam = params.get("skill");
    if (skillParam && curriculumTabs.length > 0) {
      const idx = curriculumTabs.findIndex((t) => t.key === skillParam);
      if (idx !== -1) {
        setActive(idx);
      }
    }
  }, [curriculumTabs]);

  // Single-file rename helpers
  const singleFile = files[0] || null;
  const originalExt = singleFile
    ? singleFile.name.lastIndexOf(".") > 0
      ? singleFile.name.substring(singleFile.name.lastIndexOf(".") + 1)
      : ""
    : "";
  const originalBaseName = singleFile
    ? singleFile.name.lastIndexOf(".") > 0
      ? singleFile.name.substring(0, singleFile.name.lastIndexOf("."))
      : singleFile.name
    : "";
  const effectiveFileName = singleFile
    ? customBaseName.trim()
      ? originalExt
        ? `${customBaseName.trim()}.${originalExt}`
        : customBaseName.trim()
      : singleFile.name
    : "";
  const isRenamed = singleFile
    ? customBaseName.trim() !== "" && customBaseName.trim() !== originalBaseName
    : false;

  const clearFiles = useCallback(() => {
    setFiles([]);
    setCustomBaseName("");
    setIsRenaming(false);
    setRenameInput("");
    setRenameError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const removeWebDevFile = useCallback((idxToRemove: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idxToRemove));
  }, []);

  const handleStartRename = useCallback(() => {
    setRenameInput(customBaseName || originalBaseName);
    setRenameError(null);
    setIsRenaming(true);
  }, [customBaseName, originalBaseName]);

  const handleSaveRename = useCallback(() => {
    let cleaned = renameInput.trim();
    if (!cleaned) {
      setRenameError("File name cannot be empty.");
      return;
    }
    if (originalExt && cleaned.toLowerCase().endsWith("." + originalExt.toLowerCase())) {
      cleaned = cleaned.slice(0, -(originalExt.length + 1)).trim();
    }
    if (!cleaned) {
      setRenameError("File name cannot be empty.");
      return;
    }
    if (/[\\/:*?"<>|]/.test(cleaned)) {
      setRenameError('File name cannot contain: \\ / : * ? " < > |');
      return;
    }
    setCustomBaseName(cleaned);
    setIsRenaming(false);
    setRenameError(null);
    const newFullName = originalExt ? `${cleaned}.${originalExt}` : cleaned;
    toast.success(`File renamed to ${newFullName}`);
  }, [renameInput, originalExt]);

  const handleCancelRename = useCallback(() => {
    setIsRenaming(false);
    setRenameInput("");
    setRenameError(null);
  }, []);

  const handleResetToOriginal = useCallback(() => {
    setCustomBaseName(originalBaseName);
    setIsRenaming(false);
    setRenameInput("");
    setRenameError(null);
    toast.info(`Restored original file name: ${singleFile?.name}`);
  }, [originalBaseName, singleFile?.name]);

  const handleRenameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveRename();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancelRename();
    }
  };

  const loadExams = useCallback(async () => {
    setLoadingExams(true);
    setExamLoadError("");
    try {
      const [{ data }, records] = await Promise.all([examsApi.list(), submissionsApi.list()]);
      setSubmissions(submissionRows(records.data));
      const activeList = (Array.isArray(data) ? data : []).filter((e: Exam) => e.status === "active");
      setExams(activeList);
      const examId = new URLSearchParams(window.location.search).get("exam_id");
      const exam = examId ? activeList.find(e => e.id === Number(examId)) : activeList[0];
      setSelectedExam(exam ?? null);
      if (examId && !exam) setExamLoadError("This exam is no longer open. Check your dashboard.");
    } catch {
      setExams([]);
      setSelectedExam(null);
      setExamLoadError("Could not load exams or submission records. Check your connection and try again.");
    } finally {
      setLoadingExams(false);
    }
  }, []);

  useEffect(() => { void loadExams(); }, [loadExams]);

  // File upload handlers
  const handleIncomingFiles = useCallback(
    (incoming: File[]) => {
      if (!incoming || incoming.length === 0) return;

      if (isWebDev) {
        const allowed = new Set(["html", "htm", "css", "js", "php", "sql"]);
        if (incoming.some((f) => !allowed.has(f.name.split(".").pop()?.toLowerCase() ?? ""))) {
          toast.error("Upload HTML, CSS, JavaScript, PHP, or SQL files only.");
          return;
        }
        if (incoming.some((f) => f.size === 0 || f.size > 2_000_000)) {
          toast.error("Each project file must be between 1 byte and 2 MB.");
          return;
        }
        const currentTotal = files.reduce((acc, f) => acc + f.size, 0);
        const incomingTotal = incoming.reduce((acc, f) => acc + f.size, 0);
        if (currentTotal + incomingTotal > maxBytes) {
          toast.error(`Total project files size exceeds limit of ${tab.max}`);
          return;
        }
        setFiles((prev) => {
          const existing = new Set(prev.map((f) => f.name.toLowerCase()));
          const added = incoming.filter((f) => {
            const name = f.name.toLowerCase();
            if (existing.has(name)) return false;
            existing.add(name);
            return true;
          });
          if (prev.length + added.length > 30) {
            toast.error("Upload at most 30 project files.");
            return prev;
          }
          if (added.length < incoming.length) {
            toast.info("Duplicate file names were ignored.");
          }
          return [...prev, ...added];
        });
      } else {
        const f = incoming[0];
        const extension = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
        if (incoming.length !== 1 || f.size === 0 || !tab.accept.split(",").includes(extension)) {
          toast.error(`Choose one non-empty file in an accepted format (${tab.accept}).`);
          return;
        }
        if (f.size > maxBytes) {
          toast.error(`File too large. Maximum allowed size is ${tab.max}`);
          return;
        }
        setFiles([f]);
        const lastDot = f.name.lastIndexOf(".");
        const base = lastDot > 0 ? f.name.substring(0, lastDot) : f.name;
        setCustomBaseName(base);
        setIsRenaming(false);
        setRenameInput("");
        setRenameError(null);
      }
    },
    [isWebDev, files, maxBytes, tab.max, tab.accept]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    handleIncomingFiles(list);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const list = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    handleIncomingFiles(list);
  };

  // Download starter file template
  const handleDownloadStarter = async () => {
    if (!selectedExam) return;
    setDownloadingStarter(true);
    try {
      const res = await examsApi.downloadStarterFile(selectedExam.id, tab.key);
      const extMap: Record<string, string> = {
        word: "txt",
        spreadsheet: "csv",
        programming: Number(selectedExam.year_level) === 2 ? "java" : Number(selectedExam.year_level) === 1 ? "c" : "py",
        database: "sql",
        web_development: "html",
      };
      const filename = `SMCC_Revalida_${selectedExam.code}_${tab.key}_Starter.${extMap[tab.key] || "txt"}`;
      await downloadBlob(res.data, filename);
      toast.success(`Starter template for ${tab.name} downloaded!`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to download starter file template.");
    } finally {
      setDownloadingStarter(false);
    }
  };

  // Submit deliverables
  const handleSubmit = async () => {
    if (submitting || existing || files.length === 0 || !selectedExam || !user) return;

    let uploadStarted = false;

    setSubmitting(true);
    setUploadPhase("uploading");
    setUploadProgress(0);
    setUploadedBytes(0);
    try {
      const { data } = await sessionApi.start(selectedExam.id);
      setAssessmentSessionToken(data.session.session_token);
      const formData = new FormData();
      formData.append("exam_id", String(selectedExam.id));
      formData.append("skill_area", tab.key);

      if (isWebDev || files.length > 1) {
        files.forEach((f) => {
          formData.append("files[]", f);
        });
        formData.append("file", files[0]);
        formData.append("file_name", files.map((f) => f.name).join(", "));
      } else {
        const finalName = effectiveFileName || singleFile.name;
        const fileToUpload = new File([singleFile], finalName, {
          type: singleFile.type,
          lastModified: singleFile.lastModified,
        });
        formData.append("file", fileToUpload, finalName);
        formData.append("file_name", finalName);
      }

      const expectedBytes = files.reduce((total, file) => total + file.size, 0);
      uploadStarted = true;
      const { data: submission } = await submissionsApi.create(formData, (loaded, total) => {
        const uploadTotal = total || expectedBytes;
        const nextProgress = uploadTotal > 0 ? Math.round((loaded / uploadTotal) * 100) : 0;
        setUploadedBytes(Math.min(loaded, uploadTotal));
        setUploadProgress(Math.min(96, Math.max(4, nextProgress)));
      });
      setUploadedBytes(expectedBytes);
      setUploadProgress(100);
      setUploadPhase("complete");
      toast.success("File received. You can now track your submission.");
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      navigate(`/student/tracking?id=${submission.id}`);
    } catch (err: any) {
      const status = err?.response?.status;
      setUploadPhase("error");
      if (uploadStarted && (!status || status >= 500 || status === 409 || status === 422)) {
        try {
          const records = submissionRows((await submissionsApi.list()).data);
          const saved = uploadedFileFor(records, user.id, selectedExam.id, tab.key);
          if (saved) {
            setSubmissions(records);
            setModal(false);
            toast.info("A file is already on record. Check its name in tracking.");
            navigate(`/student/tracking?id=${saved.id}`);
            return;
          }
        } catch {
          toast.error("Could not confirm receipt. Check submission tracking before trying again.");
          return;
        }
      }
      toast.error(err?.response?.data?.message ||
        "The connection was interrupted. Your file is still selected. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const isLocked = loadingExams || !selectedExam || selectedExam.status !== "active" || curriculumTabs.length === 0;
  const totalFileSizeMB = files.reduce((acc, f) => acc + f.size, 0) / 1024 / 1024;

  return (
    <AppShell role="student" title="Revalida Submission Portal">
      {/* Top Banner / Exam Selector */}
      <div className="mb-6 w-full max-w-full min-w-0 rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-4 sm:p-5 shadow-sm text-white">
        <div className="flex flex-col gap-3.5 sm:gap-4 md:flex-row md:items-center md:justify-between min-w-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">Active Exam Session</h2>
              <span className="inline-flex items-center rounded-full bg-[#10B981]/25 border border-[#10B981]/40 px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-[#34D399] uppercase tracking-wide">
                {loadingExams ? "Loading" : selectedExam?.status ?? "No exam"}
              </span>
              {selectedExam?.year_level && (
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white border border-white/25">
                  BSIT {selectedExam.year_level}
                  {selectedExam.track ? ` · ${String(selectedExam.track).toUpperCase().replace(/_/g, " ")}` : ""}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-white/75 truncate">
              SMCC · College of Computing and Information Sciences
            </p>
          </div>

          <div className="w-full md:w-auto min-w-0">
            {loadingExams ? (
              <div className="flex items-center gap-2 text-xs text-white/80">
                <Loader2 size={13} className="animate-spin text-[#F5D000]" /> Loading exams...
              </div>
            ) : exams.length === 0 ? (
              <div role={examLoadError ? "alert" : "status"} className="rounded-lg bg-amber-500/20 border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-200">
                {examLoadError || "No active exam scheduled."}
                {examLoadError && <button type="button" onClick={() => void loadExams()} className="ml-2 min-h-11 underline underline-offset-4">Try again</button>}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full md:w-auto">
                <label htmlFor="active-exam-select" className="text-xs font-semibold text-white/80 shrink-0">
                  Exam:
                </label>
                <select
                  id="active-exam-select"
                  value={selectedExam?.id ?? ""}
                  onChange={(e) => {
                    const ex = exams.find((x) => x.id === Number(e.target.value)) ?? null;
                    setSelectedExam(ex);
                    setExamLoadError("");
                    setAgreed(false);
                    setActive(0);
                    clearFiles();
                  }}
                  className="min-h-[44px] w-full md:w-auto max-w-full min-w-0 truncate rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-bold text-white focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] focus:outline-none cursor-pointer backdrop-blur-xs"
                >
                  {!selectedExam && <option value="" disabled>Select an active exam</option>}
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id} className="bg-[#1E3576] text-white text-xs py-1">
                      {ex.code} - {ex.name} (Year {ex.year_level ?? 1})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Curriculum-Aware Skill Tabs */}
      <div className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap min-w-0">
        {curriculumTabs.map((t, i) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setActive(i);
              clearFiles();
              setAgreed(false);
            }}
            className={`flex min-h-[44px] items-center justify-center sm:justify-start gap-2 rounded-xl border px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer select-none text-left min-w-0 ${
              i === safeActive
                ? "border-[#2A4AA8] bg-[#2A4AA8] text-white shadow-xs"
                : "border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40 hover:text-[#1D2433] hover:bg-[#F8FAFC]"
            }`}
          >
            <SkillIcon skill={t.key} className="h-5 w-5 shrink-0 object-contain" />
            <span className="truncate">{t.name}</span>
          </button>
        ))}
      </div>

      {/* Main Content: Left Upload Box & Right Task Details */}
      <div className="grid gap-6 lg:grid-cols-3 w-full max-w-full min-w-0">
        {/* Left Column: Upload Dropzone & Controls */}
        {existing ? (
          <div className="min-w-0 self-start rounded-xl border border-[#E4E7EE] bg-white p-5 lg:col-span-2">
            <h3 className="font-bold text-[#1D2433]">{tab.name} file received</h3>
            <p className="mt-2 break-all text-sm text-[#475569]">{existing.files?.[0]?.original_name}</p>
            <p className="mt-2 text-sm text-[#475569]">
              Contact your proctor if you submitted the wrong file.
            </p>
            <Link
              href={`/student/tracking?id=${existing.id}`}
              className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-[#2A4AA8] underline"
            >
              Track submission
            </Link>
          </div>
        ) : (
        <div className="lg:col-span-2 space-y-4 min-w-0 w-full max-w-full">
          {isLocked && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#D92D20]/30 bg-[#D92D20]/10 p-4 text-xs font-bold text-[#D92D20]">
              <Lock size={18} className="shrink-0" />
              <div>
                <p className="font-bold">Submissions are unavailable.</p>
                <p className="font-normal text-xs mt-0.5">
                  {loadingExams ? "Loading active exams." : examLoadError || (!selectedExam ? "No active exam is scheduled." : "This exam session is currently closed.")}
                </p>
              </div>
            </div>
          )}

          {/* Upload Dropzone */}
          <div
            role="button"
            tabIndex={isLocked ? -1 : 0}
            aria-label={`Upload ${tab.name} files`}
            onDrop={isLocked ? e => e.preventDefault() : handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => !isLocked && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (isLocked) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`flex min-h-48 sm:min-h-60 w-full max-w-full min-w-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 sm:p-10 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2 ${
              isLocked
                ? "cursor-not-allowed border-slate-200 bg-slate-100 opacity-60"
                : files.length > 0
                ? "cursor-pointer border-[#0A6B0A]/40 bg-[#0A6B0A]/5"
                : "cursor-pointer border-[#2A4AA8]/30 bg-white hover:border-[#2A4AA8] hover:bg-[#2A4AA8]/5"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={tab.accept}
              multiple={isWebDev}
              disabled={isLocked}
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
              {isLocked ? <Lock size={26} /> : <CloudUpload size={26} />}
            </div>
            <p className="mt-3.5 sm:mt-4 text-xs sm:text-base font-bold text-[#1D2433] break-all max-w-full px-2">
              {isLocked
                ? "Submissions Locked"
                : isWebDev
                ? files.length > 0
                  ? `${files.length} project file(s) attached. Click or drop to add more.`
                  : "Drop your project files (.html, .css, .js, .php, .sql) here or browse"
                : singleFile
                ? `Selected: ${effectiveFileName}${isRenamed ? " (Renamed)" : ""}`
                : `Drop your ${tab.badge} file here or browse`}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-[#667085] max-w-full px-2 break-words tabular-nums">
              {isWebDev
                ? `Accepted: HTML, CSS, JS, PHP, SQL · Max size: ${tab.max}`
                : `Accepted: ${tab.accept} · Max size: ${tab.max}`}
            </p>
          </div>

          {/* Web Development Multi-File Preview Card */}
          {isWebDev && files.length > 0 && (
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm space-y-3.5 min-w-0 w-full max-w-full">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EE] pb-3">
                <div className="flex items-center gap-2 tabular-nums">
                  <Globe size={16} className="text-[#0284C7]" />
                  <span className="text-xs sm:text-sm font-bold text-[#1D2433]">
                    Project Files ({files.length})
                  </span>
                  <span className="rounded-full bg-[#0284C7]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0284C7]">
                    {totalFileSizeMB.toFixed(2)} MB
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLocked}
                    className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#2A4AA8] bg-[#2A4AA8]/5 px-3 py-1.5 text-xs font-bold text-[#2A4AA8] hover:bg-[#2A4AA8]/10 transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add File</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearFiles}
                    disabled={isLocked}
                    className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#667085] hover:text-[#D92D20] hover:bg-[#D92D20]/10 transition-colors cursor-pointer"
                  >
                    <X size={13} />
                    <span>Clear All</span>
                  </button>
                </div>
              </div>

              {/* Individual File Items */}
              <div className="grid gap-2 sm:grid-cols-2">
                {files.map((f, idx) => {
                  const badge = getFileExtensionBadge(f.name);
                  return (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-2.5 transition-all hover:border-[#CBD5E1]"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={`inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black border ${badge.badgeCls} shrink-0`}
                        >
                          {badge.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-xs font-bold text-[#1D2433]" title={f.name}>
                            {f.name}
                          </p>
                          <span className="text-[11px] text-[#667085] tabular-nums">
                            {(f.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeWebDevFile(idx)}
                        disabled={isLocked}
                        className="flex h-9 w-9 items-center justify-center text-[#667085] hover:text-[#D92D20] hover:bg-[#D92D20]/10 rounded-lg transition-colors cursor-pointer shrink-0"
                        title={`Remove ${f.name}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Single-File Preview Card (for Word, Excel, Programming, SQL) */}
          {!isWebDev && singleFile && (
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm space-y-3 transition-all min-w-0 w-full max-w-full overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E4E7EE] p-1 shadow-2xs">
                    <SkillIcon skill={tab.key} className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {!isRenaming ? (
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-mono text-xs sm:text-sm font-bold text-[#1D2433] break-all">
                            {effectiveFileName}
                          </span>
                          {isRenamed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 text-[11px] font-bold text-[#2A4AA8] shrink-0">
                              Renamed
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#667085] tabular-nums">
                          <span>{(singleFile.size / 1024 / 1024).toFixed(2)} MB</span>
                          <span>&middot;</span>
                          <span className="text-[#0A6B0A] font-semibold">Ready to upload</span>
                          {isRenamed && (
                            <>
                              <span>&middot;</span>
                              <span className="text-[#667085] italic truncate max-w-[140px] sm:max-w-none">Original: {singleFile.name}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 min-w-0 w-full">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2433]">
                          <Pencil size={13} className="text-[#2A4AA8]" />
                          <span>Rename File</span>
                        </div>
                        <div className="flex items-center min-w-0 w-full">
                          <input
                            type="text"
                            value={renameInput}
                            onChange={(e) => {
                              setRenameInput(e.target.value);
                              if (renameError) setRenameError(null);
                            }}
                            onKeyDown={handleRenameKeyDown}
                            placeholder="Enter file name..."
                            autoFocus
                            className="min-h-[44px] flex-1 min-w-0 rounded-l-xl border border-[#2A4AA8] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs sm:text-sm font-bold text-[#1D2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/30 transition-all"
                          />
                          {originalExt && (
                            <span className="min-h-[44px] inline-flex shrink-0 items-center rounded-r-xl border border-l-0 border-[#2A4AA8] bg-[#EEF2F6] px-3 py-1.5 font-mono text-xs font-bold text-[#475569]">
                              .{originalExt}
                            </span>
                          )}
                        </div>
                        {renameError && (
                          <p className="text-xs text-[#D92D20] font-medium">{renameError}</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-[#667085]">
                            Press <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono font-bold text-slate-700">Enter</kbd> to save
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleCancelRename}
                              className="min-h-[44px] rounded-lg border border-[#E4E7EE] px-3 py-1.5 text-xs font-semibold text-[#667085] hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveRename}
                              className="min-h-[44px] inline-flex items-center gap-1 rounded-lg bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
                            >
                              <Check size={13} /> Save
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {!isRenaming && (
                  <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F0F2F6] shrink-0">
                    <button
                      type="button"
                      onClick={handleStartRename}
                      disabled={isLocked}
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-bold text-[#2A4AA8] hover:border-[#2A4AA8]/40 hover:bg-[#2A4AA8]/5 disabled:opacity-50 transition-all cursor-pointer"
                      title="Rename this file before submitting"
                    >
                      <Pencil size={12} />
                      <span>Rename</span>
                    </button>
                    {isRenamed && (
                      <button
                        type="button"
                        onClick={handleResetToOriginal}
                        disabled={isLocked}
                        className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#667085] hover:border-slate-300 hover:text-[#1D2433] disabled:opacity-50 transition-all cursor-pointer"
                        title="Reset to original filename"
                      >
                        <RotateCcw size={12} />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={clearFiles}
                      className="flex h-11 w-11 items-center justify-center text-[#667085] hover:text-[#D92D20] rounded-lg hover:bg-[#D92D20]/10 transition-colors cursor-pointer shrink-0"
                      title="Remove file"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Academic Integrity Declaration */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm space-y-2 min-w-0 w-full max-w-full">
            <h3 className="text-xs font-bold text-[#1D2433]">Academic Integrity Declaration</h3>
            <p className="text-xs leading-relaxed text-[#667085]">
              I certify that this submission is my own original work completed during this exam session.
            </p>
            <label className="mt-2 flex cursor-pointer items-start sm:items-center gap-2.5 text-xs font-semibold text-[#1D2433] select-none">
              <input
                type="checkbox"
                checked={agreed}
                disabled={isLocked}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 rounded border-[#E4E7EE] accent-[#2A4AA8]"
              />
              <span className="leading-snug">I confirm this is my own work and agree to the exam rules</span>
            </label>
          </div>

          {/* Submit Action Button */}
          <button
            disabled={files.length === 0 || !agreed || !selectedExam || submitting || isLocked}
            onClick={() => {
              setUploadPhase("idle");
              setUploadProgress(0);
              setUploadedBytes(0);
              setModal(true);
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#2A4AA8] py-3 px-4 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Uploading...
              </>
            ) : isLocked ? (
              <>
                <Lock size={16} /> Submissions Locked
              </>
            ) : (
              <>
                <Sparkles size={16} /> Submit {tab.name}
              </>
            )}
          </button>
        </div>
        )}

        {/* Right Column: Task Instructions & Starter Template Download */}
        <div className="space-y-4 min-w-0 w-full max-w-full">
          {/* Task Requirements Card */}
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-xs space-y-3 min-w-0">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1 shrink-0 shadow-2xs">
                <SkillIcon skill={tab.key} className="h-6 w-6 object-contain" />
              </div>
              <h3 className="text-sm font-bold text-[#1D2433]">{tab.title}</h3>
            </div>

            <p className="text-xs leading-relaxed text-[#475569] bg-[#F8FAFC] p-3 sm:p-3.5 rounded-xl border border-[#E2E8F0] break-words">
              {tab.instruction}
            </p>

            {/* 1-Click Starter File Download */}
            <div className="pt-1">
              <button
                onClick={handleDownloadStarter}
                disabled={downloadingStarter || !selectedExam}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] py-2.5 px-4 text-xs font-bold text-white shadow-sm hover:bg-[#172554] disabled:opacity-50 transition-all cursor-pointer"
              >
                {downloadingStarter ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                <span>Download Starter Template</span>
              </button>
            </div>
          </div>

          {/* Submission Info Summary */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm space-y-3 text-xs min-w-0 tabular-nums">
            <h3 className="text-xs font-bold text-[#1D2433]">Session Details</h3>
            <div className="space-y-2 border-t border-[#F0F2F6] pt-2">
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Student</span>
                <span className="font-bold text-[#1D2433] truncate max-w-[170px] text-right">{user?.name ?? "Student"}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Year Level</span>
                <span className="font-bold text-[#1D2433]">
                  {selectedExam?.year_level ? `BSIT ${selectedExam.year_level}` : "All Years"}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Skill Area</span>
                <span className="font-bold text-[#1D2433] truncate max-w-[170px] text-right">{tab.name}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Formats</span>
                <span className="font-mono text-xs font-bold text-[#2A4AA8] truncate max-w-[170px] text-right">{tab.accept}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Max Size</span>
                <span className="font-bold text-[#1D2433]">{tab.max}</span>
              </div>
            </div>
          </div>

          {/* Advisory Notice */}
          <div className="rounded-2xl border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-4 text-xs text-[#2A4AA8] flex items-start gap-2.5 min-w-0">
            <Info size={16} className="mt-0.5 shrink-0" />
            <span className="leading-relaxed">
              Submitted files are checked automatically and reviewed by your proctor before scores are released.
            </span>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto min-w-0 my-auto">
            <div>
              <h3 className="text-base font-bold text-[#1D2433]">Confirm Submission</h3>
              <p className="text-xs text-[#667085] mt-1">
                Review your file details before uploading.
              </p>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 sm:p-4 text-xs border border-slate-200 min-w-0 tabular-nums">
              {isWebDev ? (
                <>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[#667085] shrink-0">Files:</span>
                    <span className="font-bold text-[#1D2433]">
                      {files.length} project file{files.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[#667085] shrink-0">Total Size:</span>
                    <span className="font-bold text-[#1D2433]">{totalFileSizeMB.toFixed(2)} MB</span>
                  </div>
                  <div className="rounded-lg bg-white p-2 border border-slate-200 max-h-28 overflow-y-auto space-y-1">
                    {files.map((f, i) => (
                      <div key={i} className="flex justify-between text-[11px] font-mono">
                        <span className="truncate max-w-[200px]">{f.name}</span>
                        <span className="text-slate-500">{(f.size / 1024).toFixed(0)} KB</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between items-center gap-2 min-w-0">
                    <span className="text-[#667085] shrink-0">File Name:</span>
                    <div className="flex items-center gap-1.5 min-w-0 justify-end">
                      <span className="font-mono font-bold text-[#1D2433] truncate max-w-[180px] sm:max-w-[210px]" title={effectiveFileName}>
                        {effectiveFileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setModal(false);
                          handleStartRename();
                        }}
                        className="p-1 text-[#2A4AA8] hover:text-[#1E3576] hover:bg-[#2A4AA8]/10 rounded-md transition-colors cursor-pointer shrink-0"
                        title="Edit file name"
                      >
                        <Pencil size={12} />
                      </button>
                    </div>
                  </div>
                  {isRenamed && (
                    <div className="flex justify-between items-center gap-2 text-[11px] min-w-0">
                      <span className="text-[#667085] shrink-0">Original Name:</span>
                      <span className="font-mono text-[#667085] truncate max-w-[180px] sm:max-w-[210px]" title={singleFile?.name}>
                        {singleFile?.name}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[#667085] shrink-0">File Size:</span>
                    <span className="font-bold text-[#1D2433]">
                      {singleFile ? (singleFile.size / 1024 / 1024).toFixed(2) + " MB" : ""}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Skill Area:</span>
                <span className="font-bold text-[#1D2433]">{tab.name}</span>
              </div>
              <div className="flex justify-between items-center gap-2 min-w-0">
                <span className="text-[#667085] shrink-0">Exam:</span>
                <span className="font-bold text-[#1D2433] truncate max-w-[180px] sm:max-w-[200px]">{selectedExam?.name}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">Integrity Check:</span>
                <span className="font-bold text-[#0A6B0A]">Confirmed</span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModal(false);
                  setUploadPhase("idle");
                }}
                disabled={submitting}
                className="min-h-[56px] w-24 shrink-0 rounded-xl border border-[#E4E7EE] py-2.5 px-3 text-xs font-bold text-[#667085] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2"
              >
                Cancel
              </button>
              <SubmissionUploadButton
                phase={uploadPhase}
                progress={uploadProgress}
                loadedBytes={uploadedBytes}
                totalBytes={Math.max(1, files.reduce((total, file) => total + file.size, 0))}
                onClick={handleSubmit}
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
