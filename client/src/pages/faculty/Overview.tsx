/** C1 Faculty Overview — KPI stat cards, live review queue table, pipeline health widget
 * showing Judge0 and Ollama service status. */
import AppShell, { SkillIcon } from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { currentFaculty, kpis, reviewQueue } from "@/lib/mockData";
import { Activity, ClipboardList, Clock, Handshake, Inbox } from "lucide-react";
import { Link } from "wouter";

const stats = [
  { label: "Submissions Today", value: String(kpis.submissionsToday), icon: Inbox, tint: "#2A4AA8" },
  { label: "Pending Review", value: String(kpis.pendingReview), icon: ClipboardList, tint: "#B45309" },
  { label: "Avg. AI–Faculty Agreement", value: kpis.agreement + "%", icon: Handshake, tint: "#0A6B0A" },
  {
    label: "Avg. Grading Time",
    value: kpis.avgGradingMin + " min",
    sub: `vs ${kpis.manualGradingMin} min manual · ↓84%`,
    icon: Clock,
    tint: "#A8A00A",
  },
];

const services = [
  { name: "Judge0 Sandbox", detail: "Code execution · 3 workers", status: "Operational" },
  { name: "Ollama — Llama 3.1", detail: "Document & spreadsheet rubric evaluation", status: "Operational" },
  { name: "Ollama — Qwen2.5-Coder", detail: "Code & SQL rubric evaluation", status: "Operational" },
  { name: "Isolated DB Environment", detail: "SQL execution sandbox (MySQL 8)", status: "Degraded" },
];

export default function FacultyOverview() {
  return (
    <AppShell role="faculty" title="Faculty Overview">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-[#1D2433]">Welcome back, {currentFaculty.name}</h2>
        <p className="text-sm text-[#667085]">Practical Revalida 2026 — Midyear · Evaluation in progress</p>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#667085]">{s.label}</span>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: s.tint + "1A" }}>
                <s.icon size={16} style={{ color: s.tint }} />
              </div>
            </div>
            <div className="mt-2 text-3xl font-bold text-[#1D2433]">{s.value}</div>
            {s.sub && <div className="mt-1 text-xs font-medium text-[#0A6B0A]">{s.sub}</div>}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Review queue */}
        <div className="xl:col-span-2 rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1D2433]">Live Review Queue</h3>
              <p className="text-xs text-[#667085]">Provisional scores awaiting your confirmation</p>
            </div>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
              {kpis.pendingReview} pending
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-3 py-3">Skill Area</th>
                  <th className="px-3 py-3">Prov. Score</th>
                  <th className="px-3 py-3">AI Conf.</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {reviewQueue.map((s, i) => (
                  <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : ""}>
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-[#1D2433]">{s.student}</div>
                      <div className="font-mono text-[11px] text-[#667085]">
                        {s.studentId} · {s.section}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="flex items-center gap-1.5 text-xs text-[#1D2433]">
                        <SkillIcon area={s.skillArea} size={14} /> {s.skillArea}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 font-mono font-semibold text-[#1D2433]">
                      {s.provisionalScore ?? "—"}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#667085]">
                      {s.aiConfidence ? s.aiConfidence + "%" : "—"}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusChip status={s.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        href="/faculty/review"
                        className="rounded-lg bg-[#2A4AA8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3576]">
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pipeline health */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-[#2A4AA8]" />
            <h3 className="text-sm font-semibold text-[#1D2433]">Grading Pipeline Health</h3>
          </div>
          <ul className="mt-4 space-y-3">
            {services.map(sv => (
              <li key={sv.name} className="flex items-start justify-between gap-2 rounded-lg bg-[#F6F7FB] px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-[#1D2433]">{sv.name}</div>
                  <div className="text-[11px] text-[#667085]">{sv.detail}</div>
                </div>
                <span
                  className={
                    "mt-0.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                    (sv.status === "Operational"
                      ? "bg-[#BFF5D9] text-[#0A6B0A]"
                      : "bg-amber-50 text-[#B45309] border border-amber-200")
                  }>
                  <span
                    className={
                      "h-1.5 w-1.5 rounded-full " + (sv.status === "Operational" ? "bg-[#0A6B0A]" : "bg-[#B45309]")
                    }
                  />
                  {sv.status}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[11px] leading-relaxed text-[#667085]">
            All AI models run on a locally hosted Ollama server. No student work leaves the campus network.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
