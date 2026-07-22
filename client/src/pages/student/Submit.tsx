/** B2 Submission Portal — 4 tabs (DOCX|XLSX|Code/ZIP|SQL/DB), dropzone, task brief
 * with rubric, integrity checkbox, confirmation modal → tracking. */
import AppShell from "@/components/saras/AppShell";
import { wordRubric, programmingRubric } from "@/lib/mockData";
import { CheckCircle2, CloudUpload, FileText, Table2, Code2, Database, Info, X } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

const tabs = [
  {
    key: "DOCX",
    icon: FileText,
    accept: ".docx",
    max: "20 MB",
    task: "Business Letter Formatting",
    file: "FERRER_Revalida_WordTask.docx",
    rubric: wordRubric,
    instructions:
      "Compose a formal business letter responding to the supplied client scenario. Apply standard business-letter structure, 1\" margins, Times New Roman 12pt, and include a header, footer, and enclosure notation.",
  },
  {
    key: "XLSX",
    icon: Table2,
    accept: ".xlsx",
    max: "20 MB",
    task: "Sales Summary Workbook",
    file: "FERRER_Revalida_SalesSummary.xlsx",
    rubric: wordRubric,
    instructions:
      "Build a quarterly sales summary workbook with SUMIF/VLOOKUP formulas, a pivot table, conditional formatting on targets, and a summary chart on a separate sheet.",
  },
  {
    key: "Code/ZIP",
    icon: Code2,
    accept: ".zip, .java, .py, .c",
    max: "50 MB",
    task: "Inventory Queue System (Java)",
    file: "FERRER_Revalida_InventoryQueue.zip",
    rubric: programmingRubric,
    instructions:
      "Implement an inventory queue system in Java supporting enqueue, dequeue, overflow handling, and file persistence. Include a README and ensure the project compiles with javac 21.",
  },
  {
    key: "SQL/DB",
    icon: Database,
    accept: ".sql, .db",
    max: "30 MB",
    task: "Enrollment Schema & Queries",
    file: "FERRER_Revalida_DBTask.sql",
    rubric: programmingRubric,
    instructions:
      "Design a normalized enrollment schema (3NF) with constraints, then write the five required queries: joins, aggregation, subquery, view creation, and a stored procedure.",
  },
];

export default function SubmissionPortal() {
  const [, navigate] = useLocation();
  const [active, setActive] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState(false);
  const tab = tabs[active];

  return (
    <AppShell role="student" title="Submission Portal">
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t, i) => (
          <button
            key={t.key}
            onClick={() => {
              setActive(i);
              setUploaded(false);
              setAgreed(false);
            }}
            className={
              "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors " +
              (i === active
                ? "border-[#2A4AA8] bg-[#2A4AA8] text-white shadow-sm"
                : "border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40 hover:text-[#1D2433]")
            }>
            <t.icon size={16} /> {t.key}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Dropzone area */}
        <div className="lg:col-span-2 space-y-4">
          <div
            onClick={() => setUploaded(true)}
            className={
              "flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed bg-white p-10 text-center transition-colors " +
              (uploaded ? "border-[#0A6B0A]/40 bg-[#BFF5D9]/20" : "border-[#2A4AA8]/30 hover:border-[#2A4AA8]")
            }>
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2A4AA8]/10">
              <CloudUpload className="h-7 w-7 text-[#2A4AA8]" />
            </div>
            <p className="mt-4 text-base font-semibold text-[#1D2433]">
              Drop your {tab.key} file here or <span className="text-[#2A4AA8] underline">browse</span>
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              Accepted: {tab.accept} · Maximum size: {tab.max} · One file per attempt
            </p>
            {!uploaded && <p className="mt-4 text-xs text-[#667085]">(Prototype: click anywhere in this area to simulate an upload)</p>}
          </div>

          {uploaded && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <tab.icon size={18} className="text-[#2A4AA8]" />
                  <div>
                    <div className="font-mono text-sm font-medium text-[#1D2433]">{tab.file}</div>
                    <div className="text-xs text-[#667085]">3.2 MB · uploaded just now</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#BFF5D9] px-2.5 py-0.5 text-xs font-medium text-[#0A6B0A]">
                    <CheckCircle2 size={12} /> Parsed successfully
                  </span>
                  <button onClick={() => setUploaded(false)} className="rounded p-1 text-[#667085] hover:bg-[#F6F7FB]">
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E7EE]">
                <div className="h-full w-full rounded-full bg-[#2A4AA8]" />
              </div>
            </div>
          )}

          {/* Integrity + submit */}
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <label className="flex items-start gap-3 text-sm text-[#1D2433]">
              <input
                type="checkbox"
                checked={agreed}
                onChange={e => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#2A4AA8]"
              />
              <span>
                I certify that this output is my own original work, completed under revalida examination conditions,
                and I accept the SMCC academic integrity policy.
              </span>
            </label>
            <button
              disabled={!uploaded || !agreed}
              onClick={() => setModal(true)}
              className="mt-4 w-full rounded-lg border-b-4 border-[#F5D000] bg-[#2A4AA8] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40">
              Submit for Assessment
            </button>
          </div>
        </div>

        {/* Task brief */}
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-base font-semibold text-[#1D2433]">Task Brief</h3>
            <p className="mt-0.5 text-sm font-medium text-[#2A4AA8]">{tab.task}</p>
            <p className="mt-3 text-sm leading-relaxed text-[#667085]">{tab.instructions}</p>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-[#F6F7FB] px-3 py-2 text-xs">
              <span className="text-[#667085]">Due in</span>
              <span className="font-mono font-semibold text-[#B45309]">2d 14h 22m</span>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-[#F6F7FB] px-3 py-2 text-xs">
              <span className="text-[#667085]">Attempt</span>
              <span className="font-semibold text-[#1D2433]">1 of 2</span>
            </div>
          </div>
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Grading Rubric</h3>
            <p className="text-xs text-[#667085]">How this task will be evaluated</p>
            <ul className="mt-3 space-y-2.5">
              {tab.rubric.map(c => (
                <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium text-[#1D2433]">{c.name}</div>
                    <div className="text-[11px] text-[#667085]">
                      {c.evalType}
                      {c.model ? ` · ${c.model}` : c.engine ? ` · ${c.engine}` : ""}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#2A4AA8]">
                    {c.weight}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Confirmation modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-lg font-semibold text-[#1D2433]">Confirm Submission</h3>
            <p className="mt-1 text-sm text-[#667085]">
              Please verify the details below. Once submitted, this attempt enters the automated grading pipeline.
            </p>
            <div className="mt-4 space-y-2 rounded-lg bg-[#F6F7FB] p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#667085]">File</span>
                <span className="font-mono text-xs font-medium text-[#1D2433]">{tab.file}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Task</span>
                <span className="font-medium text-[#1D2433]">{tab.task}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Skill Area</span>
                <span className="font-medium text-[#1D2433]">{tab.key}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Integrity Declaration</span>
                <span className="font-medium text-[#0A6B0A]">Accepted ✓</span>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#2A4AA8]/5 p-3 text-xs text-[#2A4AA8]">
              <Info size={14} className="mt-0.5 shrink-0" />
              Provisional scores are AI-assisted and become official only after faculty confirmation.
            </div>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setModal(false)}
                className="flex-1 rounded-lg border border-[#E4E7EE] py-2.5 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">
                Cancel
              </button>
              <button
                onClick={() => navigate("/student/tracking")}
                className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576]">
                Confirm Submission
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
