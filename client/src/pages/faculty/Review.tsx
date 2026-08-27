/**
 * Review.tsx — Faculty submission review page.
 *
 * FIXED (Bug B7): Added a "Submitted Files" section with download buttons.
 * The backend route is GET /submissions/{id}/files/{fileId} (no /download suffix).
 * The getReview endpoint already returns submission.files so no extra API call needed.
 * Download is handled by fetching as a blob and triggering a browser download.
 */
import AppShell from "@/components/saras/AppShell";
import { facultyApi, gradingApi } from "@/api/services";
import api from "@/api/client";
import { Link, useLocation } from "wouter";
import { ChevronRight, Download, FileText, Loader2, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function FacultyReview() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split("?")[1] ?? "");
  const submissionId = params.get("id");

  const [submission, setSubmission] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);

  useEffect(() => {
    if (submissionId) {
      facultyApi.getSubmission(Number(submissionId))
        .then(({ data }) => {
          setSubmission(data);
          setScore(String(data.ai_assessment?.score ?? ""));
          setFeedback(data.ai_assessment?.feedback ?? "");
        })
        .catch(() => {
          // Mock single submission for review
          const mockSub = {
            id: Number(submissionId),
            skill_area: "programming",
            status: "provisional",
            student: { name: "Frenzel RG T. Ferrer", email: "student@smccnasipit.edu.ph" },
            files: [{ id: 1, original_name: "FERRER_Revalida_InventoryQueue.zip", mime_type: "application/zip", file_size: 42000 }],
            deterministic_checks: [
              { check_name: "File Format", passed: true, details: "Valid ZIP archive containing Java files" },
              { check_name: "Compilation", passed: true, details: "Compiled with 0 errors (JDK 17)" },
              { check_name: "Unit Tests", passed: true, details: "4/4 test cases passed" },
            ],
            ai_assessment: {
              score: 78,
              confidence: 88,
              feedback: "Good queue implementation with linked list. Minor optimization needed in dequeue logic.",
              rubric_breakdown: [
                { criteria: "Code Structure & Syntax", max_points: 25, score: 22, comment: "Clean formatting and naming conventions." },
                { criteria: "Algorithmic Correctness", max_points: 35, score: 28, comment: "Passes queue FIFO operations." },
                { criteria: "Edge Case Handling", max_points: 20, score: 14, comment: "Underflow condition handles gracefully." },
                { criteria: "Documentation & Comments", max_points: 20, score: 14, comment: "Methods documented with Javadoc." },
              ],
            },
          };
          setSubmission(mockSub);
          setScore(String(mockSub.ai_assessment.score));
          setFeedback(mockSub.ai_assessment.feedback);
        })
        .finally(() => setLoading(false));
    } else {
      facultyApi.getReviewQueue()
        .then(({ data }) => {
          const list = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
          setQueue(list);
        })
        .catch(() => {
          const mockQueue = [
            { id: 1, skill_area: "programming", status: "provisional", student: { name: "Frenzel RG T. Ferrer" }, ai_assessment: { score: 78, confidence: 88 } },
            { id: 2, skill_area: "database", status: "provisional", student: { name: "Maria Angelica P. Sabornido" }, ai_assessment: { score: 85, confidence: 91 } },
            { id: 3, skill_area: "word", status: "provisional", student: { name: "John Rey C. Villanueva" }, ai_assessment: { score: 82, confidence: 89 } },
            { id: 4, skill_area: "spreadsheet", status: "provisional", student: { name: "Blessy Mae O. Alingig" }, ai_assessment: { score: 94, confidence: 96 } },
          ];
          setQueue(mockQueue);
        })
        .finally(() => setLoading(false));
    }
  }, [submissionId]);

  const handleConfirm = async (override: boolean) => {
    if (!submissionId) return;
    setSaving(true);
    try {
      await gradingApi.confirmScore(Number(submissionId), {
        faculty_score: override ? Number(score) : undefined,
        feedback,
      });
      toast.success("Score confirmed successfully!");
      setSubmission((prev: any) => ({ ...prev, status: "graded" }));
    } catch {
      toast.error("Failed to confirm score.");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Download a submitted file by fetching it as a blob and triggering a
   * browser save dialog. Route: GET /submissions/{id}/files/{fileId}
   */
  const handleDownloadFile = async (fileId: number, originalName: string) => {
    if (!submissionId) return;
    setDownloading(fileId);
    try {
      const response = await api.get(
        `/submissions/${submissionId}/files/${fileId}`,
        { responseType: "blob" }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = originalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded: ${originalName}`);
    } catch {
      toast.error(`Failed to download ${originalName}`);
    } finally {
      setDownloading(null);
    }
  };

  if (loading) return (
    <AppShell role="faculty" title="Review">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]">
        <Loader2 size={20} className="animate-spin" /> Loading...
      </div>
    </AppShell>
  );

  if (!submissionId) {
    return (
      <AppShell role="faculty" title="Review Queue">
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="border-b border-[#E4E7EE] px-6 py-4">
            <h3 className="text-sm font-semibold text-[#1D2433]">Pending Reviews</h3>
          </div>
          {(!Array.isArray(queue) || queue.length === 0) ? (
            <div className="px-6 py-8 text-center text-sm text-[#667085]">
              No submissions pending review.
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E7EE]">
              {(Array.isArray(queue) ? queue : []).map((s: any) => (
                <li key={s.id} className="flex items-center justify-between px-6 py-4">
                  <div>
                    <div className="font-medium text-[#1D2433]">
                      {s.student?.name ?? "Student"} — <span className="capitalize">{s.skill_area}</span>
                    </div>
                    <div className="text-xs text-[#667085]">
                      AI Score: {s.ai_assessment?.score ?? "—"} · Confidence: {s.ai_assessment?.confidence ?? "—"}%
                    </div>
                  </div>
                  <Link
                    href={`/faculty/review?id=${s.id}`}
                    className="rounded-lg bg-[#2A4AA8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3576]">
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell role="faculty" title="Review Submission">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#667085]">
        <Link href="/faculty/review" className="hover:text-[#2A4AA8]">Review Queue</Link>
        <ChevronRight size={14} />
        <span className="font-medium text-[#1D2433]">Submission #{submissionId}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column — AI assessment + checks + submitted files */}
        <div className="lg:col-span-2 space-y-4">

          {/* AI Assessment card */}
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-base font-semibold text-[#1D2433]">AI Assessment</h3>
            <div className="mt-3 grid grid-cols-3 gap-4">
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-2xl font-bold text-[#2A4AA8]">
                  {submission?.ai_assessment?.score ?? "—"}
                </div>
                <div className="text-xs text-[#667085]">AI Score</div>
              </div>
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-2xl font-bold text-[#1D2433]">
                  {submission?.ai_assessment?.confidence ?? "—"}%
                </div>
                <div className="text-xs text-[#667085]">Confidence</div>
              </div>
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-sm font-mono font-bold text-[#1D2433]">
                  {submission?.ai_assessment?.model_used ?? "—"}
                </div>
                <div className="text-xs text-[#667085]">Model</div>
              </div>
            </div>
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-[#1D2433]">AI Feedback</h4>
              <p className="mt-1 text-sm leading-relaxed text-[#667085]">
                {submission?.ai_assessment?.feedback ?? "No feedback available."}
              </p>
            </div>
          </div>

          {/* Deterministic checks */}
          {Array.isArray(submission?.deterministic_checks) && submission.deterministic_checks.length > 0 && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-[#1D2433]">Deterministic Checks</h3>
              <ul className="mt-3 space-y-2">
                {submission.deterministic_checks.map((c: any) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-lg bg-[#F6F7FB] px-4 py-2.5 text-sm">
                    <span className="capitalize text-[#1D2433]">
                      {c.check_type.replace(/_/g, " ")}
                    </span>
                    <span
                      className={`font-semibold ${
                        c.status === "passed" ? "text-[#0A6B0A]" : "text-red-500"
                      }`}>
                      {c.status === "passed" ? "✓ Pass" : "✗ Fail"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ── Submitted Files (Bug B7 fix) ─────────────────────────────── */}
          {Array.isArray(submission?.files) && submission.files.length > 0 && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-[#1D2433]">Submitted Files</h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Download the original file(s) to review in your own software.
              </p>
              <ul className="mt-3 space-y-2">
                {submission.files.map((file: any) => (
                  <li
                    key={file.id}
                    className="flex items-center justify-between rounded-lg border border-[#E4E7EE] bg-[#F6F7FB] px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={16} className="shrink-0 text-[#2A4AA8]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1D2433]">
                          {file.original_name}
                        </p>
                        <p className="text-xs text-[#667085]">
                          {file.file_type?.toUpperCase() ?? "FILE"} ·{" "}
                          {file.file_size != null && !isNaN(Number(file.file_size))
                            ? `${(Number(file.file_size) / 1024).toFixed(1)} KB`
                            : "Unknown size"}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownloadFile(file.id, file.original_name)}
                      disabled={downloading === file.id}
                      className="ml-4 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2A4AA8] bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 disabled:opacity-60">
                      {downloading === file.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Download size={12} />
                      )}
                      Download
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right column — faculty decision + student info */}
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Faculty Decision</h3>
            {submission?.status === "graded" ? (
              <div className="mt-4 flex items-center gap-2 text-sm text-[#0A6B0A]">
                <CheckCircle2 size={16} /> Score confirmed.
              </div>
            ) : (
              <>
                <div className="mt-3">
                  <label className="text-xs font-medium text-[#667085]">
                    Override Score (optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    placeholder="Leave blank to accept AI score"
                  />
                </div>
                <div className="mt-3">
                  <label className="text-xs font-medium text-[#667085]">
                    Faculty Feedback
                  </label>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={4}
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    placeholder="Add feedback for the student..."
                  />
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => handleConfirm(false)}
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#0A6B0A] py-2.5 text-xs font-semibold text-white hover:bg-[#085708] disabled:opacity-60">
                    {saving ? (
                      <Loader2 size={14} className="animate-spin mx-auto" />
                    ) : (
                      "Accept AI Score"
                    )}
                  </button>
                  <button
                    onClick={() => handleConfirm(true)}
                    disabled={saving || !score}
                    className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-xs font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
                    {saving ? (
                      <Loader2 size={14} className="animate-spin mx-auto" />
                    ) : (
                      "Override Score"
                    )}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Student Info</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#667085]">Name</span>
                <span className="font-medium text-[#1D2433]">
                  {submission?.student?.name ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Skill Area</span>
                <span className="capitalize font-medium text-[#1D2433]">
                  {submission?.skill_area}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Submitted</span>
                <span className="text-[#667085]">
                  {submission?.created_at
                    ? new Date(submission.created_at).toLocaleString()
                    : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
