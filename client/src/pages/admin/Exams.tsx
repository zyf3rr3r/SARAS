/** D1 Exam Management — exam cards with schedule, examinees, evaluators, tasks,
 * publish/close toggles, and a Create Examination wizard modal (4 steps). */
import AppShell from "@/components/saras/AppShell";
import { exams } from "@/lib/mockData";
import { CalendarDays, Plus, Users, UserCheck, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const statusStyle: Record<string, string> = {
  Published: "bg-[#BFF5D9] text-[#0A6B0A]",
  Draft: "bg-gray-100 text-gray-600",
  Closed: "bg-red-50 text-[#D92D20]",
};

const wizardSteps = ["Details", "Tasks per Skill Area", "Rubrics", "Schedule & Publish"];

export default function ExamManagement() {
  const [wizard, setWizard] = useState(false);
  const [step, setStep] = useState(0);

  return (
    <AppShell role="admin" title="Exam Management">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-[#1D2433]">Revalida Examinations</h2>
          <p className="text-sm text-[#667085]">Create, publish, and manage practical examination batches</p>
        </div>
        <button
          onClick={() => {
            setStep(0);
            setWizard(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576]">
          <Plus size={16} /> Create Examination
        </button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {exams.map(e => (
          <div key={e.code} className="flex flex-col rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
            <div className="border-b border-[#E4E7EE] px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#667085]">{e.code}</span>
                <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-semibold " + statusStyle[e.status]}>
                  {e.status}
                </span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-[#1D2433]">{e.title}</h3>
            </div>
            <div className="flex-1 space-y-2.5 px-5 py-4 text-sm">
              <div className="flex items-center gap-2.5 text-[#667085]">
                <CalendarDays size={15} className="text-[#2A4AA8]" /> {e.schedule}
              </div>
              <div className="flex items-center gap-2.5 text-[#667085]">
                <Users size={15} className="text-[#2A4AA8]" /> {e.examinees} enrolled examinees
              </div>
              <div className="flex items-center gap-2.5 text-[#667085]">
                <UserCheck size={15} className="text-[#2A4AA8]" /> {e.evaluators} assigned evaluators
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  ["Word", e.tasks.word],
                  ["Sheet", e.tasks.sheet],
                  ["Code", e.tasks.prog],
                  ["DB", e.tasks.db],
                ].map(([label, n]) => (
                  <span key={label as string} className="rounded-full bg-[#F6F7FB] border border-[#E4E7EE] px-2.5 py-0.5 text-[11px] font-medium text-[#1D2433]">
                    {label}: {n} task{(n as number) > 1 ? "s" : ""}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[#E4E7EE] px-5 py-3">
              <span className="text-xs text-[#667085]">{e.status === "Published" ? "Accepting submissions" : e.status === "Draft" ? "Not yet visible to students" : "Archived"}</span>
              <button
                onClick={() =>
                  toast.info(
                    e.status === "Published" ? `${e.code} closed to submissions` : `${e.code} published`,
                  )
                }
                className={
                  "rounded-lg px-3 py-1.5 text-xs font-semibold " +
                  (e.status === "Published"
                    ? "border border-[#D92D20] text-[#D92D20] hover:bg-red-50"
                    : "bg-[#2A4AA8] text-white hover:bg-[#1E3576]")
                }>
                {e.status === "Published" ? "Close" : "Publish"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create wizard modal */}
      {wizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
              <h3 className="text-lg font-semibold text-[#1D2433]">Create Examination</h3>
              <button onClick={() => setWizard(false)} className="rounded p-1.5 text-[#667085] hover:bg-[#F6F7FB]">
                <X size={16} />
              </button>
            </div>
            {/* Stepper */}
            <div className="flex items-center gap-2 px-6 pt-5">
              {wizardSteps.map((s, i) => (
                <div key={s} className="flex flex-1 flex-col gap-1.5">
                  <div className={"h-1.5 rounded-full " + (i <= step ? "bg-[#2A4AA8]" : "bg-[#E4E7EE]")} />
                  <span className={"text-[10px] font-medium " + (i <= step ? "text-[#2A4AA8]" : "text-[#667085]")}>
                    {s}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-6 py-5">
              {step === 0 && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1D2433]">Examination Title</label>
                    <input
                      defaultValue="Practical Revalida 2027 — Midyear"
                      className="h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1D2433]">Target Sections</label>
                    <input
                      defaultValue="BSIT 4-A, BSIT 4-B, BSIT 4-C"
                      className="h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    />
                  </div>
                </div>
              )}
              {step === 1 && (
                <p className="rounded-lg bg-[#F6F7FB] p-4 text-sm text-[#667085]">
                  Assign one or more tasks per skill area (Word, Spreadsheet, Programming, Database). Each task carries
                  its own instructions, resources, and attempt limits.
                </p>
              )}
              {step === 2 && (
                <p className="rounded-lg bg-[#F6F7FB] p-4 text-sm text-[#667085]">
                  Attach rubrics per task — deterministic criteria route to Judge0/parsers, AI-assisted criteria route
                  to the selected Ollama model, and manual criteria go straight to faculty.
                </p>
              )}
              {step === 3 && (
                <p className="rounded-lg bg-[#F6F7FB] p-4 text-sm text-[#667085]">
                  Set the examination window and publish. Students in the target sections will see the exam in their
                  portal immediately after publishing.
                </p>
              )}
            </div>
            <div className="flex justify-between border-t border-[#E4E7EE] px-6 py-4">
              <button
                onClick={() => (step === 0 ? setWizard(false) : setStep(step - 1))}
                className="rounded-lg border border-[#E4E7EE] px-4 py-2 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">
                {step === 0 ? "Cancel" : "Back"}
              </button>
              <button
                onClick={() => {
                  if (step < 3) setStep(step + 1);
                  else {
                    setWizard(false);
                    toast.success("Examination created", { description: "REV-2027-MY saved as draft." });
                  }
                }}
                className="rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]">
                {step < 3 ? "Next" : "Create Examination"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
