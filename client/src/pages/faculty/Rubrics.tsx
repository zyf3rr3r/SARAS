/** C3 Rubric Configuration — builder with eval-type segmented control, weight steppers,
 * model dropdowns for AI criteria, live weight-total validation bar (must equal 100%). */
import AppShell from "@/components/saras/AppShell";
import { programmingRubric, type RubricCriterion } from "@/lib/mockData";
import { Eye, GripVertical, Plus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const skillTabs = ["Word Processing", "Spreadsheet", "Programming", "Database"];
const models = ["Llama 3.1", "Qwen3", "Qwen2.5-Coder"];
const evalTypes = ["Deterministic", "AI-assisted", "Manual"] as const;

export default function RubricConfig() {
  const [activeTab, setActiveTab] = useState("Programming");
  const [rows, setRows] = useState<RubricCriterion[]>(programmingRubric.map(r => ({ ...r })));

  const total = useMemo(() => rows.reduce((a, r) => a + r.weight, 0), [rows]);
  const balanced = total === 100;

  const update = (i: number, patch: Partial<RubricCriterion>) =>
    setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <AppShell role="faculty" title="Rubric Configuration">
      {/* Exam selector + tabs */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <select className="h-10 rounded-lg border border-[#E4E7EE] bg-white px-3 text-sm font-medium text-[#1D2433] outline-none focus:border-[#2A4AA8]">
          <option>Practical Revalida 2026 — Midyear (REV-2026-MY)</option>
          <option>Practical Revalida 2026 — Finals (REV-2026-FN)</option>
        </select>
        <div className="flex flex-wrap gap-1 rounded-lg bg-white p-1 border border-[#E4E7EE]">
          {skillTabs.map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={
                "rounded-md px-3.5 py-2 text-sm font-medium whitespace-nowrap " +
                (t === activeTab ? "bg-[#2A4AA8] text-white" : "text-[#667085] hover:text-[#1D2433]")
              }>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Builder */}
        <div className="xl:col-span-2 space-y-3">
          {rows.map((r, i) => (
            <div key={r.id} className="rounded-lg border border-[#E4E7EE] bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <GripVertical size={16} className="mt-2 shrink-0 cursor-grab text-[#667085]/50" />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={r.name}
                      onChange={e => update(i, { name: e.target.value })}
                      className="h-9 min-w-56 flex-1 rounded-lg border border-transparent px-2 text-sm font-semibold text-[#1D2433] hover:border-[#E4E7EE] focus:border-[#2A4AA8] focus:outline-none"
                    />
                    <div className="flex rounded-lg border border-[#E4E7EE] p-0.5">
                      {evalTypes.map(t => (
                        <button
                          key={t}
                          onClick={() => update(i, { evalType: t })}
                          className={
                            "rounded-md px-2.5 py-1 text-[11px] font-semibold " +
                            (r.evalType === t
                              ? t === "Deterministic"
                                ? "bg-[#0A6B0A] text-white"
                                : t === "AI-assisted"
                                  ? "bg-[#2A4AA8] text-white"
                                  : "bg-[#667085] text-white"
                              : "text-[#667085]")
                          }>
                          {t}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}
                      className="rounded p-1.5 text-[#667085] hover:bg-red-50 hover:text-[#D92D20]">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    value={r.description}
                    onChange={e => update(i, { description: e.target.value })}
                    className="h-8 w-full rounded-lg border border-transparent px-2 text-xs text-[#667085] hover:border-[#E4E7EE] focus:border-[#2A4AA8] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="flex items-center gap-2 text-[#667085]">
                      Weight
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={r.weight}
                        onChange={e => update(i, { weight: Math.max(0, Math.min(100, +e.target.value)) })}
                        className="h-8 w-16 rounded-lg border border-[#E4E7EE] px-2 text-center font-mono text-sm focus:border-[#2A4AA8] focus:outline-none"
                      />
                      %
                    </label>
                    <label className="flex items-center gap-2 text-[#667085]">
                      Max points
                      <input
                        type="number"
                        value={r.maxPoints}
                        onChange={e => update(i, { maxPoints: +e.target.value })}
                        className="h-8 w-16 rounded-lg border border-[#E4E7EE] px-2 text-center font-mono text-sm focus:border-[#2A4AA8] focus:outline-none"
                      />
                    </label>
                    {r.evalType === "AI-assisted" && (
                      <label className="flex items-center gap-2 text-[#667085]">
                        Model
                        <select
                          value={r.model ?? models[2]}
                          onChange={e => update(i, { model: e.target.value })}
                          className="h-8 rounded-lg border border-[#E4E7EE] bg-white px-2 font-mono text-xs focus:border-[#2A4AA8] focus:outline-none">
                          {models.map(m => (
                            <option key={m}>{m}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    {r.evalType === "Deterministic" && (
                      <span className="rounded-full bg-[#BFF5D9] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#0A6B0A]">
                        Engine: {r.engine ?? "Judge0"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          <button
            onClick={() =>
              setRows(rs => [
                ...rs,
                {
                  id: "PR-" + (rs.length + 1),
                  name: "New Criterion",
                  description: "Describe what this criterion evaluates.",
                  weight: 0,
                  maxPoints: 10,
                  evalType: "Manual",
                },
              ])
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#E4E7EE] bg-white/50 py-3 text-sm font-medium text-[#667085] hover:border-[#2A4AA8]/40 hover:text-[#2A4AA8]">
            <Plus size={15} /> Add Criterion
          </button>
        </div>

        {/* Preview panel */}
        <div className="space-y-4 self-start xl:sticky xl:top-20">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Rubric Preview — {activeTab}</h3>
            <p className="text-xs text-[#667085]">As evaluators and students will see it</p>
            <ul className="mt-3 space-y-2">
              {rows.map(r => (
                <li key={r.id} className="flex items-center justify-between rounded-lg bg-[#F6F7FB] px-3 py-2.5 text-sm">
                  <div>
                    <div className="font-medium text-[#1D2433]">{r.name}</div>
                    <div className="text-[10px] text-[#667085]">
                      {r.evalType}
                      {r.evalType === "AI-assisted" && r.model ? ` · ${r.model}` : ""}
                      {r.evalType === "Deterministic" ? ` · ${r.engine ?? "Judge0"}` : ""}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#2A4AA8]">{r.weight}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Sticky validation footer */}
      <div className="sticky bottom-4 mt-6 flex flex-wrap items-center gap-4 rounded-lg border border-[#E4E7EE] bg-white px-6 py-4 shadow-lg">
        <div className="min-w-48 flex-1">
          <div className="mb-1.5 flex justify-between text-xs">
            <span className={"font-semibold " + (balanced ? "text-[#0A6B0A]" : "text-[#D92D20]")}>
              {balanced ? "Weights balanced ✓" : `Total weight ${total}% — must equal 100%`}
            </span>
            <span className="font-mono font-bold text-[#1D2433]">{total}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E4E7EE]">
            <div
              className={"h-full rounded-full transition-all " + (balanced ? "bg-[#0A6B0A]" : total > 100 ? "bg-[#D92D20]" : "bg-[#B45309]")}
              style={{ width: Math.min(100, total) + "%" }}
            />
          </div>
        </div>
        <button className="inline-flex items-center gap-2 rounded-lg border border-[#2A4AA8] px-4 py-2.5 text-sm font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5">
          <Eye size={15} /> Preview as Evaluator
        </button>
        <button
          disabled={!balanced}
          onClick={() => toast.success("Rubric saved", { description: activeTab + " rubric for REV-2026-MY updated." })}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40">
          <Save size={15} /> Save Rubric
        </button>
      </div>
    </AppShell>
  );
}
