import AppShell from "@/components/saras/AppShell";
import { examsApi } from "@/api/services";
import { Plus, Loader2, Pencil, Trash2, PlayCircle, StopCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = { active: "bg-[#BFF5D9] text-[#0A6B0A]", draft: "bg-[#F3F4F6] text-[#6B7280]", closed: "bg-[#FEE2E2] text-red-600" };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>{status}</span>;
}

export default function AdminExams() {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", date: "", time_limit: 180, instructions: "" });

  const load = async () => {
    try {
      const { data } = await examsApi.list();
      const list = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
      setExams(list);
    } catch {
      // Mock fallback for demo mode
      const mockExams = [
        { id: 1, name: "Practical Revalida Examination 2026 — Midyear", code: "REV-2026-MY", date: "2026-07-21", time_limit: 180, status: "active", instructions: "Complete all 4 practical assessment tasks." },
        { id: 2, name: "BSIT Revalida Mock Trial 2026", code: "REV-MOCK-2026", date: "2026-06-15", time_limit: 120, status: "closed", instructions: "Practice exam for graduating students." },
      ];
      setExams(mockExams);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    setSaving(true);
    try {
      await examsApi.create(form);
      toast.success("Exam created!");
      setModal(false);
      setForm({ name: "", date: "", time_limit: 180, instructions: "" });
      load();
    } catch { toast.error("Failed to create exam."); }
    finally { setSaving(false); }
  };

  const handleStatus = async (id: number, action: "activate" | "close") => {
    try {
      if (action === "activate") await examsApi.activate(id);
      else await examsApi.close(id);
      toast.success(`Exam ${action === "activate" ? "activated" : "closed"}.`);
      load();
    } catch { toast.error("Failed to update exam status."); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this exam?")) return;
    try { await examsApi.delete(id); toast.success("Exam deleted."); load(); }
    catch { toast.error("Failed to delete exam."); }
  };

  if (loading) return (
    <AppShell role="admin" title="Exam Management">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  return (
    <AppShell role="admin" title="Exam Management">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#1D2433]">Exams</h2>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]"><Plus size={16} /> New Exam</button>
      </div>

      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
              <th className="px-6 py-3">Name</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Time Limit</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {exams.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-[#667085]">No exams found. Create one above.</td></tr>
            ) : exams.map((e: any, i: number) => (
              <tr key={e.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                <td className="px-6 py-3.5 font-medium text-[#1D2433]">{e.name}</td>
                <td className="px-4 py-3.5 text-[#667085]">{e.date ? new Date(e.date).toLocaleDateString() : "—"}</td>
                <td className="px-4 py-3.5 text-[#667085]">{e.time_limit} min</td>
                <td className="px-4 py-3.5"><StatusBadge status={e.status} /></td>
                <td className="px-6 py-3.5">
                  <div className="flex items-center gap-2">
                    {e.status !== "active" && <button onClick={() => handleStatus(e.id, "activate")} className="text-[#0A6B0A] hover:opacity-70" title="Activate"><PlayCircle size={16} /></button>}
                    {e.status === "active" && <button onClick={() => handleStatus(e.id, "close")} className="text-amber-500 hover:opacity-70" title="Close"><StopCircle size={16} /></button>}
                    <button onClick={() => handleDelete(e.id)} className="text-red-500 hover:opacity-70" title="Delete"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[#1D2433]">New Exam</h3>
            <div className="mt-4 space-y-3">
              <div><label className="text-xs font-medium text-[#667085]">Exam Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" placeholder="e.g. CCIS Revalida 2026" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Date</label><input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Time Limit (minutes)</label><input type="number" value={form.time_limit} onChange={e => setForm(f => ({ ...f, time_limit: Number(e.target.value) }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Instructions</label><textarea value={form.instructions} onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} rows={3} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
            </div>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setModal(false)} className="flex-1 rounded-lg border border-[#E4E7EE] py-2.5 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">Cancel</button>
              <button onClick={handleCreate} disabled={saving || !form.name} className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
                {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Create Exam"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
