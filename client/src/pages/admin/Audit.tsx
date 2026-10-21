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
  old_values?: { final_score?: number | string | null; max_score?: number | string | null } | null;
  new_values?: { final_score?: number | string | null; max_score?: number | string | null } | null;
  remark?: string | null;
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
  proctor_validation: { label: "Proctor Score Confirmed", color: "bg-emerald-100 text-emerald-800", icon: Award },
  proctor_review_update: { label: "Score Review Updated", color: "bg-blue-100 text-blue-800", icon: Award },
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
      list = list.filter((l) => l.action.includes("review") || l.action.includes("score") || l.action === "proctor_validation");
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
    <AppShell role="admin" title="Audit Log">
      <div className="space-y-6">
        {/* Header */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Audit Log
            </h2>
            <p className="text-xs text-white/75 mt-1">
              System activity for submissions, grading, sign-ins, and exports.
            </p>
          </div>

          <button
            onClick={() => loadLogs(category, q)}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white px-4 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-50 transition-colors shrink-0"
          >
            <RefreshCw size={13} className={isRefreshing ? "animate-spin text-[#1E3576]" : "text-[#1E3576]"} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Activity KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Audit Events</span>
              <Layers size={16} className="text-[#2A4AA8]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {kpis.total_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">All logged events</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Submissions</span>
              <Upload size={16} className="text-[#2A4AA8]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1D2433] tabular-nums">
              {kpis.submission_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">Uploaded deliverables</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">Evaluations</span>
              <Award size={16} className="text-[#0A6B0A]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#0A6B0A] tabular-nums">
              {kpis.evaluation_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#0A6B0A]">Confirmed scores</div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-xs font-bold uppercase tracking-wider">PDF Exports</span>
              <Download size={16} className="text-[#1E3A8A]" />
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
              {kpis.export_events}
            </div>
            <div className="mt-1 text-xs font-medium text-[#64748B]">Generated reports</div>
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
              { key: "security", label: "Sign-Ins" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setCategory(t.key)}
                className={`flex min-h-[40px] items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
              placeholder="Search user, action, or resource..."
              className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-4 text-xs text-[#1D2433] placeholder:text-[#94A3B8] shadow-xs outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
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
                  <th className="px-4 py-3.5">User</th>
                  <th className="px-4 py-3.5">Action</th>
                  <th className="px-4 py-3.5">Resource</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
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
                        ? "No audit events recorded yet."
                        : "No audit records match the current filter."}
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
                        <td className="px-5 py-3.5 text-[#64748B] tabular-nums">
                          <div className="font-semibold text-[#1D2433]">
                            {new Date(log.created_at).toLocaleDateString()}
                          </div>
                          <div className="font-mono text-xs text-[#64748B]">
                            {new Date(log.created_at).toLocaleTimeString()}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8] font-bold text-xs">
                              <User size={13} />
                            </div>
                            <div>
                              <div className="font-bold text-[#1D2433]">{log.user?.name ?? "System"}</div>
                              <div className="text-xs text-[#64748B] capitalize">
                                {log.user?.role ?? "System"} · {log.user?.email ?? "system@saras.edu.ph"}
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
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D2433] hover:bg-[#2A4AA8] hover:text-white shadow-xs transition-colors"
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
          <div className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl space-y-4 border border-[#E4E7EE]">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-[#2A4AA8] shrink-0" />
                <h3 className="text-base font-bold text-[#1D2433] tabular-nums">Audit Event #{inspecting.id}</h3>
              </div>
              <button
                onClick={() => setInspecting(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Action:</span>
                <span className="font-mono font-bold text-[#2A4AA8] text-right">{inspecting.action}</span>
              </div>

              <div className="flex justify-between gap-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">User:</span>
                <span className="font-bold text-[#1D2433] text-right">
                  {inspecting.user?.name ?? "System"} ({inspecting.user?.role ?? "System"})
                </span>
              </div>

              <div className="flex justify-between gap-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Resource:</span>
                <span className="font-mono font-bold text-[#1D2433] tabular-nums text-right">
                  {inspecting.resource_type} #{inspecting.resource_id}
                </span>
              </div>

              <div className="flex justify-between gap-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]">
                <span className="font-semibold text-[#64748B]">Timestamp:</span>
                <span className="font-mono font-bold text-[#1D2433] tabular-nums text-right">
                  {new Date(inspecting.created_at).toLocaleString()}
                </span>
              </div>

              {['confirm_score', 'proctor_validation', 'proctor_review_update'].includes(inspecting.action)
                && inspecting.new_values?.final_score != null
                && (inspecting.old_values?.final_score == null || Number(inspecting.old_values.final_score) !== Number(inspecting.new_values.final_score)) ? (
                <div className="space-y-3 border-t border-[#E4E7EE] pt-4">
                  <h4 className="text-sm font-bold text-[#1D2433]">Recorded score change</h4>
                  <p className="font-mono text-sm font-bold tabular-nums text-[#1D2433]">
                    {inspecting.old_values?.final_score == null ? "Not set" : Number(inspecting.old_values.final_score).toFixed(1)} to {Number(inspecting.new_values.final_score).toFixed(1)} {inspecting.new_values?.max_score ? `/ ${inspecting.new_values.max_score}` : "pts"}
                  </p>
                  <div>
                    <span className="font-semibold text-[#64748B]">Internal remark</span>
                    <p className="mt-1 break-words text-sm text-[#344054]">{inspecting.remark?.trim() || "No remark recorded."}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 pt-1">
                  <span className="font-semibold text-[#64748B]">Details:</span>
                  <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-emerald-400">
                    {JSON.stringify(inspecting.details ?? { note: "No additional metadata recorded." }, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E4E7EE]">
              <button
                onClick={() => setInspecting(null)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3576] shadow-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
