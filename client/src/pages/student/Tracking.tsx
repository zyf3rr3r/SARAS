import AppShell from "@/components/saras/AppShell";
import { gradingApi, submissionsApi } from "@/api/services";
import { maxPointsOf } from "@/lib/scoreFormat";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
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
  Globe,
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
    badge: "PY / JAVA / C",
    icon: Code2,
    taskNo: 4,
    taskTitle: "Algorithmic Implementation & Test Suite",
    description: "Single-file Python, Java, or C solution tested against approved test cases.",
  },
  web_development: {
    name: "Full-Stack Web Development",
    badge: "WEB",
    icon: Globe,
    taskNo: 5,
    taskTitle: "Full-Stack Web Application",
    description: "Responsive frontend, interactive client scripts, PHP backend & database persistence.",
  },
};

const PIPELINE_STEPS = [
  { key: "submitted",   label: "File Received",          desc: "Uploaded and queued" },
  { key: "checking",    label: "Automated Checks",       desc: "Checking file format and rules" },
  { key: "checked",     label: "Checks Complete",        desc: "Automated checks finished" },
  { key: "ai_grading",  label: "Rubric Evaluation",      desc: "Scoring against rubric criteria" },
  { key: "provisional", label: "Provisional Score",      desc: "Ready for proctor review" },
  { key: "reviewing",   label: "Proctor Review",         desc: "Proctor reviewing score" },
  { key: "graded",      label: "Score Confirmed",        desc: "Final score confirmed by proctor" },
];

function stepIndex(status: string) {
  const idx = PIPELINE_STEPS.findIndex(s => s.key === status);
  return idx === -1 ? 0 : idx;
}

export function getReleasedScore(submission: any): number | null {
  const isOfficiallyReleased = Boolean(
    submission?.is_officially_released ??
      submission?.is_released ??
      submission?.final_score?.is_released
  );
  if (!isOfficiallyReleased) return null;

  const rawScore =
    submission?.final_score?.awarded_points ?? submission?.final_score?.final_score;
  const score = Number(rawScore);

  return rawScore != null && Number.isFinite(score) ? score : null;
}

export function isSubmissionOfficiallyReleased(submission: any): boolean {
  return Boolean(
    submission?.is_officially_released ??
      submission?.is_released ??
      submission?.final_score?.is_released
  );
}

export default function TrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
  const [submissionId, setSubmissionId] = useState<string | null>(queryId);

  const [submission, setSubmission] = useState<any>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [liveConnected, setLiveConnected] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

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

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const { data } = await submissionsApi.list();
      const rows = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
      setSubmissions(rows);
    } catch {
      setSubmissions([]);
      setListError("Could not load your submissions. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStatus = async (id: string) => {
    setSubmissionError(null);
    setListError(null);
    try {
      const [statusRes, detailRes] = await Promise.all([
        gradingApi.getStatus(Number(id)),
        submissionsApi.get(Number(id)).catch(() => null),
      ]);
      const statusData = (statusRes.data ?? {}) as Record<string, any>;
      const detailData = (detailRes?.data ?? {}) as Record<string, any>;
      setSubmission({
        ...detailData,
        ...statusData,
        skill_area: detailData.skill_area ?? statusData.skill_area,
        files: detailData.files ?? statusData.files,
        deterministic_checks: statusData.checks ?? statusData.deterministic_checks ?? [],
        ai_assessment: statusData.ai ?? statusData.ai_assessment ?? null,
        final_score: statusData.final_score ?? detailData.final_score ?? null,
        is_officially_released: Boolean(
          statusData.is_officially_released ??
            statusData.is_released ??
            detailData.is_officially_released ??
            statusData.final_score?.is_released
        ),
      });
    } catch {
      setSubmission(null);
      setSubmissionError("Could not load this submission's status. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (submissionId) {
      setLoading(true);
      fetchStatus(submissionId);

      pollRef.current = setInterval(() => fetchStatus(submissionId), 5000);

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
      void loadSubmissions();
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
  }, [submissionId, loadSubmissions]);

  useEffect(() => {
    if (submission?.status === "graded" && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [submission?.status]);

  const filteredSubmissions = useMemo(() => {
    if (activeFilter === "all") return submissions;
    return submissions.filter(s => s.skill_area === activeFilter);
  }, [submissions, activeFilter]);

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
        <span>Loading submissions...</span>
      </div>
    </AppShell>
  );

  if (submissionId && submissionError) return (
    <AppShell role="student" title="Submission Tracking">
      <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p role="alert" className="text-sm text-red-800">{submissionError}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={() => { setLoading(true); void fetchStatus(submissionId); }} className="min-h-[44px] rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white cursor-pointer">Try again</button>
          <button onClick={handleBackToAll} className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#344054] cursor-pointer">All submissions</button>
        </div>
      </div>
    </AppShell>
  );

  if (!submissionId) {
    if (listError) return (
      <AppShell role="student" title="Submission Tracking">
        <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p role="alert" className="text-sm text-red-800">{listError}</p>
          <button onClick={() => void loadSubmissions()} className="mt-4 min-h-[44px] rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white cursor-pointer">Try again</button>
        </div>
      </AppShell>
    );

    return (
      <AppShell role="student" title="Submission Tracking">
        {/* Header Banner */}
        <div className="mb-6 rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-4 sm:p-5 shadow-sm text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Submission Status
                </h2>
                <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40 tabular-nums">
                  {submissions.length} Submitted
                </span>
              </div>
              <p className="mt-1 text-xs text-white/75">
                Track automated checks and proctor grading for your uploaded files.
              </p>
            </div>

            <Link
              href="/student/submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 self-start sm:self-auto rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 transition-colors shrink-0"
            >
              <span>Upload File</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        {/* Single Clean Filter Bar */}
        <div className="mb-4">
          <div className="flex flex-wrap items-center gap-2 pb-1.5 sm:pb-0">
            <button
              onClick={() => setActiveFilter("all")}
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer tabular-nums ${
                activeFilter === "all"
                  ? "bg-[#2A4AA8] text-white shadow-xs"
                  : "bg-white text-[#475569] border border-[#E4E7EE] hover:bg-[#F8FAFC]"
              }`}
            >
              <span>All</span>
              <span className={`rounded-full px-1.5 py-0.2 text-[11px] font-bold ${
                activeFilter === "all" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
              }`}>
                {filterCounts.all}
              </span>
            </button>

            {Object.entries(ASSESSMENT_DOMAINS)
              .filter(([key]) => key !== "web_development" || (filterCounts.web_development ?? 0) > 0)
              .map(([key, domain]) => {
              const count = filterCounts[key] ?? 0;
              const active = activeFilter === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveFilter(key)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#2A4AA8] text-white shadow-xs"
                      : "bg-white text-[#475569] border border-[#E4E7EE] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span>{domain.name}</span>
                  <span className={`rounded-full px-1.5 py-0.2 text-[11px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submissions List Container */}
        <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-xs overflow-hidden">
          <div className="border-b border-[#E4E7EE] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1D2433] truncate">
              {activeFilter === "all"
                ? "Submitted Files"
                : `${ASSESSMENT_DOMAINS[activeFilter]?.name}`}
            </h3>
            <span className="text-xs font-medium text-[#667085] tabular-nums shrink-0">
              {filteredSubmissions.length} of {submissions.length}
            </span>
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#94A3B8] mb-3">
                <Filter size={20} />
              </div>
              <p className="text-sm font-semibold text-[#1D2433]">No submissions found</p>
              <p className="mt-1 text-xs text-[#667085]">
                {activeFilter !== "all"
                  ? `You haven't uploaded a file for ${ASSESSMENT_DOMAINS[activeFilter]?.name} yet.`
                  : "You haven't uploaded any exam files yet."}
              </p>
              <Link
                href="/student/submit"
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3576] transition-colors"
              >
                Upload File <ChevronRight size={14} />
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
                  taskTitle: "Exam Output",
                  description: "",
                };
                const file = s.files?.[0];
                const releasedScore = getReleasedScore(s);
                const isReleased = isSubmissionOfficiallyReleased(s);

                return (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E4E7EE] p-1.5 shadow-xs">
                        <SkillIcon skill={s.skill_area} className="h-8 w-8 object-contain" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-[#1D2433] text-sm">
                            {domain.name}
                          </h4>
                          <StatusChip status={s.status} />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#667085] tabular-nums">
                          {file?.original_name && (
                            <span className="font-mono text-[#1D2433] font-medium truncate max-w-[200px] sm:max-w-xs">
                              {file.original_name}
                            </span>
                          )}
                          <span>&middot;</span>
                          <span>
                            {new Date(s.submitted_at || s.created_at).toLocaleDateString()} at{" "}
                            {new Date(s.submitted_at || s.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#F1F5F9]">
                      {releasedScore !== null ? (
                        <div className="text-left sm:text-right">
                          <div className="text-[11px] text-[#667085] font-semibold">
                            Official Score
                          </div>
                          <div className="font-mono text-base font-extrabold text-[#0A6B0A] tabular-nums">
                            {releasedScore.toFixed(1)}{" "}
                            <span className="text-xs text-[#64748B]">/ {maxPointsOf(s.final_score)}</span>
                          </div>
                        </div>
                      ) : ["provisional", "graded", "confirmed"].includes(s.status) ? (
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                          Awaiting Official Release
                        </span>
                      ) : null}

                      <div className="flex items-center gap-2">
                        {isReleased && (
                          <Link
                            href={`/student/results?id=${s.id}`}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#2A4AA8] bg-white px-3.5 py-2 text-xs font-bold text-[#2A4AA8] hover:bg-[#2A4AA8]/5 transition-colors"
                          >
                            <span>Results</span>
                            <ExternalLink size={12} />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectSubmission(s.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2A4AA8] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
                        >
                          <span>View Progress</span>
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
  const releasedScore = getReleasedScore(submission);
  const isOfficiallyReleased = isSubmissionOfficiallyReleased(submission);

  return (
    <AppShell role="student" title="Submission Tracking">
      <div className="mb-4 flex items-center gap-2 text-sm text-[#667085]">
        <button
          type="button"
          onClick={handleBackToAll}
          className="min-h-[44px] hover:text-[#2A4AA8] font-medium flex items-center gap-1 text-[#667085] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>All Submissions</span>
        </button>
        <ChevronRight size={14} />
        <span className="font-medium text-[#1D2433] truncate">
          {domainInfo?.name ?? "Submission"}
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
                      <Cpu size={14} className="shrink-0" />
                      <span>Evaluating submission against rubric criteria...</span>
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-xs font-semibold tabular-nums">
                  {done ? (
                    <span className="text-[#0A6B0A]">Done</span>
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
              <div className="flex items-center gap-2">
                {submission?.skill_area && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white border border-[#E4E7EE] p-1 shadow-xs">
                    <SkillIcon skill={submission.skill_area} className="h-5 w-5 object-contain" />
                  </div>
                )}
                <h3 className="text-sm font-bold text-[#1D2433]">Submission Info</h3>
              </div>
              {domainInfo && (
                <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-mono font-semibold text-[#475569] border border-[#E2E8F0]">
                  {domainInfo.badge}
                </span>
              )}
            </div>
            <div className="mt-3 space-y-2.5 text-xs border-t border-[#F1F5F9] pt-3 tabular-nums">
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">Skill Area</span>
                <span className="font-bold text-[#1D2433]">
                  {domainInfo?.name ?? submission?.skill_area ?? "-"}
                </span>
              </div>
              {submission?.files?.[0]?.original_name && (
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[#667085] shrink-0">File</span>
                  <span className="font-mono font-medium text-[#1D2433] text-right truncate max-w-[180px]">
                    {submission.files[0].original_name}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">Reference</span>
                <span className="font-mono text-xs text-[#94A3B8]">#{submissionId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#667085]">Status</span>
                <StatusChip status={submission?.status} />
              </div>
              {releasedScore !== null ? (
                <div className="flex justify-between items-center">
                  <span className="text-[#667085]">Official Score</span>
                  <span className="font-mono font-extrabold text-[#0A6B0A]">
                    {releasedScore} <span className="text-xs text-[#94A3B8]">/{maxPointsOf(submission?.final_score)}</span>
                  </span>
                </div>
              ) : ["provisional", "graded", "confirmed"].includes(submission?.status) ? (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-medium text-amber-900">
                  Evaluation is under academic review. Official scores and approved feedback will appear after formal release.
                </div>
              ) : null}
            </div>
          </div>

          {isOfficiallyReleased && submission?.final_score?.proctor_feedback && (
            <div className="rounded-xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#1D2433]">Approved Evaluator Feedback</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#475569] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
                {submission.final_score.proctor_feedback}
              </p>
            </div>
          )}

          {isOfficiallyReleased && (
            <Link
              href={`/student/results?id=${submissionId}`}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1E3576] transition-all"
            >
              <span>View Official Results Sheet</span>
              <ChevronRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}
