import type { Submission } from "@/api/services";

export function submissionRows(data: unknown): Submission[] {
  const rows = Array.isArray(data) ? data : (data as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows)) throw new Error("Could not read submission records.");
  return rows;
}

export function uploadedFileFor(rows: Submission[], studentId: number, examId: number, skill: string) {
  return rows.find(
    row =>
      Number(row.student_id) === Number(studentId) &&
      Number(row.exam_id) === Number(examId) &&
      row.skill_area === skill &&
      row.files?.length
  );
}

export function watchWhileVisible(refresh: () => void, interval: number) {
  const update = () => {
    if (!document.hidden) refresh();
  };
  const timer = window.setInterval(update, interval);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", update);
  };
}

export function getDomainStatusInfo(sub: Submission | undefined, isReleased: boolean) {
  if (!sub) {
    return { status: "pending", label: "Pending" };
  }

  if (isReleased) {
    return { status: "confirmed", label: "Released" };
  }

  switch (sub.status.toLowerCase()) {
    case "queued":
      return { status: "queued", label: "Queued" };
    case "grading_failed":
      return { status: "failed", label: "Grading issue" };
    case "flagged":
      return { status: "flagged", label: "Needs review" };
    case "graded":
    case "confirmed":
      return { status: "graded", label: "Awaiting Release" };
    case "faculty_review":
    case "proctor_review":
    case "reviewing":
    case "ai_grading":
    case "checking":
    case "checked":
    case "processing":
    case "provisional":
      return { status: "reviewing", label: "In Review" };
    case "in_progress":
      return { status: "active", label: "In Progress" };
    default:
      return { status: "submitted", label: "Submitted" };
  }
}
