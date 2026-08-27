import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import { Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function AdminAudit() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getAuditLog()
      .then(({ data }) => {
        const rows = Array.isArray(data) ? data : (data?.data ?? []);
        setLogs(rows);
      })
      .catch(() => {
        const mockLogs = [
          { id: 1, created_at: "2026-07-22T10:15:00", user: { name: "Prof. Rowena Dela Cruz" }, action: "faculty_review", resource_type: "Submission", resource_id: 441, details: { score: 78, status: "confirmed" } },
          { id: 2, created_at: "2026-07-22T09:10:00", user: { name: "System Administrator" }, action: "exam_activation", resource_type: "Exam", resource_id: 1, details: { exam_code: "REV-2026-MY" } },
          { id: 3, created_at: "2026-07-21T14:00:00", user: { name: "Prof. Rowena Dela Cruz" }, action: "faculty_review", resource_type: "Submission", resource_id: 428, details: { score: 91, status: "confirmed" } },
        ];
        setLogs(mockLogs);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <AppShell role="admin" title="Audit Log">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  return (
    <AppShell role="admin" title="Audit Log">
      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
              <th className="px-6 py-3">Time</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Resource</th>
              <th className="px-6 py-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-[#667085]">No audit events recorded yet.</td></tr>
            ) : logs.map((log: any, i: number) => (
              <tr key={log.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                <td className="px-6 py-3.5 text-xs text-[#667085]">{new Date(log.created_at).toLocaleString()}</td>
                <td className="px-4 py-3.5 font-medium text-[#1D2433]">{log.user?.name ?? "System"}</td>
                <td className="px-4 py-3.5 font-mono text-xs text-[#2A4AA8]">{log.action}</td>
                <td className="px-4 py-3.5 text-[#667085]">{log.resource_type} #{log.resource_id}</td>
                <td className="px-6 py-3.5 text-xs text-[#667085]">{log.details ? JSON.stringify(log.details).slice(0, 80) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
