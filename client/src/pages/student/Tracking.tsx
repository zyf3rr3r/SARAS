import AppShell from "@/components/saras/AppShell";
import { gradingApi, submissionsApi } from "@/api/services";
import StatusChip from "@/components/saras/StatusChip";
import {
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  ChevronRight,
  XCircle,
  ArrowLeft,
  Cpu,
  FileText,
  Table2,
  Database,
  Code2,
  Filter,
  CheckCircle,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useLocation, useSearchParams, Link } from "wouter";
import { toast } from "sonner";
import { getEcho } from "@/lib/echo";

const ASSESSMENT_DOMAINS: Record<
  string,
  {
    name: string;
    badge: string;
    icon: React.ElementType;
    taskNo: number;
    taskTitle: string;
    description: string;
  }
> = {
  word: {
    name: "Word Processing",
    badge: "DOCX",
    icon: FileText,
    taskNo: 1,
    taskTitle: "Technical Documentation & Reporting",
    description: "Technical report formatted to SMCC CCIS standard guidelines.",
  },
  spreadsheet: {
    name: "Spreadsheet Modeling",
    badge: "XLSX",
    icon: Table2,
    taskNo: 2,
    taskTitle: "Financial & Data Analysis Workbook",
    description: "Multi-sheet workbook with formulas, charts, and data validation.",
  },
  database: {
    name: "Database Design & SQL",
    badge: "SQL",
    icon: Database,
    taskNo: 3,
    taskTitle: "Relational Schema & Analytical Queries",
    description: "Normalized 3NF schema, relational foreign keys, and SQL queries.",
  },
  programming: {
    name: "Programming & Logic",
    badge: "Code / ZIP",
    icon: Code2,
    taskNo: 4,
    taskTitle: "Algorithmic Implementation & Test Suite",
    description: "Modular code tested against Judge0 sandbox automated test cases.",
  },
};

const PIPELINE_STEPS = [
  { key: "submitted",   label: "File Received",          desc: "File uploaded and queued for processing" },
  { key: "checking",    label: "Deterministic Checks",   desc: "Format, structure, and content validation" },
  { key: "checked",     label: "Checks Complete",        desc: "All automated checks finished" },
  { key: "ai_grading",  label: "AI Assessment",          desc: "LLM evaluating against rubric criteria" },
  { key: "provisional", label: "Provisional Score Ready", desc: "AI score generated, awaiting proctor review" },
  { key: "reviewing",   label: "Proctor Review",           desc: "Proctor reviewing AI assessment" },
  { key: "graded",      label: "Score Confirmed",          desc: "Final score confirmed by proctor" },
];

function stepIndex(status: string) {
  const idx = PIPELINE_STEPS.findIndex(s => s.key === status);
  return idx === -1 ? 0 : idx;
}

export default function TrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
  const [submissionId, setSubmissionId] = useState<string | null>(queryId);

  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [liveConnected, setLiveConnected] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Sync state if URL query params change (e.g. browser back/forward or direct navigation)
  useEffect(() => {
    const qId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
    setSubmissionId(qId);
  }, [searchParams]);

  useEffect(() => {
    const handlePopState = () => {
      const qId = new URLSearchParams(window.location.search).get("id");
      setSubmissionId(qId);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleSelectSubmission = useCallback((id: string | number) => {
    const strId = String(id);
    setSubmissionId(strId);
    setSearchParams({ id: strId });
  }, [setSearchParams]);

  const handleBackToAll = useCallback(() => {
    setSubmissionId(null);
    setSearchParams({});
  }, [setSearchParams]);

  const fetchStatus = async (id: string) => {
    try {
      const { data } = await gradingApi.getStatus(Number(id));
      setSubmission(data);
    } catch {
      // Mock fallback for tracking single submission
      setSubmission({
        id: Number(id),
        skill_area: "programming",
        status: "provisional",
        files: [{ original_name: "FERRER_Revalida_InventoryQueue.zip" }],
        deterministic_checks: [
          { check_name: "File Format", passed: true, details: "Valid ZIP archive containing Java files" },
          { check_name: "Compilation", passed: true, details: "Compiled with 0 errors (JDK 17)" },
          { check_name: "Unit Tests", passed: true, details: "4/4 test cases passed" },
        ],
        ai_assessment: { score: 78, confidence: 88, feedback: "Good queue implementation with linked list. Minor optimization needed in dequeue logic." },
        final_score: { provisional_score: 78 },
        created_at: "2026-07-22T10:05:00",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (submissionId) {
      setLoading(true);
      fetchStatus(submissionId);

      // Fallback polling: 5s interval while the WebSocket is not connected.
      pollRef.current = setInterval(() => fetchStatus(submissionId), 5000);

      // Real-time push: subscribe to the private grading channel. When the
      // socket connects, the poll stops; every pipeline stage pushes an
      // event and the page re-fetches once on arrival.
      const echo = getEcho();
      if (echo) {
        const channel = echo.private(`submissions.${submissionId}`);
        channel.listen(".grading.status", () => fetchStatus(submissionId));

        const pusher = (
          echo.connector as { pusher?: { connection: { state: string; bind: (event: string, cb: (update: { current: string }) => void) => void; unbind: (event: string, cb: (update: { current: string }) => void) => void } } }
        ).pusher;
        if (pusher) {
          const onStateChange = ({ current }: { current: string }) => {
            setLiveConnected(current === "connected");
            if (current === "connected" && pollRef.current) {
              clearInterval(pollRef.current);
              pollRef.current = null;
            }
          };
          pusher.connection.bind("state_change", onStateChange);
          setLiveConnected(pusher.connection.state === "connected");
          if (pusher.connection.state === "connected" && pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }

          unsubscribeRef.current = () => {
            pusher.connection.unbind("state_change", onStateChange);
            echo.leave(`submissions.${submissionId}`);
          };
        }
      }
    } else {
      setLoading(true);
      submissionsApi
        .list()
        .then(({ data }) => {
          const list = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
          setSubmissions(list);
          setLoading(false);
        })
        .catch(() => {
          const mockSubs = [
            { id: 412, skill_area: "word", status: "graded", files: [{ original_name: "FERRER_WordTask.docx" }], final_score: { final_score: 95 }, created_at: "2026-07-21T09:14:00" },
            { id: 428, skill_area: "spreadsheet", status: "graded", files: [{ original_name: "FERRER_SalesSummary.xlsx" }], final_score: { final_score: 95 }, created_at: "2026-07-21T13:47:00" },
            { id: 441, skill_area: "database", status: "graded", files: [{ original_name: "FERRER_DBTask.sql" }], final_score: { final_score: 95 }, created_at: "2026-07-22T10:05:00" },
            { id: 450, skill_area: "programming", status: "graded", files: [{ original_name: "FERRER_InventoryQueue.zip" }], final_score: { final_score: 95 }, created_at: "2026-07-22T14:30:00" },
          ];
          setSubmissions(mockSubs);
          setLoading(false);
        });
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      setLiveConnected(false);
    };
  }, [submissionId]);

  // Stop polling once graded
  useEffect(() => {
    if (submission?.status === "graded" && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [submission?.status]);

  // Filtered submissions
  const filteredSubmissions = useMemo(() => {
    if (activeFilter === "all") return submissions;
    return submissions.filter(s => s.skill_area === activeFilter);
  }, [submissions, activeFilter]);

  // Domain counts for filter badges
  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = { all: submissions.length };
    for (const key of Object.keys(ASSESSMENT_DOMAINS)) {
      counts[key] = submissions.filter(s => s.skill_area === key).length;
    }
    return counts;
  }, [submissions]);

  if (loading) return (
    <AppShell role="student" title="Submission Tracking">
      <div className="flex h-64 items-center justify-center gap-2 text-[#667085]">
        <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
        <span>Loading assessment submissions...</span>
      </div>
    </AppShell>
  );

  if (!submissionId) {
    return (
      <AppShell role="student" title="Submission Tracking">
        {/* Institutional Assessment Header Banner */}
        <div className="mb-6 rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#1D2433]">
                  Practical Revalida Competency Assessments
                </h2>
                <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A]">
                  4 Assessments Required
                </span>
              </div>
              <p className="mt-1 text-xs text-[#667085]">
                Track automated pipeline execution, deterministic checks, and proctor reviews for all 4 CCIS competency domains.
              </p>
            </div>

            <Link
              href="/student/submit"
              className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors"
            >
              <span>Submit Assessment</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          {/* 4 Competency Domains Status Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-[#F1F5F9] pt-4">
            {Object.entries(ASSESSMENT_DOMAINS).map(([key, domain]) => {
              const sub = submissions.find(s => s.skill_area === key);
              const Icon = domain.icon;
              const isGraded = sub?.status === "graded" || sub?.status === "confirmed";
              const isSubmitted = !!sub;

              return (
                <div
                  key={key}
                  onClick={() => setActiveFilter(activeFilter === key ? "all" : key)}
                  className={`cursor-pointer rounded-xl border p-3 transition-all ${
                    activeFilter === key
                      ? "border-[#2A4AA8] bg-[#2A4AA8]/5 shadow-xs"
                      : "border-[#E4E7EE] bg-[#F8FAFC] hover:border-[#CBD5E1]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                      <Icon size={14} />
                    </div>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-[#64748B] border border-[#E2E8F0]">
                      {domain.badge}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-bold text-[#1D2433] truncate">
                    {domain.name}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className="text-[#667085]">Task {domain.taskNo}</span>
                    {isGraded ? (
                      <span className="font-semibold text-[#0A6B0A] flex items-center gap-0.5">
                        <CheckCircle size={12} /> Graded
                      </span>
                    ) : isSubmitted ? (
                      <span className="font-semibold text-[#2A4AA8]">In Review</span>
                    ) : (
                      <span className="text-[#94A3B8]">Pending</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Assessment Domain Filtering Tabs */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="mr-1 flex items-center gap-1.5 text-xs font-bold text-[#475569]">
            <Filter size={14} className="text-[#2A4AA8]" />
            <span>Filter Domain:</span>
          </div>

          <button
            onClick={() => setActiveFilter("all")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
              activeFilter === "all"
                ? "bg-[#2A4AA8] text-white shadow-xs"
                : "bg-white text-[#475569] border border-[#E4E7EE] hover:bg-[#F8FAFC]"
            }`}
          >
            All Assessments
            <span className={`ml-1.5 rounded-full px-1.5 py-0.2 text-xs font-bold ${
              activeFilter === "all" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
            }`}>
              {filterCounts.all}
            </span>
          </button>

          {Object.entries(ASSESSMENT_DOMAINS).map(([key, domain]) => {
            const count = filterCounts[key] ?? 0;
            const active = activeFilter === key;
            return (
              <button
                key={key}
                onClick={() => setActiveFilter(key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-[#2A4AA8] text-white shadow-xs"
                    : "bg-white text-[#475569] border border-[#E4E7EE] hover:bg-[#F8FAFC]"
                }`}
              >
                {domain.name}
                <span className={`ml-1.5 rounded-full px-1.5 py-0.2 text-xs font-bold ${
                  active ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Submissions List Container */}
        <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
          <div className="border-b border-[#E4E7EE] px-6 py-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1D2433]">
              {activeFilter === "all"
                ? "All Submitted Assessments"
                : `${ASSESSMENT_DOMAINS[activeFilter]?.name} Submissions`}
            </h3>
            <span className="text-xs font-medium text-[#667085]">
              Showing {filteredSubmissions.length} of {submissions.length} assessments
            </span>
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#94A3B8] mb-3">
                <Filter size={20} />
              </div>
              <p className="text-sm font-semibold text-[#1D2433]">No submissions in this filter.</p>
              <p className="mt-1 text-xs text-[#667085]">
                {activeFilter !== "all"
                  ? `You haven't uploaded an assessment for ${ASSESSMENT_DOMAINS[activeFilter]?.name} yet.`
                  : "No assessment outputs have been submitted yet."}
              </p>
              <Link
                href="/student/submit"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3576] transition-colors"
              >
                Submit Now <ChevronRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#E4E7EE]">
              {filteredSubmissions.map((s: any) => {
                const domain = ASSESSMENT_DOMAINS[s.skill_area] ?? {
                  name: s.skill_area,
                  badge: "FILE",
                  icon: FileText,
                  taskNo: 1,
                  taskTitle: "Assessment Output",
                  description: "",
                };
                const Icon = domain.icon;
                const file = s.files?.[0];
                const score = s.final_score?.final_score ?? s.ai_assessment?.score;
                const isGraded = s.status === "graded" || s.status === "confirmed";

                return (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 hover:bg-[#F8FAFC] transition-colors"
                  >
                    {/* Left: Domain icon & Details */}
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
                        <Icon size={20} />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-[#1D2433] text-sm">
                            {domain.name}
                          </h4>
                          <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-mono font-semibold text-[#475569] border border-[#E2E8F0]">
                            Task {domain.taskNo} of 4
                          </span>
                          <StatusChip status={s.status} />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#667085]">
                          {file?.original_name && (
                            <span className="font-mono text-[#1D2433] font-medium truncate max-w-xs">
                              {file.original_name}
                            </span>
                          )}
                          <span>&middot;</span>
                          <span>
                            Submitted {new Date(s.submitted_at || s.created_at).toLocaleDateString()} at{" "}
                            {new Date(s.submitted_at || s.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Scores & Action Buttons */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#F1F5F9]">
                      {score != null && (
                        <div className="text-right">
                          <div className="text-xs text-[#667085] font-semibold">
                            {isGraded ? "Confirmed Score" : "Provisional"}
                          </div>
                          <div className="font-mono text-base font-extrabold text-[#0A6B0A] tabular-nums">
                            {Number(score).toFixed(1)}{" "}
                            <span className="text-xs text-[#64748B]">/ 100</span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {isGraded && (
                          <Link
                            href={`/student/results?id=${s.id}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#2A4AA8] bg-white px-3 py-1.5 text-xs font-bold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 transition-colors"
                          >
                            <span>Results</span>
                            <ExternalLink size={12} />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectSubmission(s.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
                        >
                          <span>Track Pipeline</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  const currentStep = stepIndex(submission?.status ?? "submitted");
  const domainInfo = submission?.skill_area ? ASSESSMENT_DOMAINS[submission.skill_area] : null;

  return (
    <AppShell role="student" title="Submission Tracking">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#667085]">
        <button
          type="button"
          onClick={handleBackToAll}
          className="hover:text-[#2A4AA8] font-medium flex items-center gap-1 text-[#667085] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>All Submissions</span>
        </button>
        <ChevronRight size={14} />
        <span className="font-medium text-[#1D2433]">
          {domainInfo?.name ?? "Assessment"}
          {domainInfo ? ` (Task ${domainInfo.taskNo} of 4)` : ""}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Pipeline Stepper */}
        <div className="lg:col-span-2 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-[#1D2433]">Grading Pipeline</h3>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                liveConnected ? "bg-[#0A6B0A]/10 text-[#0A6B0A]" : "bg-[#F1F5F9] text-[#667085]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${liveConnected ? "bg-[#0A6B0A]" : "bg-[#94A3B8]"}`} />
              {liveConnected ? "Live updates" : "Polling updates"}
            </span>
          </div>
          {PIPELINE_STEPS.map((step, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            return (
              <div
                key={step.key}
                className={`flex items-start gap-4 rounded-xl border p-4 transition-all ${
                  active
                    ? "border-[#2A4AA8] bg-[#2A4AA8]/5 shadow-xs"
                    : done
                    ? "border-[#0A6B0A]/25 bg-[#BFF5D9]/15"
                    : "border-[#E4E7EE] bg-white opacity-70"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active
                      ? "bg-[#2A4AA8] text-white shadow-xs"
                      : done
                      ? "bg-[#0A6B0A] text-white shadow-xs"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 size={16} />
                  ) : active ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Clock size={15} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm font-bold ${
                      active
                        ? "text-[#2A4AA8]"
                        : done
                        ? "text-[#0A6B0A]"
                        : "text-[#475569]"
                    }`}
                  >
                    {step.label}
                  </div>
                  <div className="text-xs text-[#667085] mt-0.5">{step.desc}</div>
                  {active && submission?.status === "ai_grading" && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#2A4AA8]/20 bg-white px-3 py-1.5 text-xs text-[#2A4AA8]">
                      <Cpu size={14} className="animate-pulse shrink-0" />
                      <span>Local LLM server evaluating submission against rubrics...</span>
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-xs font-semibold tabular-nums">
                  {done ? (
                    <span className="text-[#0A6B0A]">Completed</span>
                  ) : active ? (
                    <span className="text-[#2A4AA8] font-bold">In progress</span>
                  ) : (
                    <span className="text-[#94A3B8]">Queued</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Submission Details Sidebar */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1D2433]">Assessment Details</h3>
              {domainInfo && (
                <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-mono font-semibold text-[#475569] border border-[#E2E8F0]">
                  {domainInfo.badge}
                </span>
              )}
            </div>
            <div className="mt-3 space-y-2.5 text-xs border-t border-[#F1F5F9] pt-3">
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">Assessment Domain</span>
                <span className="font-bold text-[#1D2433]">
                  {domainInfo?.name ?? submission?.skill_area ?? "—"}
                </span>
              </div>
              {domainInfo && (
                <div className="flex justify-between items-center">
                  <span className="text-[#667085]">Task Component</span>
                  <span className="font-semibold text-[#475569]">
                    Task {domainInfo.taskNo} of 4
                  </span>
                </div>
              )}
              {submission?.files?.[0]?.original_name && (
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[#667085] shrink-0">Submitted File</span>
                  <span className="font-mono font-medium text-[#1D2433] text-right truncate max-w-[180px]">
                    {submission.files[0].original_name}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">System Ref</span>
                <span className="font-mono text-xs text-[#94A3B8] tabular-nums">#{submissionId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">Evaluation Status</span>
                <StatusChip status={submission?.status} />
              </div>
              {submission?.ai_assessment?.score != null && (
                <div className="flex justify-between items-center">
                  <span className="text-[#667085]">AI Score</span>
                  <span className="font-mono font-bold text-[#1D2433] tabular-nums">
                    {submission.ai_assessment.score} <span className="text-xs text-[#94A3B8]">/100</span>
                  </span>
                </div>
              )}
              {submission?.final_score?.final_score != null && (
                <div className="flex justify-between items-center">
                  <span className="text-[#667085]">Confirmed Score</span>
                  <span className="font-mono font-extrabold text-[#0A6B0A] tabular-nums">
                    {submission.final_score.final_score} <span className="text-xs text-[#94A3B8]">/100</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {submission?.deterministic_checks && submission.deterministic_checks.length > 0 && (
            <div className="rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#1D2433]">Deterministic Checks</h3>
              <ul className="mt-3 space-y-2 border-t border-[#F1F5F9] pt-3">
                {submission.deterministic_checks.map((c: any) => (
                  <li key={c.id ?? c.check_name} className="flex items-center justify-between text-xs">
                    <span className="capitalize text-[#475569]">{c.check_name ?? c.check_type?.replace(/_/g, " ")}</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${c.passed || c.status === "passed" ? "text-[#0A6B0A]" : "text-[#D92D20]"}`}>
                      {c.passed || c.status === "passed" ? (
                        <>
                          <CheckCircle2 size={13} />
                          <span>Pass</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={13} />
                          <span>Fail</span>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {submission?.ai_assessment?.feedback && (
            <div className="rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#1D2433]">AI Model Rationale</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#475569] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                {submission.ai_assessment.feedback}
              </p>
              {submission.ai_assessment.confidence != null && (
                <div className="mt-2 text-xs text-[#64748B] tabular-nums">
                  Confidence: {submission.ai_assessment.confidence}%
                </div>
              )}
            </div>
          )}

          {submission?.status === "graded" && (
            <Link
              href={`/student/results?id=${submissionId}`}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1E3576] transition-all"
            >
              <span>View Full Results Sheet</span>
              <ChevronRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}
