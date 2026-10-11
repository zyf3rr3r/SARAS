/**
 * Audit.tsx - Forensic Audit & Institutional Activity Explorer.
 * Live API: multi-criteria search, action category filtering, forensic event inspector, and activity metrics.
 */
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import {
  ShieldAlert,
  Search,
  Loader2,
  FileText,
  Upload,
  UserCheck,
  Download,
  Lock,
  Sparkles,
  RefreshCw,
  Eye,
  X,
  Clock,
  User,
  Layers,
  Award,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";

interface AuditLogEntry {
  id: number;
  created_at: string;
  user?: { id: number; name: string; email: string; role: string };
  action: string;
  resource_type: string;
  resource_id: number | string;
  details?: Record<string, any> | null;
}

interface AuditKpis {
  total_events: number;
  submission_events: number;
  evaluation_events: number;
  export_events: number;
}

const ACTION_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  create_submission: { label: "Submission Upload", color: "bg-blue-100 text-blue-800", icon: Upload },
  faculty_review: { label: "Proctor Evaluation", color: "bg-emerald-100 text-emerald-800", icon: Award },
  confirm_score: { label: "Score Confirmed", color: "bg-emerald-100 text-emerald-800", icon: Award },
  export_pdf: { label: "Assessment PDF Export", color: "bg-purple-100 text-purple-800", icon: FileText },
  export_exam_roster_pdf: { label: "Master Roster PDF Export", color: "bg-purple-100 text-purple-800", icon: Download },
  export_door_signage_pdf: { label: "Door Signage Export", color: "bg-purple-100 text-purple-800", icon: Download },
  create_exam: { label: "Exam Created", color: "bg-amber-100 text-amber-800", icon: Layers },
  check_in: { label: "Proctor Check-In", color: "bg-teal-100 text-teal-800", icon: UserCheck },
  login: { label: "User Login", color: "bg-slate-100 text-slate-800", icon: Lock },
};

export default function AdminAudit() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [kpis, setKpis] = useState<AuditKpis>({
    total_events: 0,
    submission_events: 0,
    evaluation_events: 0,
    export_events: 0,
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [q, setQ] = useState("");
  const [inspecting, setInspecting] = useState<AuditLogEntry | null>(null);

  const loadLogs = async (cat: string, search: string) => {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      const { data } = await adminApi.getAuditLog();
      const raw = data as any;
      const rows = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
      setLogs(rows);
      if (raw?.kpis) {
        setKpis(raw.kpis);
      }
    } catch {
      setLogs([]);
      setKpis({ total_events: 0, submission_events: 0, evaluation_events: 0, export_events: 0 });
      setLoadError("Audit records could not be loaded. Check your connection and try again.");
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(category, q);
  }, []);

  const filteredLogs = useMemo(() => {
    let list = logs;
    if (category === "submissions") {
      list = list.filter((l) => l.action.includes("submission"));
    } else if (category === "evaluations") {
      list = list.filter((l) => l.action.includes("review") || l.action.includes("score"));
    } else if (category === "exports") {
      list = list.filter((l) => l.action.includes("export"));
    } else if (category === "security") {
      list = list.filter((l) => l.action.includes("login") || l.action.includes("auth") || l.action.includes("check_in"));
    }

    if (!q) return list;
    const query = q.toLowerCase();
    return list.filter((log) =>
      [
        log.user?.name,
        log.user?.email,
        log.action,
        log.resource_type,
        String(log.resource_id),
        log.details ? JSON.stringify(log.details) : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [logs, category, q]);

  return (
    <AppShell role="admin" title="Forensic Audit & Activity Explorer">
      <div className="space-y-6">
        {/* Header */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Forensic Audit & Institutional Logs
              </h2>
              <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40">
                SMCC CCIS
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Comprehensive institutional audit trail for examination compliance, evaluation actions, and tamper-evident records.
            </p>
          </div>

          <button
            onClick={() => loadLogs(category, q)}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] sm:min-h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white px-4 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#1E3576]" : "text-[#1E3576]"} />
            <span>Refresh Activity Log</span>
          </button>
        </div>

        {/* Activity KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Total Audit Events</span>
              <Layers size={16} className="text-[#2A4AA8]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {kpis.total_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">Recorded system activity</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Student Submissions</span>
              <Upload size={16} className="text-[#2A4AA8]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {kpis.submission_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">Deterministic checks run</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Proctor Evaluations</span>
              <Award size={16} className="text-[#0A6B0A]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#0A6B0A] tabular-nums">
              {kpis.evaluation_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#0A6B0A]">Provisional scores confirmed</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">PDF Roster Exports</span>
              <Download size={16} className="text-[#1E3A8A]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
              {kpis.export_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">Official institutional archives</div>
          </div>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Action Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:inline-flex rounded-xl border border-[#E4E7EE] bg-white p-1 shadow-xs w-full md:w-auto">
            {[
              { key: "all", label: "All Events" },
              { key: "submissions", label: "Submissions" },
              { key: "evaluations", label: "Evaluations" },
              { key: "exports", label: "PDF Exports" },
              { key: "security", label: "Security & Logins" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setCategory(t.key)}
                className={`flex items-center justify-center rounded-lg px-3 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                  category === t.key
                    ? "bg-[#2A4AA8] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#1D2433]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search user, action, resource..."
              className="h-10 sm:h-9 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-4 text-xs text-[#1D2433] placeholder:text-[#94A3B8] shadow-xs outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
            />
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
          <div className="overflow-x-auto w-full min-w-0">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">Actor / User</th>
                  <th className="px-4 py-3.5">Action Type</th>
                  <th className="px-4 py-3.5">Target Resource</th>
                  <th className="px-5 py-3.5 text-right">Inspect Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EE]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#64748B]">
                      <Loader2 size={18} className="animate-spin inline mr-2 text-[#2A4AA8]" />
                      <span>Loading audit records...</span>
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-[#B42318]" role="alert">
                      {loadError} <button onClick={() => loadLogs(category, q)} className="ml-1 font-semibold text-[#2A4AA8] underline">Try again</button>
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#64748B]">
                      {logs.length === 0
                        ? "No audit events have been recorded yet."
                        : "No audit records match the current filter criteria."}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const actionCfg = ACTION_CONFIG[log.action] ?? {
                      label: log.action.replace(/_/g, " "),
                      color: "bg-slate-100 text-slate-800",
                      icon: ShieldAlert,
                    };
                    const Icon = actionCfg.icon;

                    return (
                      <tr key={log.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-5 py-3.5 text-[#64748B]">
                          <div className="font-semibold text-[#1D2433]">
                            {new Date(log.created_at).toLocaleDateString()}
                          </div>
                          <div className="font-mono text-xs text-[#64748B] tabular-nums">
                            {new Date(log.created_at).toLocaleTimeString()}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8] font-bold text-xs">
                              <User size={13} />
                            </div>
                            <div>
                              <div className="font-bold text-[#1D2433]">{log.user?.name ?? "System Daemon"}</div>
                              <div className="text-xs text-[#64748B] capitalize">
                                {log.user?.role ?? "System"} &middot; {log.user?.email ?? "system@saras.edu.ph"}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${actionCfg.color}`}
                          >
                            <Icon size={12} />
                            <span>{actionCfg.label}</span>
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-medium text-[#1D2433]">
                          <span className="font-semibold text-[#2A4AA8]">{log.resource_type}</span>{" "}
                          <span className="font-mono text-[#64748B] tabular-nums">#{log.resource_id}</span>
                        </td>

                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => setInspecting(log)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D2433] hover:bg-[#2A4AA8] hover:text-white shadow-xs transition-colors"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Inspect Event Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 border border-[#E4E7EE]">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-[#2A4AA8]" />
                <h3 className="text-base font-bold text-[#1D2433]">Audit Event #{inspecting.id} Metadata</h3>
              </div>
              <button
                onClick={() => setInspecting(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Action Name:</span>
                <span className="font-mono font-bold text-[#2A4AA8]">{inspecting.action}</span>
              </div>

              <div className="flex justify-between rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Actor / Responsible:</span>
                <span className="font-bold text-[#1D2433]">
                  {inspecting.user?.name ?? "System Daemon"} ({inspecting.user?.role ?? "System"})
                </span>
              </div>

              <div className="flex justify-between rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Target Resource:</span>
                <span className="font-mono font-bold text-[#1D2433] tabular-nums">
                  {inspecting.resource_type} #{inspecting.resource_id}
                </span>
              </div>

              <div className="flex justify-between rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Timestamp:</span>
                <span className="font-mono font-bold text-[#1D2433] tabular-nums">
                  {new Date(inspecting.created_at).toLocaleString()}
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <span className="font-semibold text-[#64748B]">Contextual Payload & Evidence:</span>
                <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-emerald-400">
                  {JSON.stringify(inspecting.details ?? { note: "No additional metadata recorded." }, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E4E7EE]">
              <button
                onClick={() => setInspecting(null)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3576] shadow-xs transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
