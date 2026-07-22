/** B4 Results & Feedback — score ring hero on mint card, rubric breakdown table,
 * evidence accordion, labeled AI feedback panel, competency bars, PDF button. */
import AppShell from "@/components/saras/AppShell";
import ScoreRing from "@/components/saras/ScoreRing";
import { wordResult } from "@/lib/mockData";
import { Check, ChevronDown, Download, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

export default function Results() {
  const [open, setOpen] = useState(true);
  const r = wordResult;

  return (
    <AppShell role="student" title="Results & Feedback">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Skill-area selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Skill Area:</span>
          <span className="rounded-full border border-[#2A4AA8] bg-[#2A4AA8] px-3 py-1.5 text-xs font-semibold text-white">
            Word Processing
          </span>
          <Link
            href="/student/results-database"
            className="rounded-full border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#667085] transition-colors hover:border-[#2A4AA8] hover:text-[#2A4AA8]">
            Database
          </Link>
          <span className="cursor-not-allowed rounded-full border border-[#E4E7EE] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#98A2B3]">
            Spreadsheet
          </span>
          <span className="cursor-not-allowed rounded-full border border-[#E4E7EE] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#98A2B3]">
            Programming
          </span>
        </div>

        {/* Hero */}
        <div className="flex flex-wrap items-center gap-8 rounded-lg border border-[#0A6B0A]/20 bg-[#BFF5D9]/40 p-8 shadow-sm">
          <ScoreRing score={r.finalScore} />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A6B0A] px-3 py-1 text-xs font-bold text-white">
              <Check size={12} /> {r.verdict} — Confirmed by {r.confirmedBy}
            </span>
            <h2 className="mt-3 text-2xl font-semibold text-[#1D2433]">
              Practical Revalida 2026 — Word Processing
            </h2>
            <p className="mt-1 text-sm text-[#667085]">
              {r.submission.fileName} · {r.submission.id} · Graded Jul 21, 2026 · 04:32 PM
            </p>
          </div>
          <button className="inline-flex items-center gap-2 rounded-lg border border-[#2A4AA8] bg-white px-4 py-2.5 text-sm font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5">
            <Download size={15} /> Download Report (PDF)
          </button>
        </div>

        {/* Rubric breakdown */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="border-b border-[#E4E7EE] px-6 py-4">
            <h3 className="text-sm font-semibold text-[#1D2433]">Rubric Breakdown</h3>
            <p className="text-xs text-[#667085]">Automated scores, AI assessment, and faculty adjustments per criterion</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">Criterion</th>
                  <th className="px-3 py-3">Weight</th>
                  <th className="px-3 py-3">Auto Score</th>
                  <th className="px-3 py-3">AI Assessment</th>
                  <th className="px-3 py-3">Faculty Adj.</th>
                  <th className="px-6 py-3">Final</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((row, i) => (
                  <tr
                    key={row.criterion}
                    className={row.adjustment !== 0 ? "bg-[#F5D000]/10" : i % 2 ? "bg-[#F6F7FB]/50" : ""}>
                    <td className="px-6 py-3.5 font-medium text-[#1D2433]">{row.criterion}</td>
                    <td className="px-3 py-3.5 font-mono text-[#667085]">{row.weight}%</td>
                    <td className="px-3 py-3.5 font-mono text-[#1D2433]">{row.auto}</td>
                    <td className="max-w-64 px-3 py-3.5 text-xs text-[#667085]">{row.ai}</td>
                    <td className="px-3 py-3.5 font-mono">
                      {row.adjustment > 0 ? (
                        <span className="font-semibold text-[#0A6B0A]">+{row.adjustment}</span>
                      ) : (
                        <span className="text-[#667085]">0</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 font-mono font-bold text-[#1D2433]">{row.final}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#1D2433]/10 bg-[#F6F7FB] font-semibold">
                  <td className="px-6 py-3 text-[#1D2433]">Total</td>
                  <td className="px-3 py-3 font-mono text-[#667085]">100%</td>
                  <td className="px-3 py-3 font-mono text-[#1D2433]">84</td>
                  <td className="px-3 py-3" />
                  <td className="px-3 py-3 font-mono text-[#0A6B0A]">+3</td>
                  <td className="px-6 py-3 font-mono text-lg font-bold text-[#0A6B0A]">87</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Evidence accordion */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <button
            onClick={() => setOpen(!open)}
            className="flex w-full items-center justify-between px-6 py-4 text-left">
            <div>
              <h3 className="text-sm font-semibold text-[#1D2433]">Deterministic Check Evidence</h3>
              <p className="text-xs text-[#667085]">Objective checks executed by the DOCX parser</p>
            </div>
            <ChevronDown size={18} className={"text-[#667085] transition-transform " + (open ? "rotate-180" : "")} />
          </button>
          {open && (
            <ul className="space-y-1 border-t border-[#E4E7EE] px-6 py-4">
              {r.evidence.map(e => (
                <li key={e.label} className="flex items-center gap-3 rounded-lg px-3 py-2 font-mono text-xs odd:bg-[#F6F7FB]">
                  {e.pass ? (
                    <Check size={14} className="shrink-0 text-[#0A6B0A]" />
                  ) : (
                    <X size={14} className="shrink-0 text-[#D92D20]" />
                  )}
                  <span className={e.pass ? "text-[#1D2433]" : "text-[#D92D20]"}>{e.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* AI feedback */}
        <div className="rounded-lg border border-[#2A4AA8]/20 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[#2A4AA8]" />
            <h3 className="text-sm font-semibold text-[#1D2433]">Qualitative Feedback</h3>
            <span className="ml-auto rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2A4AA8]">
              AI-assisted feedback — reviewed and confirmed by faculty
            </span>
          </div>
          <blockquote className="mt-4 border-l-4 border-[#F5D000] bg-[#F6F7FB] p-4 text-sm leading-relaxed text-[#1D2433]">
            {r.aiFeedback}
          </blockquote>
          <p className="mt-3 text-xs text-[#667085]">
            Faculty note ({r.confirmedBy}): "Content accuracy merits full credit — figures were verified against the
            scenario sheet. Adjusted +3."
          </p>
        </div>

        {/* Competency bars */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Per-Skill Competency</h3>
          <p className="text-xs text-[#667085]">Confirmed scores across the four revalida skill areas</p>
          <div className="mt-4 space-y-3">
            {r.competencies.map(c => (
              <div key={c.area} className="flex items-center gap-4">
                <span className="w-36 shrink-0 text-sm font-medium text-[#1D2433]">{c.area}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E4E7EE]">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${c.score}%`,
                      backgroundColor: c.score >= 85 ? "#0A6B0A" : c.score >= 75 ? "#2A4AA8" : "#B45309",
                    }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-sm font-semibold text-[#1D2433]">{c.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

