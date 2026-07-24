import os

pages = {}

# ─── Student Dashboard ───────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/student/Dashboard.tsx"] = r'''
import AppShell from "@/components/saras/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { examsApi, submissionsApi } from "@/api/services";
import { Link } from "wouter";
import { ChevronRight, FileText, Table2, Code2, Database, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer } from "recharts";
import toast from "react-hot-toast";

function SkillIcon({ area, size = 16 }: { area: string; size?: number }) {
  const icons: Record<string, React.ElementType> = { word: FileText, spreadsheet: Table2, programming: Code2, database: Database };
  const Icon = icons[area?.toLowerCase()] ?? FileText;
  return <Icon size={size} className="text-[#2A4AA8]" />;
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    graded: "bg-[#BFF5D9] text-[#0A6B0A]",
    provisional: "bg-[#FEF3C7] text-[#B45309]",
    ai_grading: "bg-[#DBEAFE] text-[#1D4ED8]",
    checking: "bg-[#F3F4F6] text-[#6B7280]",
    submitted: "bg-[#EDE9FE] text-[#6D28D9]",
    pending: "bg-[#F3F4F6] text-[#6B7280]",
  };
  const cls = map[status] ?? "bg-[#F3F4F6] text-[#6B7280]";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>{status?.replace("_", " ")}</span>;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeExam, setActiveExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [subRes, examRes] = await Promise.all([
          submissionsApi.list(),
          examsApi.list(),
        ]);
        setSubmissions(subRes.data as any[]);
        const active = (examRes.data as any[]).find((e: any) => e.status === "active");
        setActiveExam(active ?? null);
      } catch { toast.error("Failed to load dashboard data."); }
      finally { setLoading(false); }
    })();
  }, []);

  const skillAreas = ["word", "spreadsheet", "programming", "database"];
  const radarData = skillAreas.map(area => {
    const sub = submissions.find(s => s.skill_area === area && s.final_score);
    return { area: area.charAt(0).toUpperCase() + area.slice(1), score: sub?.final_score?.final_score ?? 0 };
  });
  const avg = radarData.filter(r => r.score > 0).reduce((a, b) => a + b.score, 0) / (radarData.filter(r => r.score > 0).length || 1);

  if (loading) return (
    <AppShell role="student" title="Dashboard">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading dashboard...</div>
    </AppShell>
  );

  return (
    <AppShell role="student" title="Dashboard">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1D2433]">Welcome, {user?.name?.split(" ")[0]}</h2>
          <p className="text-sm text-[#667085]">SMCC · CCIS Revalida Assessment</p>
        </div>
        {activeExam && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-700">
            <span className="font-semibold">Active Exam:</span> {activeExam.name}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {skillAreas.map(area => {
              const sub = submissions.find(s => s.skill_area === area);
              return (
                <div key={area} className="rounded-lg border border-[#E4E7EE] bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2"><SkillIcon area={area} size={16} /><span className="text-xs font-semibold capitalize text-[#667085]">{area}</span></div>
                  {sub ? (
                    <>
                      <div className="font-mono text-lg font-bold text-[#1D2433]">{sub.final_score?.final_score ?? sub.ai_assessment?.score ?? "—"}</div>
                      <StatusChip status={sub.status} />
                    </>
                  ) : (
                    <div className="text-xs text-[#667085]">Not submitted</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-[#1D2433]">Competency Summary</h3>
          <div className="mt-2 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="75%">
                <PolarGrid stroke="#E4E7EE" />
                <PolarAngleAxis dataKey="area" tick={{ fontSize: 10, fill: "#667085" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="score" stroke="#2A4AA8" fill="#2A4AA8" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          {avg > 0 && (
            <div className="mt-1 rounded-lg bg-[#BFF5D9]/50 px-3 py-2 text-center text-xs font-medium text-[#0A6B0A]">
              Current average: {avg.toFixed(1)}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
          <h3 className="text-sm font-semibold text-[#1D2433]">Recent Submissions</h3>
          <Link href="/student/tracking" className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">Track latest <ChevronRight size={14} /></Link>
        </div>
        {submissions.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions yet. <Link href="/student/submit" className="text-[#2A4AA8] underline">Submit your first file</Link></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">File</th>
                  <th className="px-4 py-3">Skill Area</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {submissions.slice(0, 8).map((s: any, i: number) => (
                  <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                    <td className="px-6 py-3.5">
                      <div className="font-mono text-xs text-[#667085]">#{s.id}</div>
                      <div className="font-medium text-[#1D2433]">{s.files?.[0]?.original_name ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3.5"><span className="flex items-center gap-2 capitalize text-[#1D2433]"><SkillIcon area={s.skill_area} size={14} />{s.skill_area}</span></td>
                    <td className="px-4 py-3.5 text-[#667085]">{new Date(s.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1D2433]">{s.final_score?.final_score ?? s.ai_assessment?.score ?? "—"}</td>
                    <td className="px-6 py-3.5"><StatusChip status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
'''

# ─── Student Tracking ────────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/student/Tracking.tsx"] = r'''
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
'''

# ─── Faculty Overview ────────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/faculty/Overview.tsx"] = r'''
import AppShell from "@/components/saras/AppShell";
import { facultyApi, analyticsApi } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "wouter";
import { ChevronRight, Loader2, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    graded: "bg-[#BFF5D9] text-[#0A6B0A]",
    provisional: "bg-[#FEF3C7] text-[#B45309]",
    ai_grading: "bg-[#DBEAFE] text-[#1D4ED8]",
    submitted: "bg-[#EDE9FE] text-[#6D28D9]",
    pending: "bg-[#F3F4F6] text-[#6B7280]",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>{status?.replace("_", " ")}</span>;
}

export default function FacultyOverview() {
  const { user } = useAuth();
  const [queue, setQueue] = useState<any[]>([]);
  const [kpis, setKpis] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [queueRes, analyticsRes] = await Promise.all([
          facultyApi.getReviewQueue(),
          analyticsApi.getOverview(),
        ]);
        setQueue(queueRes.data as any[]);
        setKpis(analyticsRes.data);
      } catch { toast.error("Failed to load faculty dashboard."); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return (
    <AppShell role="faculty" title="Faculty Overview">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  const stats = [
    { label: "Total Submissions", value: kpis?.total_submissions ?? 0, icon: CheckCircle2, color: "text-[#2A4AA8]" },
    { label: "Pending Review", value: queue.length, icon: Clock, color: "text-amber-500" },
    { label: "Graded", value: kpis?.graded ?? 0, icon: CheckCircle2, color: "text-[#0A6B0A]" },
    { label: "Avg Score", value: kpis?.avg_score ? Number(kpis.avg_score).toFixed(1) : "—", icon: AlertCircle, color: "text-[#667085]" },
  ];

  return (
    <AppShell role="faculty" title="Faculty Overview">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#1D2433]">Welcome, {user?.name}</h2>
        <p className="text-sm text-[#667085]">SMCC CCIS · Revalida Assessment Dashboard</p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#667085]">{s.label}</span>
              <s.icon size={16} className={s.color} />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#1D2433]">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
          <h3 className="text-sm font-semibold text-[#1D2433]">Review Queue</h3>
          <Link href="/faculty/review" className="flex items-center gap-1 text-xs font-medium text-[#2A4AA8] hover:underline">View all <ChevronRight size={14} /></Link>
        </div>
        {queue.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions pending review.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Skill Area</th>
                  <th className="px-4 py-3">AI Score</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 10).map((s: any, i: number) => (
                  <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                    <td className="px-6 py-3.5 font-medium text-[#1D2433]">{s.student?.name ?? "—"}</td>
                    <td className="px-4 py-3.5 capitalize text-[#667085]">{s.skill_area}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#1D2433]">{s.ai_assessment?.score ?? "—"}</td>
                    <td className="px-4 py-3.5 text-[#667085]">{s.ai_assessment?.confidence ? s.ai_assessment.confidence + "%" : "—"}</td>
                    <td className="px-4 py-3.5"><StatusChip status={s.status} /></td>
                    <td className="px-6 py-3.5">
                      <Link href={`/faculty/review?id=${s.id}`} className="text-xs font-medium text-[#2A4AA8] hover:underline">Review →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
'''

# ─── Faculty Review ───────────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/faculty/Review.tsx"] = r'''
import AppShell from "@/components/saras/AppShell";
import { facultyApi, gradingApi } from "@/api/services";
import { Link, useLocation } from "wouter";
import { ChevronRight, Loader2, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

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

  useEffect(() => {
    if (submissionId) {
      facultyApi.getSubmission(Number(submissionId))
        .then(({ data }) => { setSubmission(data); setScore(String(data.ai_assessment?.score ?? "")); setFeedback(data.ai_assessment?.feedback ?? ""); })
        .catch(() => toast.error("Failed to load submission."))
        .finally(() => setLoading(false));
    } else {
      facultyApi.getReviewQueue()
        .then(({ data }) => setQueue(data as any[]))
        .catch(() => toast.error("Failed to load review queue."))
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
    } catch { toast.error("Failed to confirm score."); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <AppShell role="faculty" title="Review">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  if (!submissionId) {
    return (
      <AppShell role="faculty" title="Review Queue">
        <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
          <div className="border-b border-[#E4E7EE] px-6 py-4"><h3 className="text-sm font-semibold text-[#1D2433]">Pending Reviews</h3></div>
          {queue.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-[#667085]">No submissions pending review.</div>
          ) : (
            <ul className="divide-y divide-[#E4E7EE]">
              {queue.map((s: any) => (
                <li key={s.id} className="flex items-center justify-between px-6 py-4">
                  <div>
                    <div className="font-medium text-[#1D2433]">{s.student?.name ?? "Student"} — <span className="capitalize">{s.skill_area}</span></div>
                    <div className="text-xs text-[#667085]">AI Score: {s.ai_assessment?.score ?? "—"} · Confidence: {s.ai_assessment?.confidence ?? "—"}%</div>
                  </div>
                  <Link href={`/faculty/review?id=${s.id}`} className="rounded-lg bg-[#2A4AA8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3576]">Review</Link>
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
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h3 className="text-base font-semibold text-[#1D2433]">AI Assessment</h3>
            <div className="mt-3 grid grid-cols-3 gap-4">
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-2xl font-bold text-[#2A4AA8]">{submission?.ai_assessment?.score ?? "—"}</div>
                <div className="text-xs text-[#667085]">AI Score</div>
              </div>
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-2xl font-bold text-[#1D2433]">{submission?.ai_assessment?.confidence ?? "—"}%</div>
                <div className="text-xs text-[#667085]">Confidence</div>
              </div>
              <div className="rounded-lg bg-[#F6F7FB] p-3 text-center">
                <div className="text-sm font-mono font-bold text-[#1D2433]">{submission?.ai_assessment?.model_used ?? "—"}</div>
                <div className="text-xs text-[#667085]">Model</div>
              </div>
            </div>
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-[#1D2433]">AI Feedback</h4>
              <p className="mt-1 text-sm leading-relaxed text-[#667085]">{submission?.ai_assessment?.feedback ?? "No feedback available."}</p>
            </div>
          </div>

          {submission?.deterministic_checks?.length > 0 && (
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-[#1D2433]">Deterministic Checks</h3>
              <ul className="mt-3 space-y-2">
                {submission.deterministic_checks.map((c: any) => (
                  <li key={c.id} className="flex items-center justify-between rounded-lg bg-[#F6F7FB] px-4 py-2.5 text-sm">
                    <span className="capitalize text-[#1D2433]">{c.check_type.replace("_", " ")}</span>
                    <span className={`font-semibold ${c.status === "passed" ? "text-[#0A6B0A]" : "text-red-500"}`}>{c.status === "passed" ? "✓ Pass" : "✗ Fail"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Faculty Decision</h3>
            {submission?.status === "graded" ? (
              <div className="mt-4 flex items-center gap-2 text-sm text-[#0A6B0A]"><CheckCircle2 size={16} /> Score confirmed.</div>
            ) : (
              <>
                <div className="mt-3">
                  <label className="text-xs font-medium text-[#667085]">Override Score (optional)</label>
                  <input type="number" min={0} max={100} value={score} onChange={e => setScore(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" placeholder="Leave blank to accept AI score" />
                </div>
                <div className="mt-3">
                  <label className="text-xs font-medium text-[#667085]">Faculty Feedback</label>
                  <textarea value={feedback} onChange={e => setFeedback(e.target.value)} rows={4}
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" placeholder="Add feedback for the student..." />
                </div>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => handleConfirm(false)} disabled={saving}
                    className="flex-1 rounded-lg bg-[#0A6B0A] py-2.5 text-xs font-semibold text-white hover:bg-[#085708] disabled:opacity-60">
                    {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Accept AI Score"}
                  </button>
                  <button onClick={() => handleConfirm(true)} disabled={saving || !score}
                    className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-xs font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
                    {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Override Score"}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#1D2433]">Student Info</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#667085]">Name</span><span className="font-medium text-[#1D2433]">{submission?.student?.name ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Skill Area</span><span className="capitalize font-medium text-[#1D2433]">{submission?.skill_area}</span></div>
              <div className="flex justify-between"><span className="text-[#667085]">Submitted</span><span className="text-[#667085]">{submission?.created_at ? new Date(submission.created_at).toLocaleString() : "—"}</span></div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
'''

# ─── Admin Exams ─────────────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/admin/Exams.tsx"] = r'''
import AppShell from "@/components/saras/AppShell";
import { examsApi } from "@/api/services";
import { Plus, Loader2, Pencil, Trash2, PlayCircle, StopCircle } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = { active: "bg-[#BFF5D9] text-[#0A6B0A]", draft: "bg-[#F3F4F6] text-[#6B7280]", closed: "bg-[#FEE2E2] text-red-600" };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>{status}</span>;
}

export default function AdminExams() {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", date: "", time_limit: 180, instructions: "" });

  const load = async () => {
    try { const { data } = await examsApi.list(); setExams(data as any[]); }
    catch { toast.error("Failed to load exams."); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    setSaving(true);
    try {
      await examsApi.create(form);
      toast.success("Exam created!");
      setModal(false);
      setForm({ name: "", date: "", time_limit: 180, instructions: "" });
      load();
    } catch { toast.error("Failed to create exam."); }
    finally { setSaving(false); }
  };

  const handleStatus = async (id: number, action: "activate" | "close") => {
    try {
      if (action === "activate") await examsApi.activate(id);
      else await examsApi.close(id);
      toast.success(`Exam ${action === "activate" ? "activated" : "closed"}.`);
      load();
    } catch { toast.error("Failed to update exam status."); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this exam?")) return;
    try { await examsApi.delete(id); toast.success("Exam deleted."); load(); }
    catch { toast.error("Failed to delete exam."); }
  };

  if (loading) return (
    <AppShell role="admin" title="Exam Management">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  return (
    <AppShell role="admin" title="Exam Management">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#1D2433]">Exams</h2>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]"><Plus size={16} /> New Exam</button>
      </div>

      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
              <th className="px-6 py-3">Name</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Time Limit</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {exams.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-[#667085]">No exams found. Create one above.</td></tr>
            ) : exams.map((e: any, i: number) => (
              <tr key={e.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                <td className="px-6 py-3.5 font-medium text-[#1D2433]">{e.name}</td>
                <td className="px-4 py-3.5 text-[#667085]">{e.date ? new Date(e.date).toLocaleDateString() : "—"}</td>
                <td className="px-4 py-3.5 text-[#667085]">{e.time_limit} min</td>
                <td className="px-4 py-3.5"><StatusBadge status={e.status} /></td>
                <td className="px-6 py-3.5">
                  <div className="flex items-center gap-2">
                    {e.status !== "active" && <button onClick={() => handleStatus(e.id, "activate")} className="text-[#0A6B0A] hover:opacity-70" title="Activate"><PlayCircle size={16} /></button>}
                    {e.status === "active" && <button onClick={() => handleStatus(e.id, "close")} className="text-amber-500 hover:opacity-70" title="Close"><StopCircle size={16} /></button>}
                    <button onClick={() => handleDelete(e.id)} className="text-red-500 hover:opacity-70" title="Delete"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[#1D2433]">New Exam</h3>
            <div className="mt-4 space-y-3">
              <div><label className="text-xs font-medium text-[#667085]">Exam Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" placeholder="e.g. CCIS Revalida 2026" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Date</label><input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Time Limit (minutes)</label><input type="number" value={form.time_limit} onChange={e => setForm(f => ({ ...f, time_limit: Number(e.target.value) }))} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
              <div><label className="text-xs font-medium text-[#667085]">Instructions</label><textarea value={form.instructions} onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} rows={3} className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-3 py-2 text-sm focus:border-[#2A4AA8] focus:outline-none" /></div>
            </div>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setModal(false)} className="flex-1 rounded-lg border border-[#E4E7EE] py-2.5 text-sm font-medium text-[#667085] hover:bg-[#F6F7FB]">Cancel</button>
              <button onClick={handleCreate} disabled={saving || !form.name} className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
                {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Create Exam"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
'''

# ─── Admin Audit ─────────────────────────────────────────────────────────────
pages["/home/ubuntu/SARAS/client/src/pages/admin/Audit.tsx"] = r'''
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import { Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

export default function AdminAudit() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getAuditLog()
      .then(({ data }) => setLogs(data as any[]))
      .catch(() => toast.error("Failed to load audit log."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <AppShell role="admin" title="Audit Log">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]"><Loader2 size={20} className="animate-spin" /> Loading...</div>
    </AppShell>
  );

  return (
    <AppShell role="admin" title="Audit Log">
      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
              <th className="px-6 py-3">Time</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Resource</th>
              <th className="px-6 py-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-[#667085]">No audit events recorded yet.</td></tr>
            ) : logs.map((log: any, i: number) => (
              <tr key={log.id} className={i % 2 ? "bg-[#F6F7FB]/50" : "bg-white"}>
                <td className="px-6 py-3.5 text-xs text-[#667085]">{new Date(log.created_at).toLocaleString()}</td>
                <td className="px-4 py-3.5 font-medium text-[#1D2433]">{log.user?.name ?? "System"}</td>
                <td className="px-4 py-3.5 font-mono text-xs text-[#2A4AA8]">{log.action}</td>
                <td className="px-4 py-3.5 text-[#667085]">{log.resource_type} #{log.resource_id}</td>
                <td className="px-6 py-3.5 text-xs text-[#667085]">{log.details ? JSON.stringify(log.details).slice(0, 80) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
'''

# Write all pages
for path, content in pages.items():
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(content.lstrip('\n'))
    print(f"Written: {path}")

print("All pages written successfully!")
