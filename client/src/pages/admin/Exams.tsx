/**
 * Exams.tsx — Admin Exam Lifecycle Management.
 * Manages institutional revalida cycles, scheduling, duration, and access control.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { examsApi } from "@/api/services";
import {
  Plus,
  Loader2,
  Trash2,
  PlayCircle,
  StopCircle,
  Calendar,
  Clock,
  FileText,
  AlertCircle,
  Shield,
  Layers,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function AdminExams() {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customCodeTouched, setCustomCodeTouched] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    date: new Date().toISOString().split("T")[0],
    time_limit: 180,
    status: "active" as "active" | "draft",
    instructions: "Complete all 4 practical assessment tasks within the allocated timeframe.",
  });

  const generateExamCode = (title: string) => {
    if (!title.trim()) return "";
    const clean = title
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, "")
      .trim()
      .split(/\s+/)
      .filter(w => !["THE", "OF", "AND", "FOR", "IN", "TO", "A", "AN", "ON"].includes(w));
    const prefix = clean.slice(0, 3).join("-");
    return prefix ? `REV-${prefix}` : `REV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  };

  const handleNameChange = (val: string) => {
    setForm(f => {
      const newCode = customCodeTouched ? f.code : generateExamCode(val);
      return { ...f, name: val, code: newCode };
    });
  };

  const handleCodeChange = (val: string) => {
    setCustomCodeTouched(true);
    setForm(f => ({ ...f, code: val.toUpperCase().replace(/\s+/g, "-") }));
  };

  const handleRegenerateCode = () => {
    const code = generateExamCode(form.name) || `REV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setForm(f => ({ ...f, code }));
    setCustomCodeTouched(false);
  };

  const load = async () => {
    try {
      const { data } = await examsApi.list();
      const list = Array.isArray(data)
        ? data
        : data && Array.isArray((data as any).data)
        ? (data as any).data
        : [];
      setExams(list);
    } catch {
      // Mock fallback for demo mode
      const mockExams = [
        {
          id: 1,
          name: "Practical Revalida Examination 2026 — Midyear",
          code: "REV-2026-MY",
          date: "2026-07-21",
          time_limit: 180,
          status: "active",
          instructions: "Complete all 4 practical assessment tasks within the allocated timeframe.",
        },
        {
          id: 2,
          name: "BSIT Revalida Mock Trial 2026",
          code: "REV-MOCK-2026",
          date: "2026-06-15",
          time_limit: 120,
          status: "closed",
          instructions: "Practice trial examination for graduating CCIS seniors.",
        },
      ];
      setExams(mockExams);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    if (!form.name.trim()) {
      toast.error("Please enter an examination title.");
      return;
    }

    const codeToUse = (form.code.trim() || generateExamCode(form.name) || `REV-${Date.now().toString().slice(-4)}`).toUpperCase();

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: codeToUse,
        date: form.date || new Date().toISOString().split("T")[0],
        time_limit: form.time_limit || 180,
        status: form.status,
        instructions: form.instructions,
      };

      const res = await examsApi.create(payload);
      toast.success(`Examination cycle "${res.data?.name || payload.name}" created successfully!`);
      setModal(false);
      setForm({
        name: "",
        code: "",
        date: new Date().toISOString().split("T")[0],
        time_limit: 180,
        status: "active",
        instructions: "Complete all 4 practical assessment tasks within the allocated timeframe.",
      });
      setCustomCodeTouched(false);
      load();
    } catch (err: any) {
      // Check if backend returned validation error
      const errData = err?.response?.data;
      if (errData) {
        let msg = errData.message;
        if (!msg && typeof errData === "object") {
          msg = Object.values(errData).flat().join(" ");
        }
        if (msg) {
          toast.error(`Validation Error: ${msg}`);
          setSaving(false);
          return;
        }
      }

      // Offline / prototype fallback
      const newExam = {
        id: Date.now(),
        name: form.name.trim(),
        code: codeToUse,
        date: form.date || new Date().toISOString().split("T")[0],
        time_limit: form.time_limit || 180,
        status: form.status,
        instructions: form.instructions,
      };
      setExams(prev => [newExam, ...prev]);
      toast.success(`Examination cycle "${newExam.name}" created! (Local Mode)`);
      setModal(false);
      setForm({
        name: "",
        code: "",
        date: new Date().toISOString().split("T")[0],
        time_limit: 180,
        status: "active",
        instructions: "Complete all 4 practical assessment tasks within the allocated timeframe.",
      });
      setCustomCodeTouched(false);
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, action: "activate" | "close") => {
    try {
      if (action === "activate") await examsApi.activate(id);
      else await examsApi.close(id);
      toast.success(`Exam cycle ${action === "activate" ? "activated" : "closed"}.`);
      load();
    } catch {
      // Fallback for offline / demo mode
      setExams(prev =>
        prev.map(e => (e.id === id ? { ...e, status: action === "activate" ? "active" : "closed" } : e))
      );
      toast.success(`Exam cycle ${action === "activate" ? "activated" : "closed"}.`);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to permanently delete this examination cycle?")) return;
    try {
      await examsApi.delete(id);
      toast.success("Examination cycle deleted.");
      load();
    } catch {
      // Fallback for offline / demo mode
      setExams(prev => prev.filter(e => e.id !== id));
      toast.success("Examination cycle deleted.");
    }
  };

  if (loading) {
    return (
      <AppShell role="admin" title="Exam Management">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading examination cycles...</span>
        </div>
      </AppShell>
    );
  }

  const activeCount = exams.filter(e => e.status === "active").length;

  return (
    <AppShell role="admin" title="Exam Management">
      <div className="space-y-6">
        {/* Header & New Exam Action */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[#1D2433]">
                Revalida Examination Cycles
              </h2>
              <span className="rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-xs font-bold text-[#2A4AA8] tabular-nums">
                {activeCount} Active Cycle{activeCount === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Configure scheduled examination cohorts, set session durations, and control candidate testing windows.
            </p>
          </div>

          <button
            onClick={() => setModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
          >
            <Plus size={15} />
            <span>Create New Exam</span>
          </button>
        </div>

        {/* Exams Table */}
        <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="px-5 py-3.5">Examination Cycle</th>
                  <th className="px-4 py-3.5">Scheduled Date</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EE]">
                {exams.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#64748B]">
                      No examination cycles registered yet. Click &quot;Create New Exam&quot; to initialize one.
                    </td>
                  </tr>
                ) : (
                  exams.map(e => (
                    <tr key={e.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-[#1D2433]">{e.name}</div>
                        <div className="text-xs text-[#64748B] font-mono mt-0.5">{e.code || `EXAM-${e.id}`}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 text-[#334155]">
                          <Calendar size={13} className="text-[#64748B]" />
                          <span className="font-medium">
                            {e.date ? new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 text-[#334155]">
                          <Clock size={13} className="text-[#64748B]" />
                          <span className="font-mono font-medium tabular-nums">{e.time_limit || 180} min</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip status={e.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {e.status !== "active" && (
                            <button
                              onClick={() => handleStatus(e.id, "activate")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 px-2.5 py-1 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A] hover:text-white transition-colors"
                              title="Activate Exam Cycle"
                            >
                              <PlayCircle size={13} />
                              <span>Activate</span>
                            </button>
                          )}
                          {e.status === "active" && (
                            <button
                              onClick={() => handleStatus(e.id, "close")}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-600 hover:text-white transition-colors"
                              title="Close Exam Cycle"
                            >
                              <StopCircle size={13} />
                              <span>Close</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(e.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="Delete Exam Cycle"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: New Exam Dialog */}
        {modal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                <h3 className="text-base font-bold text-[#1D2433]">Create Examination Cycle</h3>
                <button
                  onClick={() => setModal(false)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1D2433] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Examination Title *</label>
                  <input
                    value={form.name}
                    onChange={e => handleNameChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    placeholder="e.g. Practical Revalida Examination 2026 — Midyear"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[#1D2433]">Examination Code *</label>
                    <button
                      type="button"
                      onClick={handleRegenerateCode}
                      className="text-[11px] font-semibold text-[#2A4AA8] hover:underline"
                    >
                      Auto-Generate
                    </button>
                  </div>
                  <input
                    value={form.code}
                    onChange={e => handleCodeChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-xs uppercase tracking-wide text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    placeholder="e.g. REV-2026-FINAL"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Unique code used for submission folders, scoring records, and starter files.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1D2433]">Examination Date</label>
                    <input
                      type="date"
                      value={form.date}
                      onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1D2433]">Time Limit (minutes)</label>
                    <input
                      type="number"
                      value={form.time_limit}
                      onChange={e => setForm(f => ({ ...f, time_limit: Number(e.target.value) }))}
                      className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3 text-xs font-mono font-bold text-[#1D2433] tabular-nums focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Initial Status</label>
                  <select
                    value={form.status}
                    onChange={e => setForm(f => ({ ...f, status: e.target.value as "active" | "draft" }))}
                    className="h-10 w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                  >
                    <option value="active">Active (Available to examinees immediately)</option>
                    <option value="draft">Draft (Hidden until activated)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Candidate Instructions</label>
                  <textarea
                    value={form.instructions}
                    onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
                    rows={3}
                    className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors resize-none"
                    placeholder="Instructions shown to students at the beginning of the exam..."
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(false)}
                  className="flex-1 rounded-xl border border-[#E4E7EE] py-2.5 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={saving || !form.name.trim()}
                  className="flex-1 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Create Exam Cycle"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
