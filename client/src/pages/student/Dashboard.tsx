/** B1 Student Dashboard — active exam card w/ countdown + 4-segment tracker,
 * recent submissions list, competency radar chart. SMCC palette per ideas.md. */
import AppShell, { SkillIcon } from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { activeExam, currentStudent, studentSubmissions, wordResult } from "@/lib/mockData";
import { CalendarClock, ChevronRight, FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { Link } from "wouter";

function useCountdown(target: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, new Date(target).getTime() - now);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { d, h, m, s };
}

export default function StudentDashboard() {
  const { d, h, m, s } = useCountdown(activeExam.deadline);

  return (
    <AppShell role="student" title="Student Dashboard">
      {/* Welcome */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-[#1D2433]">Good day, {currentStudent.name.split(" ")[0]}!</h2>
          <p className="text-sm text-[#667085]">
            {currentStudent.id} · {currentStudent.section} · {currentStudent.program}
          </p>
        </div>
        <Link
          href="/student/submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576]">
          <FileUp size={16} /> Continue Examination
        </Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Active exam card */}
        <div className="xl:col-span-2 rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EE] px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F5D000] px-2.5 py-0.5 text-[11px] font-bold text-[#1D2433]">
                  REVALIDA
                </span>
                <h3 className="text-base font-semibold text-[#1D2433]">{activeExam.title}</h3>
              </div>
              <p className="mt-0.5 text-xs text-[#667085]">
                {activeExam.code} · Examination window: {activeExam.window}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-[#F6F7FB] px-3 py-2">
              <CalendarClock size={16} className="text-[#B45309]" />
              <span className="font-mono text-sm font-semibold text-[#1D2433]">
                {d}d {String(h).padStart(2, "0")}h {String(m).padStart(2, "0")}m {String(s).padStart(2, "0")}s
              </span>
              <span className="text-xs text-[#667085]">remaining</span>
            </div>
          </div>
          {/* 4-segment tracker */}
          <div className="grid gap-3 p-6 sm:grid-cols-2">
            {activeExam.segments.map(seg => (
              <div
                key={seg.area}
                className="flex items-center justify-between rounded-lg border border-[#E4E7EE] bg-[#F6F7FB]/60 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white shadow-sm">
                    <SkillIcon area={seg.area} size={18} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#1D2433]">{seg.area}</div>
                    <div className="text-xs text-[#667085]">{seg.task}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {seg.score !== undefined && (
                    <span className="font-mono text-sm font-bold text-[#1D2433]">{seg.score}</span>
                  )}
                  <StatusChip status={seg.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Radar chart */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Overall Competency Summary</h3>
          <p className="text-xs text-[#667085]">Confirmed scores across skill areas</p>
          <div className="mt-2 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={wordResult.competencies} outerRadius="75%">
                <PolarGrid stroke="#E4E7EE" />
                <PolarAngleAxis dataKey="area" tick={{ fontSize: 11, fill: "#667085" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="score" stroke="#2A4AA8" fill="#2A4AA8" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 rounded-lg bg-[#BFF5D9]/50 px-3 py-2 text-center text-xs font-medium text-[#0A6B0A]">
            Current average: 84.5 — on track to pass
          </div>
        </div>
      </div>

      {/* Recent submissions */}
      <div className="mt-6 rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
          <h3 className="text-sm font-semibold text-[#1D2433]">Recent Submissions</h3>
          <Link href="/student/tracking" className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">
            Track latest <ChevronRight size={14} />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                <th className="px-6 py-3">Submission</th>
                <th className="px-4 py-3">Skill Area</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">AI Model</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {studentSubmissions.map((s, i) => (
                <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                  <td className="px-6 py-3.5">
                    <div className="font-mono text-xs text-[#667085]">{s.id}</div>
                    <div className="font-medium text-[#1D2433]">{s.fileName}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="flex items-center gap-2 text-[#1D2433]">
                      <SkillIcon area={s.skillArea} size={15} /> {s.skillArea}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[#667085]">{s.submittedAt}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[#667085]">{s.model}</td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-[#1D2433]">
                    {s.finalScore ?? s.provisionalScore ?? "—"}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusChip status={s.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
