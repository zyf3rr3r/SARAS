/** B2 Submission Portal — real file upload to backend API with 4-skill tabs */
import AppShell from "@/components/saras/AppShell";
import { examsApi, submissionsApi, gradingApi } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { CheckCircle2, CloudUpload, FileText, Table2, Code2, Database, Info, Loader2, X } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import toast from "react-hot-toast";

const SKILL_TABS = [
  { key: "word",        label: "DOCX",     icon: FileText, accept: ".docx",             max: "20 MB", maxBytes: 20971520 },
  { key: "spreadsheet", label: "XLSX",     icon: Table2,   accept: ".xlsx",             max: "20 MB", maxBytes: 20971520 },
  { key: "programming", label: "Code/ZIP", icon: Code2,    accept: ".zip,.java,.py,.c", max: "50 MB", maxBytes: 52428800 },
  { key: "database",    label: "SQL/DB",   icon: Database, accept: ".sql,.db",          max: "30 MB", maxBytes: 31457280 },
];

interface Exam { id: number; name: string; date: string; status: string; }

export default function SubmissionPortal() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [active, setActive] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [loadingExams, setLoadingExams] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tab = SKILL_TABS[active];

  useEffect(() => {
    (async () => {
      try {
        const { data } = await examsApi.list();
        const active = (data as Exam[]).filter((e) => e.status === "active");
        setExams(active);
        if (active.length > 0) setSelectedExam(active[0]);
      } catch { toast.error("Could not load exams."); }
      finally { setLoadingExams(false); }
    })();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > tab.maxBytes) { toast.error(`File too large. Max: ${tab.max}`); return; }
    setFile(f);
  }, [tab]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (f.size > tab.maxBytes) { toast.error(`File too large. Max: ${tab.max}`); return; }
    setFile(f);
  }, [tab]);

  const handleSubmit = async () => {
    if (!file || !selectedExam) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("exam_id", String(selectedExam.id));
      formData.append("skill_area", tab.key);
      formData.append("file", file);
      const { data: submission } = await submissionsApi.create(formData);
      toast.success("File uploaded! Starting automated grading...");
      setModal(false);
      gradingApi.startGrading(submission.id).catch(() => {});
      navigate(`/student/tracking?id=${submission.id}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Upload failed.";
      toast.error(msg);
    } finally { setSubmitting(false); }
  };

  return (
    <AppShell role="student" title="Submission Portal">
      {loadingExams ? (
        <div className="mb-4 flex items-center gap-2 text-sm text-[#667085]"><Loader2 size={14} className="animate-spin" /> Loading active exams...</div>
      ) : exams.length === 0 ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">No active exams found. Please wait for your instructor to open an exam.</div>
      ) : (
        <div className="mb-4 flex items-center gap-3">
          <span className="text-sm font-medium text-[#667085]">Exam:</span>
          <select value={selectedExam?.id ?? ""} onChange={(e) => setSelectedExam(exams.find((x) => x.id === Number(e.target.value)) ?? null)} className="rounded-lg border border-[#E4E7EE] px-3 py-1.5 text-sm text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none">
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          </select>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {SKILL_TABS.map((t, i) => (
          <button key={t.key} onClick={() => { setActive(i); setFile(null); setAgreed(false); if (fileInputRef.current) fileInputRef.current.value = ""; }}
            className={"flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors " + (i === active ? "border-[#2A4AA8] bg-[#2A4AA8] text-white shadow-sm" : "border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40 hover:text-[#1D2433]")}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()} onClick={() => fileInputRef.current?.click()}
            className={"flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed bg-white p-10 text-center transition-colors " + (file ? "border-[#0A6B0A]/40 bg-[#BFF5D9]/20" : "border-[#2A4AA8]/30 hover:border-[#2A4AA8]")}>
            <input ref={fileInputRef} type="file" accept={tab.accept} className="hidden" onChange={handleFileChange} />
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2A4AA8]/10"><CloudUpload className="h-7 w-7 text-[#2A4AA8]" /></div>
            <p className="mt-4 text-base font-semibold text-[#1D2433]">Drop your {tab.label} file here or <span className="text-[#2A4AA8] underline">browse</span></p>
            <p className="mt-1 text-xs text-[#667085]">Accepted: {tab.accept} · Max: {tab.max} · One file per attempt</p>
          </div>

          {file && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <tab.icon size={18} className="text-[#2A4AA8]" />
                  <div>
                    <div className="font-mono text-sm font-medium text-[#1D2433]">{file.name}</div>
                    <div className="text-xs text-[#667085]">{(file.size / 1024 / 1024).toFixed(2)} MB · ready to upload</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#BFF5D9] px-2.5 py-0.5 text-xs font-medium text-[#0A6B0A]"><CheckCircle2 size={12} /> Ready</span>
                  <button onClick={(e) => { e.stopPropagation(); setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}><X size={16} className="text-[#667085] hover:text-red-500" /></button>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-[#E4E7EE] bg-white p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Academic Integrity Declaration</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#667085]">I certify that this submission is my own original work. I have not copied from any source without proper attribution, and I understand that violations may result in disqualification.</p>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="h-4 w-4 rounded border-[#E4E7EE] accent-[#2A4AA8]" />
              <span className="text-[#1D2433]">I agree to the Academic Integrity Policy</span>
            </label>
          </div>

          <button disabled={!file || !agreed || !selectedExam || submitting} onClick={() => setModal(true)}
            className="mt-2 w-full rounded-lg border-b-4 border-[#F5D000] bg-[#2A4AA8] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40">
            {submitting ? <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Uploading...</span> : "Submit for Assessment"}
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-base font-semibold text-[#1D2433]">Submission Info</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#667085]">Student</span><span className="font-medium text-[#1D2433]">{user?.name}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Skill Area</span><span className="font-medium text-[#1D2433]">{tab.label}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Max File Size</span><span className="font-medium text-[#1D2433]">{tab.max}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Formats</span><span className="font-mono text-xs font-medium text-[#1D2433]">{tab.accept}</span></div>
            </div>
          </div>
          <div className="rounded-lg border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-4 text-xs text-[#2A4AA8]">
            <div className="flex items-start gap-2"><Info size={14} className="mt-0.5 shrink-0" /><span>After submission, your file will be processed through deterministic checks and AI-assisted evaluation. Provisional scores are confirmed by faculty.</span></div>
          </div>
        </div>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-lg font-semibold text-[#1D2433]">Confirm Submission</h3>
            <p className="mt-1 text-sm text-[#667085]">Please verify the details below. Once submitted, this attempt enters the automated grading pipeline.</p>
            <div className="mt-4 space-y-2 rounded-lg bg-[#F6F7FB] p-4 text-sm">
              <div className="flex justify-between"><span className="text-[#667085]">File</span><span className="font-mono text-xs font-medium text-[#1D2433]">{file?.name}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Size</span><span className="font-medium text-[#1D2433]">{file ? (file.size / 1024 / 1024).toFixed(2) + " MB" : ""}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Skill Area</span><span className="font-medium text-[#1D2433]">{tab.label}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Exam</span><span className="font-medium text-[#1D2433]">{selectedExam?.name}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Integrity</span><span className="font-medium text-[#0A6B0A]">Accepted ✓</span></div>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#2A4AA8]/5 p-3 text-xs text-[#2A4AA8]"><Info size={14} className="mt-0.5 shrink-0" />Provisional scores are AI-assisted and become official only after faculty confirmation.</div>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setModal(false)} disabled={submitting} className="flex-1 rounded-lg border border-[#E4E7EE] py-2.5 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">Cancel</button>
              <button onClick={handleSubmit} disabled={submitting} className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
                {submitting ? <span className="flex items-center justify-center gap-2"><Loader2 size={14} className="animate-spin" /> Uploading...</span> : "Confirm Submission"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
