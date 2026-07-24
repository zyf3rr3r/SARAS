import AppShell from "@/components/saras/AppShell";
import { gradingApi, submissionsApi } from "@/api/services";
import { CheckCircle2, Clock, Loader2, AlertCircle, ChevronRight } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Link } from "wouter";
import toast from "react-hot-toast";

const PIPELINE_STEPS = [
  { key: "submitted",   label: "File Received",          desc: "File uploaded and queued for processing" },
  { key: "checking",    label: "Deterministic Checks",   desc: "Format, structure, and content validation" },
  { key: "checked",     label: "Checks Complete",        desc: "All automated checks finished" },
  { key: "ai_grading",  label: "AI Assessment",          desc: "LLM evaluating against rubric criteria" },
  { key: "provisional", label: "Provisional Score Ready", desc: "AI score generated, awaiting faculty review" },
  { key: "reviewing",   label: "Faculty Review",         desc: "Instructor reviewing AI assessment" },
  { key: "graded",      label: "Score Confirmed",        desc: "Final score confirmed by faculty" },
];

function stepIndex(status: string) {
  const idx = PIPELINE_STEPS.findIndex(s => s.key === status);
  return idx === -1 ? 0 : idx;
}

export default function TrackingPage() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split("?")[1] ?? "");
  const submissionId = params.get("id");

  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = async (id: string) => {
    try {
      const { data } = await gradingApi.getStatus(Number(id));
      setSubmission(data);
    } catch { toast.error("Failed to load submission status."); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (submissionId) {
      fetchStatus(submissionId);
      pollRef.current = setInterval(() => fetchStatus(submissionId), 5000);
    } else {
      submissionsApi.list().then(({ data }) => { setSubmissions(data as any[]); setLoading(false); }).catch(() => setLoading(false));
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [submissionId]);

  // Stop polling once graded
  useEffect(() => {
    if (submission?.status === "graded" && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [submission?.status]);

  if (loading) return (
    <AppShell role="student" title="Submission Tracking">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  if (!submissionId) {
    return (
      <AppShell role="student" title="Submission Tracking">
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="border-b border-[#E4E7EE] px-6 py-4"><h3 className="text-sm font-semibold text-[#1D2433]">All Submissions</h3></div>
          {submissions.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions yet.</div>
          ) : (
            <ul className="divide-y divide-[#E4E7EE]">
              {submissions.map((s: any) => (
                <li key={s.id} className="flex items-center justify-between px-6 py-4">
                  <div>
                    <div className="font-medium text-[#1D2433] capitalize">{s.skill_area} — #{s.id}</div>
                    <div className="text-xs text-[#667085]">{new Date(s.created_at).toLocaleString()}</div>
                  </div>
                  <Link href={`/student/tracking?id=${s.id}`} className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">Track <ChevronRight size={14} /></Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </AppShell>
    );
  }

  const currentStep = stepIndex(submission?.status ?? "submitted");

  return (
    <AppShell role="student" title="Submission Tracking">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#667085]">
        <Link href="/student/tracking" className="hover:text-[#2A4AA8]">All Submissions</Link>
        <ChevronRight size={14} />
        <span className="font-medium text-[#1D2433]">Submission #{submissionId}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          {PIPELINE_STEPS.map((step, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            const pending = i > currentStep;
            return (
              <div key={step.key} className={`flex items-start gap-4 rounded-lg border p-4 transition-colors ${active ? "border-[#2A4AA8] bg-[#2A4AA8]/5" : done ? "border-[#0A6B0A]/30 bg-[#BFF5D9]/20" : "border-[#E4E7EE] bg-white"}`}>
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${active ? "bg-[#2A4AA8] text-white" : done ? "bg-[#0A6B0A] text-white" : "bg-[#E4E7EE] text-[#667085]"}`}>
                  {done ? <CheckCircle2 size={16} /> : active ? <Loader2 size={16} className="animate-spin" /> : <Clock size={16} />}
                </div>
                <div className="flex-1">
                  <div className={`text-sm font-semibold ${active ? "text-[#2A4AA8]" : done ? "text-[#0A6B0A]" : "text-[#667085]"}`}>{step.label}</div>
                  <div className="text-xs text-[#667085]">{step.desc}</div>
                  {active && submission?.status === "ai_grading" && (
                    <div className="mt-2 text-xs text-[#2A4AA8]">AI model is evaluating your submission. This may take 1–2 minutes...</div>
                  )}
                </div>
                <div className="text-xs text-[#667085]">{done ? "Done" : active ? "In progress" : "Waiting"}</div>
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-base font-semibold text-[#1D2433]">Submission Details</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#667085]">ID</span><span className="font-mono text-[#1D2433]">#{submissionId}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Skill Area</span><span className="capitalize font-medium text-[#1D2433]">{submission?.status ? (submission as any).skill_area ?? "—" : "—"}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Status</span><span className="capitalize font-semibold text-[#2A4AA8]">{submission?.status?.replace("_", " ")}</span></div>
              {submission?.ai && <div className="flex justify-between"><span className="text-[#667085]">AI Score</span><span className="font-mono font-bold text-[#1D2433]">{submission.ai.score}</span></div>}
              {submission?.final_score?.final_score && <div className="flex justify-between"><span className="text-[#667085]">Final Score</span><span className="font-mono font-bold text-[#0A6B0A]">{submission.final_score.final_score}</span></div>}
            </div>
          </div>

          {submission?.checks && submission.checks.length > 0 && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[#1D2433]">Deterministic Checks</h3>
              <ul className="mt-3 space-y-2">
                {submission.checks.map((c: any) => (
                  <li key={c.id} className="flex items-center justify-between text-xs">
                    <span className="capitalize text-[#667085]">{c.check_type.replace("_", " ")}</span>
                    <span className={`font-semibold ${c.status === "passed" ? "text-[#0A6B0A]" : "text-red-500"}`}>{c.status === "passed" ? "✓ Pass" : "✗ Fail"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {submission?.ai && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[#1D2433]">AI Feedback</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#667085]">{submission.ai.feedback}</p>
              <div className="mt-2 text-xs text-[#667085]">Model: <span className="font-mono">{submission.ai.model_used}</span> · Confidence: {submission.ai.confidence}%</div>
            </div>
          )}

          {submission?.status === "graded" && (
            <Link href={`/student/results?id=${submissionId}`} className="block w-full rounded-lg bg-[#2A4AA8] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#1E3576]">
              View Full Results →
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}
