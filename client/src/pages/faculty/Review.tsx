/** C2 Review & Confirmation — 3-column: file preview (blind review) | evidence + AI
 * criterion overrides | sticky summary with Confirm / Flag / Return. */
import AppShell from "@/components/saras/AppShell";
import { reviewDetail } from "@/lib/mockData";
import { Check, Eye, EyeOff, Flag, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

export default function ReviewScreen() {
  const [, navigate] = useLocation();
  const d = reviewDetail;
  const [revealed, setRevealed] = useState(false);
  const [tab, setTab] = useState<"rendered" | "raw">("rendered");
  const [overrides, setOverrides] = useState<number[]>(d.aiCriteria.map(c => c.aiScore));
  const [comment, setComment] = useState("");

  const aiTotal = d.aiCriteria.reduce((a, c) => a + c.aiScore, 0);
  const adjustedTotal = useMemo(
    () => d.deterministicScore + overrides.reduce((a, v) => a + v, 0),
    [overrides, d.deterministicScore],
  );
  const delta = adjustedTotal - d.provisionalTotal;

  const confirm = () => {
    toast.success(`Final score ${adjustedTotal}/100 confirmed for ${d.submission.id}`, {
      description: "The student will be notified and the audit log updated.",
    });
    setTimeout(() => navigate("/faculty"), 1200);
  };

  return (
    <AppShell role="faculty" title="Review & Confirmation">
      {/* Submission header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E7EE] bg-white px-6 py-4 shadow-sm">
        <div>
          <div className="font-mono text-xs text-[#667085]">{d.submission.id} · Programming · Qwen2.5-Coder</div>
          <div className="text-base font-semibold text-[#1D2433]">{d.submission.fileName}</div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-[#667085]">Examinee:</span>
          <span className="font-medium text-[#1D2433]">
            {revealed ? `${d.submission.student} (${d.submission.studentId})` : "•••••••• (blind review)"}
          </span>
          <button
            onClick={() => setRevealed(!revealed)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EE] px-3 py-1.5 text-xs font-medium text-[#667085] hover:bg-[#F6F7FB]">
            {revealed ? <EyeOff size={13} /> : <Eye size={13} />} {revealed ? "Hide identity" : "Reveal identity"}
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[40fr_35fr_25fr]">
        {/* LEFT: preview */}
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="flex items-center gap-1 border-b border-[#E4E7EE] px-4 py-2.5">
            <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-[#667085]">Submission Preview</span>
            {(["rendered", "raw"] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={
                  "rounded-md px-3 py-1 text-xs font-medium capitalize " +
                  (tab === t ? "bg-[#2A4AA8] text-white" : "text-[#667085] hover:bg-[#F6F7FB]")
                }>
                {t}
              </button>
            ))}
          </div>
          <div className="max-h-[560px] overflow-auto p-4">
            <pre className="rounded-lg bg-[#1D2433] p-4 font-mono text-[11.5px] leading-relaxed text-[#BFF5D9]">
              <code>{tab === "rendered" ? d.codeSnippet : "// QueueManager.java — raw source\n" + d.codeSnippet}</code>
            </pre>
            <p className="mt-2 text-[11px] text-[#667085]">
              QueueManager.java · 1 of 4 files · extracted from {d.submission.fileName}
            </p>
          </div>
        </div>

        {/* CENTER: evidence + AI overrides */}
        <div className="space-y-5">
          <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
            <div className="border-b border-[#E4E7EE] px-5 py-3">
              <h3 className="text-sm font-semibold text-[#1D2433]">Deterministic Evidence — Judge0</h3>
              <p className="text-xs text-[#667085]">{d.deterministicScore}/55 points earned</p>
            </div>
            <ul className="space-y-0.5 px-5 py-3">
              {d.deterministic.map(e => (
                <li key={e.label} className="flex items-center gap-2.5 rounded px-2 py-1.5 font-mono text-[11px] odd:bg-[#F6F7FB]">
                  {e.pass ? (
                    <Check size={13} className="shrink-0 text-[#0A6B0A]" />
                  ) : (
                    <X size={13} className="shrink-0 text-[#D92D20]" />
                  )}
                  <span className={e.pass ? "text-[#1D2433]" : "text-[#D92D20]"}>{e.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
            <div className="border-b border-[#E4E7EE] px-5 py-3">
              <h3 className="text-sm font-semibold text-[#1D2433]">AI Rubric Assessment — Qwen2.5-Coder</h3>
              <p className="text-xs text-[#667085]">Adjust any criterion score before confirming</p>
            </div>
            <div className="space-y-4 px-5 py-4">
              {d.aiCriteria.map((c, i) => (
                <div key={c.name} className="rounded-lg border border-[#E4E7EE] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1D2433]">{c.name}</span>
                    <span className="rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#2A4AA8]">
                      confidence {c.confidence}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">"{c.justification}"</p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-xs text-[#667085]">
                      AI score: <span className="font-mono font-semibold text-[#1D2433]">{c.aiScore}</span>/{c.max}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                      <span className="text-xs text-[#667085]">Override:</span>
                      <input
                        type="number"
                        min={0}
                        max={c.max}
                        value={overrides[i]}
                        onChange={e =>
                          setOverrides(o => o.map((v, j) => (j === i ? Math.min(c.max, Math.max(0, +e.target.value)) : v)))
                        }
                        className="h-8 w-16 rounded-lg border border-[#E4E7EE] px-2 text-center font-mono text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                      />
                      <button
                        onClick={() => setOverrides(o => o.map((v, j) => (j === i ? c.aiScore : v)))}
                        title="Reset to AI score"
                        className="rounded p-1.5 text-[#667085] hover:bg-[#F6F7FB]">
                        <RotateCcw size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: sticky summary */}
        <div className="space-y-4 self-start xl:sticky xl:top-20">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Final Score Summary</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#667085]">Deterministic (Judge0)</span>
                <span className="font-mono font-medium text-[#1D2433]">{d.deterministicScore}/55</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">AI-assisted (original)</span>
                <span className="font-mono font-medium text-[#1D2433]">{aiTotal}/45</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-[#E4E7EE] pt-2">
                <span className="text-[#667085]">Provisional total</span>
                <span className="font-mono font-medium text-[#B45309]">{d.provisionalTotal}/100</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F6F7FB] px-3 py-2.5">
                <span className="font-medium text-[#1D2433]">Adjusted total</span>
                <span className="font-mono text-2xl font-bold text-[#2A4AA8]">{adjustedTotal}</span>
              </div>
              <p className="text-[11px] text-[#667085]">
                Your adjustments: <span className={"font-mono font-semibold " + (delta >= 0 ? "text-[#0A6B0A]" : "text-[#D92D20]")}>{delta >= 0 ? "+" + delta : delta}</span>{" "}
                from the AI provisional score.
              </p>
            </div>
            <label className="mt-4 block text-xs font-medium text-[#1D2433]">Faculty comment (visible to student)</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={3}
              placeholder="e.g. Solid queue implementation; review FIFO ordering in the restock routine."
              className="mt-1.5 w-full rounded-lg border border-[#E4E7EE] p-2.5 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
            />
            <button
              onClick={confirm}
              className="mt-3 w-full rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576]">
              Confirm Final Score
            </button>
            <button
              onClick={() => toast.warning("Submission flagged for second review", { description: d.submission.id + " routed to the review committee." })}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[#D92D20] py-2.5 text-sm font-semibold text-[#D92D20] hover:bg-red-50">
              <Flag size={14} /> Flag for Second Review
            </button>
            <Link
              href="/faculty"
              className="mt-2 block w-full rounded-lg border border-[#E4E7EE] py-2.5 text-center text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">
              Return to Queue
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

