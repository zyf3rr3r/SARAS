import { useEffect, useState } from "react";
import { resultsApi, type StudentResultSummary } from "@/api/services";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export type ReleaseScope = { studentId: number; cycleId: number; examId: number };

export default function ReleaseDialog({ scope, close, released }: {
  scope: ReleaseScope;
  close: () => void;
  released?: () => void;
}) {
  const { studentId, cycleId, examId } = scope;
  const [summary, setSummary] = useState<StudentResultSummary>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setSummary(undefined);
    setError("");
    resultsApi.getStudentSummary(studentId, cycleId, examId).then(({ data }) => {
      if (!active) return;
      if (data.student_id !== studentId || data.exam_id !== examId || data.cycle_id !== cycleId) {
        setError("The result does not match the selected student and exam.");
        return;
      }
      setSummary(data);
    }).catch(() => {
      if (active) setError("Could not load the result. Close this window and try again.");
    });
    return () => { active = false; };
  }, [studentId, cycleId, examId]);

  const ready = summary?.release_revision && summary.is_complete && !summary.is_released &&
    summary.required_competencies.length === summary.competencies.length &&
    summary.competencies.length > 0 && summary.competencies.every(c => c.is_verified && c.score != null && c.max_score != null);

  async function confirm() {
    if (saving || !ready || !summary?.release_revision || error) return;
    setSaving(true);
    try {
      const result = await resultsApi.releaseResults(studentId, cycleId, examId, summary.release_revision);
      toast.success(result.data.message);
      close();
      released?.();
    } catch (err: any) {
      setError(err.response?.status === 409
        ? "This result changed. Reopen the preview to review the updated scores."
        : "Could not verify release. Reopen the preview to check the current result.");
      setSaving(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={open => { if (!open && !saving) close(); }}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Review results before release</AlertDialogTitle>
          <AlertDialogDescription>
            {summary ? summary.student_name + " · " + summary.school_year + " · Exam #" + examId : "Check all assigned competencies."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {!summary && !error && <p role="status">Loading scores…</p>}
        {summary && (
          <div className="space-y-3 text-sm">
            {summary.competencies.map(c => (
              <div key={c.key} className="border-b pb-2">
                <div className="flex justify-between gap-3 font-semibold">
                  <span>{c.name}</span>
                  <span>{c.score == null ? "Pending" : c.score + " / " + (c.max_score ?? "—")}</span>
                </div>
                {c.feedback && <p className="whitespace-pre-wrap break-words text-slate-600">{c.feedback}</p>}
              </div>
            ))}
            <p>{summary.is_released ? "This result has already been released."
              : ready ? "The student will see these scores and feedback and can download the official PDF. Released scores are locked."
              : "Release is unavailable. Check all required confirmations and your release permissions."}</p>
            {summary.blockers.map((b, i) => <p key={i}>{b.message}</p>)}
          </div>
        )}
        {error && <p className="text-red-800" role="alert">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
          <button type="button" disabled={!ready || saving || !!error} onClick={confirm}
            className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {saving ? "Releasing…" : "Confirm release"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
