/** D2 Audit Log — searchable grading-event table with filter chips and score
 * before→after changes, demonstrating grading transparency. */
import AppShell from "@/components/saras/AppShell";
import { auditLog } from "@/lib/mockData";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

const filters = ["All Events", "AI Events", "Faculty Overrides", "Submissions", "Exports"];

const roleStyle: Record<string, string> = {
  System: "bg-[#2A4AA8]/10 text-[#2A4AA8]",
  Faculty: "bg-[#F5D000]/30 text-[#7a6a00]",
  Student: "bg-gray-100 text-gray-600",
  Admin: "bg-[#BFF5D9] text-[#0A6B0A]",
};

export default function AuditLog() {
  const [filter, setFilter] = useState("All Events");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    let r = auditLog;
    if (filter === "AI Events") r = r.filter(x => x.role === "System");
    if (filter === "Faculty Overrides") r = r.filter(x => x.role === "Faculty");
    if (filter === "Submissions") r = r.filter(x => x.action.toLowerCase().includes("submitted"));
    if (filter === "Exports") r = r.filter(x => x.action.toLowerCase().includes("export"));
    if (q) {
      const s = q.toLowerCase();
      r = r.filter(x => (x.actor + x.action + x.sub).toLowerCase().includes(s));
    }
    return r;
  }, [filter, q]);

  return (
    <AppShell role="admin" title="Audit Log">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-[#1D2433]">Grading Audit Log</h2>
        <p className="text-sm text-[#667085]">
          Every submission, AI evaluation, faculty override, and export is recorded for grading transparency.
        </p>
      </div>

      {/* Search + filter chips */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search actor, action, or submission ID…"
            className="h-10 w-80 rounded-lg border border-[#E4E7EE] bg-white pl-9 pr-3 text-sm focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors " +
                (filter === f
                  ? "bg-[#2A4AA8] text-white"
                  : "border border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40")
              }>
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Score Change</th>
                <th className="px-6 py-3">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={i % 2 ? "bg-[#F6F7FB]/50" : ""}>
                  <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-[#667085]">{r.ts}</td>
                  <td className="px-4 py-3.5 font-medium text-[#1D2433]">{r.actor}</td>
                  <td className="px-4 py-3.5">
                    <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-semibold " + roleStyle[r.role]}>
                      {r.role}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[#1D2433]">{r.action}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[#2A4AA8]">{r.sub}</td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#1D2433]">{r.change}</td>
                  <td className="px-6 py-3.5 font-mono text-xs text-[#667085]">{r.ip}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-[#667085]">
                    No events match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#E4E7EE] bg-[#F6F7FB] px-6 py-3 text-xs text-[#667085]">
          Showing {rows.length} of {auditLog.length} events · Logs are immutable and retained for 5 academic years
        </div>
      </div>
    </AppShell>
  );
}

