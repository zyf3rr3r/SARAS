/** B3 Submission Tracking — 7-step vertical pipeline stepper matching the SARAS grading flow.
 * Completed=green, current=blue (animated), pending=gray, final=locked. */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { pipelineSteps, reviewDetail } from "@/lib/mockData";
import { Check, Cpu, Info, Lock, Loader2 } from "lucide-react";
import { Link } from "wouter";

const CURRENT = 5; // index of "Faculty Review" (0-based); steps before are complete

export default function SubmissionTracking() {
  const sub = reviewDetail.submission;

  return (
    <AppShell role="student" title="Submission Tracking">
      <div className="mx-auto max-w-3xl">
        {/* Submission summary */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E7EE] bg-white px-6 py-4 shadow-sm">
          <div>
            <div className="font-mono text-xs text-[#667085]">{sub.id}</div>
            <div className="text-base font-semibold text-[#1D2433]">{sub.fileName}</div>
            <div className="text-xs text-[#667085]">
              {sub.skillArea} · Submitted {sub.submittedAt}
            </div>
          </div>
          <StatusChip status="Faculty Review" />
        </div>

        <div className="mb-6 flex items-start gap-2 rounded-lg border border-[#B45309]/20 bg-amber-50 p-4 text-sm text-[#B45309]">
          <Info size={16} className="mt-0.5 shrink-0" />
          Provisional scores are AI-assisted and become official only after faculty confirmation.
        </div>

        {/* Pipeline stepper */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <h3 className="mb-6 text-sm font-semibold text-[#1D2433]">Grading Pipeline Progress</h3>
          <ol className="relative">
            {pipelineSteps.map((step, i) => {
              const done = i < CURRENT;
              const current = i === CURRENT;
              const last = i === pipelineSteps.length - 1;
              return (
                <li key={step.key} className="relative flex gap-4 pb-8 last:pb-0">
                  {!last && (
                    <span
                      className={
                        "absolute left-[15px] top-8 h-[calc(100%-16px)] w-0.5 " +
                        (done ? "bg-[#0A6B0A]" : "bg-[#E4E7EE]")
                      }
                    />
                  )}
                  <div
                    className={
                      "z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 " +
                      (done
                        ? "border-[#0A6B0A] bg-[#0A6B0A] text-white"
                        : current
                          ? "border-[#2A4AA8] bg-[#2A4AA8] text-white"
                          : "border-[#E4E7EE] bg-white text-[#667085]")
                    }>
                    {done ? (
                      <Check size={15} />
                    ) : current ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : last ? (
                      <Lock size={13} />
                    ) : (
                      <span className="text-xs font-semibold">{i + 1}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          "text-sm font-semibold " +
                          (done ? "text-[#0A6B0A]" : current ? "text-[#2A4AA8]" : "text-[#667085]")
                        }>
                        {step.label}
                      </span>
                      {step.key === "ai" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#2A4AA8]">
                          <Cpu size={10} /> Qwen2.5-Coder via Ollama
                        </span>
                      )}
                      {step.key === "provisional" && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#B45309] border border-amber-200">
                          78/100 provisional
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#667085]">{step.desc}</p>
                    {step.key === "deterministic" && (
                      <ul className="mt-2 space-y-1 rounded-lg bg-[#F6F7FB] p-3 font-mono text-[11px]">
                        <li className="text-[#0A6B0A]">✓ Compilation successful (javac 21)</li>
                        <li className="text-[#0A6B0A]">✓ Executed within 2.0 s time limit</li>
                        <li className="text-[#0A6B0A]">✓ Test cases passed 4/5</li>
                        <li className="text-[#D92D20]">✗ Test case 4 — bulk restock ordering: FAIL</li>
                      </ul>
                    )}
                    {step.time && <div className="mt-1 text-[11px] text-[#667085]/80">{step.time}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-6 flex justify-between">
          <Link
            href="/student"
            className="rounded-lg border border-[#E4E7EE] bg-white px-4 py-2.5 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">
            Back to Dashboard
          </Link>
          <Link
            href="/student/results"
            className="rounded-lg bg-[#2A4AA8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576]">
            View a Graded Result →
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
