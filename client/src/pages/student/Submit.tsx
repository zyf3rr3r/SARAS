/**
 * Submit.tsx — Student Revalida Submission Portal
 * Features:
 * - Live real-time exam session countdown timer
 * - Server-side deadline & active status lockout enforcement
 * - Skill-specific task instructions & 1-click starter template/dataset download
 * - Multi-skill upload dropzone with size & format validation
 */
import AppShell from "@/components/saras/AppShell";
import { examsApi, submissionsApi, gradingApi } from "@/api/services";
import type { Exam, ExamSkill } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import {
  CheckCircle2,
  CloudUpload,
  FileText,
  Table2,
  Code2,
  Database,
  Info,
  Loader2,
  X,
  Clock,
  Download,
  AlertTriangle,
  Lock,
  Sparkles,
  Pencil,
  Check,
  RotateCcw,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";

const SKILL_TABS = [
  {
    key: "word",
    label: "Word Processing",
    badge: "DOCX",
    icon: FileText,
    accept: ".docx,.doc",
    max: "20 MB",
    maxBytes: 20971520,
    title: "Technical Documentation & Reporting",
    description:
      "Format a formal technical report following SMCC CCIS guidelines. Include Introduction, Methodology, Results, and Conclusion sections with standard heading styles.",
  },
  {
    key: "spreadsheet",
    label: "Spreadsheet Modeling",
    badge: "XLSX",
    icon: Table2,
    accept: ".xlsx,.xls,.csv",
    max: "20 MB",
    maxBytes: 20971520,
    title: "Financial & Data Analysis Workbook",
    description:
      "Construct a multi-sheet data model utilizing advanced formulas (VLOOKUP/XLOOKUP, IF, SUMIF), proper data types, and embedded analytical charts.",
  },
  {
    key: "programming",
    label: "Programming & Logic",
    badge: "Code / ZIP",
    icon: Code2,
    accept: ".py,.java,.cpp,.c,.zip",
    max: "50 MB",
    maxBytes: 52428800,
    title: "Algorithmic Implementation & Test Suite",
    description:
      "Implement the specified algorithms and data structures. Your code must read from standard input and pass all deterministic and hidden test cases in the Judge0 sandbox.",
  },
  {
    key: "database",
    label: "Database Design & SQL",
    badge: "SQL",
    icon: Database,
    accept: ".sql,.db",
    max: "30 MB",
    maxBytes: 31457280,
    title: "Relational Schema & Analytical Queries",
    description:
      "Write normalized (3NF) CREATE TABLE DDL scripts with primary & foreign keys, INSERT seed data, and analytical SELECT queries using JOINs and groupings.",
  },
];

export default function SubmissionPortal() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [active, setActive] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [customBaseName, setCustomBaseName] = useState<string>("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [loadingExams, setLoadingExams] = useState(true);
  const [downloadingStarter, setDownloadingStarter] = useState(false);
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number; isExpired: boolean } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const tab = SKILL_TABS[active];

  // Filename helpers
  const originalExt = file
    ? file.name.lastIndexOf(".") > 0
      ? file.name.substring(file.name.lastIndexOf(".") + 1)
      : ""
    : "";
  const originalBaseName = file
    ? file.name.lastIndexOf(".") > 0
      ? file.name.substring(0, file.name.lastIndexOf("."))
      : file.name
    : "";
  const effectiveFileName = file
    ? customBaseName.trim()
      ? originalExt
        ? `${customBaseName.trim()}.${originalExt}`
        : customBaseName.trim()
      : file.name
    : "";
  const isRenamed = file
    ? customBaseName.trim() !== "" && customBaseName.trim() !== originalBaseName
    : false;

  const selectFile = useCallback((f: File) => {
    setFile(f);
    const lastDot = f.name.lastIndexOf(".");
    const base = lastDot > 0 ? f.name.substring(0, lastDot) : f.name;
    setCustomBaseName(base);
    setIsRenaming(false);
    setRenameInput("");
    setRenameError(null);
  }, []);

  const clearFile = useCallback(() => {
    setFile(null);
    setCustomBaseName("");
    setIsRenaming(false);
    setRenameInput("");
    setRenameError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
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
    // If examinee typed the extension at the end, strip it to avoid duplicate extensions like .docx.docx
    if (originalExt && cleaned.toLowerCase().endsWith("." + originalExt.toLowerCase())) {
      cleaned = cleaned.slice(0, -(originalExt.length + 1)).trim();
    }
    if (!cleaned) {
      setRenameError("File name cannot be empty.");
      return;
    }
    // Disallow forbidden filesystem characters: \ / : * ? " < > |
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
    toast.info(`Restored original file name: ${file?.name}`);
  }, [originalBaseName, file?.name]);

  const handleRenameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveRename();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancelRename();
    }
  };

  // 1. Load active exams
  useEffect(() => {
    (async () => {
      try {
        setLoadingExams(true);
        const { data } = await examsApi.list();
        const activeList = (Array.isArray(data) ? data : []).filter((e: Exam) => e.status === "active");
        setExams(activeList);
        if (activeList.length > 0) {
          setSelectedExam(activeList[0]);
        }
      } catch {
        toast.error("Could not load active examinations.");
      } finally {
        setLoadingExams(false);
      }
    })();
  }, []);

  // 2. Real-time countdown timer hook
  useEffect(() => {
    if (!selectedExam) {
      setTimeLeft(null);
      return;
    }

    const calculateTime = () => {
      let deadlineMs: number;
      if (selectedExam.deadline) {
        deadlineMs = new Date(selectedExam.deadline).getTime();
      } else if (selectedExam.date) {
        // Default to 3 hours from exam date
        deadlineMs = new Date(selectedExam.date).getTime() + 3 * 60 * 60 * 1000;
      } else {
        // Fallback default: 2 hours from now
        deadlineMs = Date.now() + 2 * 60 * 60 * 1000;
      }

      const diff = deadlineMs - Date.now();
      if (diff <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isExpired: true });
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft({ hours, minutes, seconds, isExpired: false });
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [selectedExam]);

  // 3. File upload handlers
  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > tab.maxBytes) {
        toast.error(`File too large. Maximum allowed size is ${tab.max}`);
        return;
      }
      selectFile(f);
    },
    [tab, selectFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (timeLeft?.isExpired) {
        toast.error("Submissions are locked. The exam time has expired.");
        return;
      }
      const f = e.dataTransfer.files?.[0];
      if (!f) return;
      if (f.size > tab.maxBytes) {
        toast.error(`File too large. Maximum allowed size is ${tab.max}`);
        return;
      }
      selectFile(f);
    },
    [tab, timeLeft, selectFile]
  );

  // 4. Download starter file template
  const handleDownloadStarter = async () => {
    if (!selectedExam) return;
    setDownloadingStarter(true);
    try {
      const res = await examsApi.downloadStarterFile(selectedExam.id, tab.key);
      const extMap: Record<string, string> = {
        word: "txt",
        spreadsheet: "csv",
        programming: "py",
        database: "sql",
      };
      const filename = `SMCC_Revalida_${selectedExam.code}_${tab.key}_Starter.${extMap[tab.key] || "txt"}`;
      await downloadBlob(res.data, filename);
      toast.success(`Starter file for ${tab.label} downloaded!`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to download starter file template.");
    } finally {
      setDownloadingStarter(false);
    }
  };

  // 5. Submit file
  const handleSubmit = async () => {
    if (!file || !selectedExam) return;
    if (timeLeft?.isExpired) {
      toast.error("Submission rejected: Examination deadline has passed.");
      setModal(false);
      return;
    }

    setSubmitting(true);
    try {
      const finalName = effectiveFileName || file.name;
      const fileToUpload = new File([file], finalName, {
        type: file.type,
        lastModified: file.lastModified,
      });

      const formData = new FormData();
      formData.append("exam_id", String(selectedExam.id));
      formData.append("skill_area", tab.key);
      formData.append("file", fileToUpload, finalName);
      formData.append("file_name", finalName);

      const { data: submission } = await submissionsApi.create(formData);
      toast.success(`"${finalName}" uploaded successfully! Launching automated grading pipeline...`);
      setModal(false);

      // Trigger grading job in background
      gradingApi.startGrading(submission.id).catch(() => {});
      navigate(`/student/tracking?id=${submission.id}`);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Upload failed.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const isLocked = timeLeft?.isExpired || selectedExam?.status !== "active";
  const isUrgent = timeLeft && !timeLeft.isExpired && timeLeft.hours === 0 && timeLeft.minutes < 10;

  return (
    <AppShell role="student" title="Revalida Submission Portal">
      {/* Top Banner / Exam Selector & Live Countdown Timer */}
      <div className="mb-6 rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#1D2433]">Active Examination Session</h2>
              <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] uppercase">
                {selectedExam?.status ?? "Active"}
              </span>
            </div>
            <p className="text-xs text-[#667085] mt-0.5">
              Saint Michael College of Caraga · College of Computing and Information Sciences
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Exam Selector */}
            {loadingExams ? (
              <div className="flex items-center gap-2 text-xs text-[#667085]">
                <Loader2 size={13} className="animate-spin" /> Loading exams...
              </div>
            ) : exams.length === 0 ? (
              <div className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                No active exam scheduled
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#667085]">Exam:</span>
                <select
                  value={selectedExam?.id ?? ""}
                  onChange={(e) =>
                    setSelectedExam(exams.find((x) => x.id === Number(e.target.value)) ?? null)
                  }
                  className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.code} — {ex.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Live Countdown Clock */}
            {timeLeft && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  isLocked
                    ? "bg-[#D92D20]/10 text-[#D92D20] border border-[#D92D20]/20"
                    : isUrgent
                    ? "bg-amber-100 text-amber-800 border border-amber-300 animate-pulse"
                    : "bg-[#2A4AA8]/10 text-[#2A4AA8] border border-[#2A4AA8]/20"
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock size={14} /> <span>Time Expired &middot; Locked</span>
                  </>
                ) : (
                  <>
                    <Clock size={14} />
                    <span>
                      Time Remaining:{" "}
                      <span className="font-mono text-sm font-extrabold tabular-nums">
                        {String(timeLeft.hours).padStart(2, "0")}:{String(timeLeft.minutes).padStart(2, "0")}:
                        {String(timeLeft.seconds).padStart(2, "0")}
                      </span>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Skill Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {SKILL_TABS.map((t, i) => (
          <button
            key={t.key}
            onClick={() => {
              setActive(i);
              clearFile();
              setAgreed(false);
            }}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              i === active
                ? "border-[#2A4AA8] bg-[#2A4AA8] text-white shadow-sm"
                : "border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40 hover:text-[#1D2433]"
            }`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {/* Main Content: Left Upload Box & Right Task Details */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Upload Dropzone & Controls */}
        <div className="lg:col-span-2 space-y-4">
          {/* Lockout Banner */}
          {isLocked && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#D92D20]/30 bg-[#D92D20]/10 p-4 text-xs font-bold text-[#D92D20]">
              <Lock size={18} className="shrink-0" />
              <div>
                <p className="font-bold">Submissions are currently locked.</p>
                <p className="font-normal text-xs mt-0.5">
                  The examination deadline has expired or the session has been closed by faculty.
                </p>
              </div>
            </div>
          )}

          {/* Upload Dropzone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => !isLocked && fileInputRef.current?.click()}
            className={`flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all ${
              isLocked
                ? "cursor-not-allowed border-slate-200 bg-slate-100 opacity-60"
                : file
                ? "cursor-pointer border-[#0A6B0A]/40 bg-[#0A6B0A]/5"
                : "cursor-pointer border-[#2A4AA8]/30 bg-white hover:border-[#2A4AA8] hover:bg-[#2A4AA8]/5"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={tab.accept}
              disabled={isLocked}
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
              {isLocked ? <Lock size={28} /> : <CloudUpload size={28} />}
            </div>
            <p className="mt-4 text-sm sm:text-base font-bold text-[#1D2433]">
              {isLocked
                ? "Submissions Locked"
                : file
                ? `Selected: ${effectiveFileName}${isRenamed ? " (Renamed)" : ""}`
                : `Drop your ${tab.badge} file here or browse`}
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              Accepted: <span className="font-mono">{tab.accept}</span> · Max size: {tab.max} · 1 attempt per file
            </p>
          </div>

          {/* Selected File Card */}
          {file && (
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-sm space-y-3 transition-all">
              <div className="flex items-start sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
                    <tab.icon size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    {!isRenaming ? (
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs sm:text-sm font-bold text-[#1D2433] break-all">
                            {effectiveFileName}
                          </span>
                          {isRenamed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 text-[11px] font-bold text-[#2A4AA8]">
                              Renamed
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                          <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                          <span>&middot;</span>
                          <span className="text-[#0A6B0A] font-semibold">Ready for assessment</span>
                          {isRenamed && (
                            <>
                              <span>&middot;</span>
                              <span className="text-[#667085] italic">Original: {file.name}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2433]">
                          <Pencil size={13} className="text-[#2A4AA8]" />
                          <span>Rename Submission File</span>
                        </div>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={renameInput}
                            onChange={(e) => {
                              setRenameInput(e.target.value);
                              if (renameError) setRenameError(null);
                            }}
                            onKeyDown={handleRenameKeyDown}
                            placeholder="Enter custom file name..."
                            autoFocus
                            className="flex-1 rounded-l-xl border border-[#2A4AA8] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs sm:text-sm font-bold text-[#1D2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/30 transition-all"
                          />
                          {originalExt && (
                            <span className="inline-flex items-center rounded-r-xl border border-l-0 border-[#2A4AA8] bg-[#EEF2F6] px-3 py-1.5 font-mono text-xs font-bold text-[#475569]">
                              .{originalExt}
                            </span>
                          )}
                        </div>
                        {renameError && (
                          <p className="text-xs text-[#D92D20] font-medium">{renameError}</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-[#667085]">
                            Press <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono font-bold text-slate-700">Enter</kbd> to save, <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono font-bold text-slate-700">Esc</kbd> to cancel
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleCancelRename}
                              className="rounded-lg border border-[#E4E7EE] px-2.5 py-1 text-xs font-semibold text-[#667085] hover:bg-slate-100 transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveRename}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2A4AA8] px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
                            >
                              <Check size={13} /> Save Name
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {!isRenaming && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleStartRename}
                      disabled={isLocked}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2A4AA8] hover:border-[#2A4AA8]/40 hover:bg-[#2A4AA8]/5 disabled:opacity-50 transition-all cursor-pointer"
                      title="Rename this file before submitting"
                    >
                      <Pencil size={12} />
                      <span className="hidden sm:inline">Rename</span>
                    </button>
                    {isRenamed && (
                      <button
                        type="button"
                        onClick={handleResetToOriginal}
                        disabled={isLocked}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-2 py-1.5 text-xs font-medium text-[#667085] hover:border-slate-300 hover:text-[#1D2433] disabled:opacity-50 transition-all cursor-pointer"
                        title="Reset to original filename"
                      >
                        <RotateCcw size={12} />
                        <span className="hidden sm:inline">Reset</span>
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0A6B0A]/10 px-2.5 py-1 text-xs font-bold text-[#0A6B0A]">
                      <CheckCircle2 size={12} /> Ready
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        clearFile();
                      }}
                      className="p-1.5 text-[#667085] hover:text-[#D92D20] rounded-lg hover:bg-[#D92D20]/10 transition-colors cursor-pointer"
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
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-sm space-y-2">
            <h3 className="text-xs font-bold text-[#1D2433]">Academic Integrity Declaration</h3>
            <p className="text-xs leading-relaxed text-[#667085]">
              I certify that this submission is my own original work developed independently during this exam session. I
              understand that all code and documents will be evaluated through automated deterministic checks, test suites,
              and AI rubric models.
            </p>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1D2433]">
              <input
                type="checkbox"
                checked={agreed}
                disabled={isLocked}
                onChange={(e) => setAgreed(e.target.checked)}
                className="h-4 w-4 rounded border-[#E4E7EE] accent-[#2A4AA8]"
              />
              <span>I agree to the Academic Integrity Policy & Examination Code</span>
            </label>
          </div>

          {/* Submit Action Button */}
          <button
            disabled={!file || !agreed || !selectedExam || submitting || isLocked}
            onClick={() => setModal(true)}
            className="w-full rounded-xl bg-[#2A4AA8] py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40 transition-all flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Uploading & Initiating Grading...
              </>
            ) : isLocked ? (
              <>
                <Lock size={16} /> Submissions Locked (Time Expired)
              </>
            ) : (
              <>
                <Sparkles size={16} /> Submit {tab.label} for Assessment
              </>
            )}
          </button>
        </div>

        {/* Right Column: Task Instructions & Starter Template Download */}
        <div className="space-y-4">
          {/* Task Requirements Card */}
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#1D2433]">{tab.title}</h3>
            </div>

            <p className="text-xs leading-relaxed text-[#475569] bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
              {tab.description}
            </p>

            {/* 1-Click Starter File Download */}
            <div className="pt-1">
              <button
                onClick={handleDownloadStarter}
                disabled={downloadingStarter || !selectedExam}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#172554] disabled:opacity-50 transition-all"
              >
                {downloadingStarter ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                Download Starter Template / Dataset
              </button>
            </div>
          </div>

          {/* Submission Info Summary */}
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-sm space-y-3 text-xs">
            <h3 className="text-xs font-bold text-[#1D2433]">Examinee Session Summary</h3>
            <div className="space-y-2 border-t border-[#F0F2F6] pt-2">
              <div className="flex justify-between">
                <span className="text-[#667085]">Student</span>
                <span className="font-bold text-[#1D2433]">{user?.name ?? "Student"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Skill Area</span>
                <span className="font-bold text-[#1D2433]">{tab.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Allowed Formats</span>
                <span className="font-mono text-xs font-bold text-[#2A4AA8]">{tab.accept}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Max Size</span>
                <span className="font-bold text-[#1D2433]">{tab.max}</span>
              </div>
            </div>
          </div>

          {/* Advisory Notice */}
          <div className="rounded-2xl border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-4 text-xs text-[#2A4AA8] flex items-start gap-2.5">
            <Info size={16} className="mt-0.5 shrink-0" />
            <span className="leading-relaxed">
              Once submitted, deterministic static assertions and automated test suites execute in real time. Provisional scores are then confirmed by faculty.
            </span>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#1D2433]">Confirm Examination Submission</h3>
              <p className="text-xs text-[#667085] mt-1">
                Please verify your file details before final submission. This will trigger automated deterministic checks and test suites.
              </p>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs border border-slate-200">
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#667085] shrink-0">File Name:</span>
                <div className="flex items-center gap-1.5 min-w-0 justify-end">
                  <span className="font-mono font-bold text-[#1D2433] truncate max-w-[210px]" title={effectiveFileName}>
                    {effectiveFileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(false);
                      handleStartRename();
                    }}
                    className="p-1 text-[#2A4AA8] hover:text-[#1E3576] hover:bg-[#2A4AA8]/10 rounded-md transition-colors cursor-pointer"
                    title="Edit file name"
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              </div>
              {isRenamed && (
                <div className="flex justify-between items-center gap-2 text-[11px]">
                  <span className="text-[#667085]">Original Name:</span>
                  <span className="font-mono text-[#667085] truncate max-w-[210px]" title={file?.name}>
                    {file?.name}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#667085]">File Size:</span>
                <span className="font-bold text-[#1D2433]">
                  {file ? (file.size / 1024 / 1024).toFixed(2) + " MB" : ""}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Skill Area:</span>
                <span className="font-bold text-[#1D2433]">{tab.label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Exam:</span>
                <span className="font-bold text-[#1D2433] truncate max-w-[200px]">{selectedExam?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Academic Integrity:</span>
                <span className="font-bold text-[#0A6B0A]">Accepted ✓</span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setModal(false)}
                disabled={submitting}
                className="flex-1 rounded-xl border border-[#E4E7EE] py-2.5 text-xs font-bold text-[#667085] hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white hover:bg-[#1E3576] shadow-sm disabled:opacity-60 transition-all flex items-center justify-center gap-1.5"
              >
                {submitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Uploading...
                  </>
                ) : (
                  "Confirm & Grade"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
