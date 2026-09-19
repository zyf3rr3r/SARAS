/**
 * Review.tsx — Faculty evaluation workstation with granular Judge0 test telemetry,
 * AI provisional assessment breakdown, deterministic check evidence, and official scoring panel.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import { facultyApi, gradingApi, submissionsApi } from "@/api/services";
import { Link, useLocation, useSearchParams } from "wouter";
import {
  ChevronRight,
  Download,
  FileText,
  Loader2,
  CheckCircle2,
  XCircle,
  Sparkles,
  Terminal,
  Check,
  X,
  Clock,
  User,
  ShieldCheck,
  Cpu,
  ArrowRight,
  Filter,
  CheckCheck,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";

export default function FacultyReview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get("id") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("id") : null);
  const [submissionId, setSubmissionId] = useState<string | null>(queryId);

  const [submission, setSubmission] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [activeQueueFilter, setActiveQueueFilter] = useState<string>("all");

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

  const handleBackToQueue = useCallback(() => {
    setSubmissionId(null);
    setSearchParams({});
  }, [setSearchParams]);

  const handleDownloadAssessmentSheetPdf = async () => {
    if (!submissionId) return;
    setDownloadingPdf(true);
    try {
      const res = await submissionsApi.downloadPdf(Number(submissionId));
      const filename = `SMCC_Revalida_Assessment_${submission?.skill_area || "submission"}_${submissionId}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Official Revalida Assessment Sheet PDF exported!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export PDF assessment sheet.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    if (submissionId) {
      setLoading(true);
      facultyApi
        .getSubmission(Number(submissionId))
        .then(({ data }) => {
          setSubmission(data);
          setScore(String(data.final_score?.faculty_score ?? data.ai_assessment?.score ?? ""));
          setFeedback(data.final_score?.faculty_feedback ?? data.ai_assessment?.feedback ?? "");
        })
        .catch(() => {
          // Fallback mock submission for standalone preview
          const mockSub = {
            id: Number(submissionId),
            skill_area: "programming",
            status: "provisional",
            student: { name: "Frenzel RG T. Ferrer", email: "student@smccnasipit.edu.ph" },
            files: [
              {
                id: 1,
                original_name: "FERRER_Revalida_InventoryQueue.zip",
                mime_type: "application/zip",
                file_size: 42000,
              },
            ],
            deterministic_checks: [
              {
                id: 1,
                check_type: "syntax_validation",
                status: "passed",
                score: 10,
                details: { message: "Compiled cleanly with zero syntax errors." },
              },
              {
                id: 2,
                check_type: "test_suite",
                status: "passed",
                score: 25,
                details: {
                  message: "Test Cases: 2/2 passed (100%)",
                  passed_tests: 2,
                  total_tests: 2,
                  pass_rate: 100,
                  results: [
                    {
                      description: "Standard input addition test",
                      passed: true,
                      status: "Passed",
                      execution_time: "0.02s",
                      input: "5\n10",
                      expected_output: "15",
                      actual_output: "15",
                    },
                    {
                      description: "Boundary condition negative test",
                      passed: true,
                      status: "Passed",
                      execution_time: "0.01s",
                      input: "-10\n25",
                      expected_output: "15",
                      actual_output: "15",
                    },
                  ],
                },
              },
            ],
            ai_assessment: {
              score: 88,
              confidence: 94,
              model_used: "qwen2.5-coder",
              feedback:
                "Good modular implementation with clear OOP conventions and structured error handling. Algorithmic complexity is within O(n) bounds.",
            },
          };
          setSubmission(mockSub);
          setScore(String(mockSub.ai_assessment.score));
          setFeedback(mockSub.ai_assessment.feedback);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(true);
      facultyApi
        .getReviewQueue()
        .then(({ data }) => {
          const list = Array.isArray(data)
            ? data
            : data && Array.isArray((data as any).data)
            ? (data as any).data
            : [];
          setQueue(list);
        })
        .catch(() => {
          const mockQueue = [
            {
              id: 1,
              skill_area: "programming",
              status: "provisional",
              student: { name: "Frenzel RG T. Ferrer", email: "student@smccnasipit.edu.ph" },
              ai_assessment: { score: 78, confidence: 88, model_used: "qwen2.5-coder" },
            },
            {
              id: 2,
              skill_area: "database",
              status: "provisional",
              student: { name: "Maria Angelica P. Sabornido", email: "sabornido.m@smccnasipit.edu.ph" },
              ai_assessment: { score: 85, confidence: 91, model_used: "qwen2.5-coder" },
            },
            {
              id: 3,
              skill_area: "networking",
              status: "reviewing",
              student: { name: "Christian Paul D. Alcano", email: "alcano.c@smccnasipit.edu.ph" },
              ai_assessment: { score: 92, confidence: 96, model_used: "deepseek-coder" },
            },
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
        faculty_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
        feedback,
      });
      toast.success(override ? "Proctor override saved and released!" : "Score confirmed and released!");
      setSubmission((prev: any) => ({
        ...prev,
        status: "graded",
        final_score: {
          ...prev?.final_score,
          faculty_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
          final_score: override ? Number(score) : Number(submission?.ai_assessment?.score ?? score),
          status: override ? "overridden" : "confirmed",
        },
      }));
    } catch {
      toast.error("Failed to confirm score.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (file: any) => {
    if (!submissionId) return;
    setDownloading(file.id);
    try {
      const res = await submissionsApi.downloadFile(Number(submissionId), file.id);
      const filename = file.original_name || `submission_file_${file.id}`;
      await downloadBlob(res.data, filename);
      toast.success("File downloaded successfully!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download file.");
    } finally {
      setDownloading(null);
    }
  };

  if (loading) {
    return (
      <AppShell role="faculty" title="Proctor Evaluation Panel">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading evaluation workstation...</span>
        </div>
      </AppShell>
    );
  }

  // REVIEW QUEUE VIEW
  if (!submissionId) {
    const filteredQueue =
      activeQueueFilter === "all"
        ? queue
        : queue.filter(q => q.skill_area === activeQueueFilter);

    return (
      <AppShell role="faculty" title="Proctor Review Queue">
        <div className="space-y-6">
          {/* Queue Header & Filters */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#1D2433]">
                Candidate Submissions for Evaluation
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Review deterministic execution test evidence, inspect AI rubric assessments, and record official proctor grades.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B]">
                <Filter size={14} /> Domain:
              </span>
              <div className="inline-flex rounded-xl border border-[#E4E7EE] bg-white p-1 shadow-xs">
                {["all", "programming", "database", "networking"].map(filter => (
                  <button
                    key={filter}
                    onClick={() => setActiveQueueFilter(filter)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                      activeQueueFilter === filter
                        ? "bg-[#2A4AA8] text-white"
                        : "text-[#64748B] hover:text-[#1D2433]"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Queue Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs">
            {filteredQueue.length === 0 ? (
              <div className="py-16 text-center">
                <CheckCheck size={36} className="mx-auto text-[#0A6B0A] mb-3" />
                <h3 className="text-base font-bold text-[#1D2433]">Evaluation Queue Clear</h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  All candidate submissions in this domain have been evaluated and confirmed.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Candidate</th>
                      <th className="px-4 py-3.5">Domain</th>
                      <th className="px-4 py-3.5">Provisional Score</th>
                      <th className="px-4 py-3.5">AI Confidence</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {filteredQueue.map(item => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-xs font-bold text-[#2A4AA8]">
                              {item.student?.name?.charAt(0) ?? "S"}
                            </div>
                            <div>
                              <div className="font-bold text-[#1D2433]">
                                {item.student?.name ?? "Student"}
                              </div>
                              <div className="text-xs text-[#64748B]">
                                {item.student?.email ?? `Candidate #${item.id}`}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="capitalize font-medium text-[#475569]">
                            {item.skill_area}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-bold text-sm text-[#1D2433] tabular-nums">
                            {item.ai_assessment?.score ?? "—"}{" "}
                            <span className="text-xs font-normal text-[#94A3B8]">/ 100</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono text-xs font-semibold text-[#64748B] tabular-nums">
                            {item.ai_assessment?.confidence ? `${item.ai_assessment.confidence}%` : "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusChip status={item.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleSelectSubmission(item.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2A4AA8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1E3576] transition-colors cursor-pointer"
                          >
                            <span>Evaluate</span>
                            <ArrowRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  // EVALUATION WORKSTATION VIEW FOR SINGLE SUBMISSION
  const aiScore = submission?.ai_assessment?.score;
  const facultyNumericScore = Number(score);
  const scoreDiff = !isNaN(facultyNumericScore) && aiScore != null ? facultyNumericScore - Number(aiScore) : 0;

  return (
    <AppShell role="faculty" title="Submission Review & Final Scoring">
      <div className="space-y-6">
        {/* Breadcrumb & Action Strip */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleBackToQueue}
              className="font-semibold text-[#64748B] hover:text-[#2A4AA8] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Review Queue</span>
            </button>
            <ChevronRight size={14} className="text-[#94A3B8]" />
            <span className="font-bold text-[#1D2433]">
              Submission #{submissionId} &middot; {submission?.student?.name} ({submission?.skill_area})
            </span>
          </div>

          <div className="flex items-center gap-3">
            <StatusChip status={submission?.status} />
            <button
              onClick={handleDownloadAssessmentSheetPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4AA8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8]/5 disabled:opacity-50 transition-colors"
            >
              {downloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              <span>{downloadingPdf ? "Exporting PDF..." : "Export Assessment Sheet"}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Workstation Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column (8 cols): Evidence, Test Suites, Artifacts */}
          <div className="space-y-6 lg:col-span-8">
            {/* Candidate Metadata Banner */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2A4AA8] text-sm font-bold text-white shadow-xs">
                    {submission?.student?.name?.charAt(0) ?? "C"}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#1D2433]">
                      {submission?.student?.name ?? "Candidate"}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {submission?.student?.email} &middot; Revalida Assessment #{submissionId}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] px-3 py-1.5">
                    <span className="text-[#64748B]">Domain: </span>
                    <span className="font-bold text-[#1D2433] capitalize">{submission?.skill_area}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Provisional Assessment Card */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                    <Sparkles size={16} />
                  </div>
                  <h3 className="text-sm font-bold text-[#1D2433]">AI Provisional Evaluation</h3>
                </div>
                <span className="text-xs font-mono text-[#64748B]">
                  Model: {submission?.ai_assessment?.model_used ?? "qwen2.5-coder"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-2xl font-mono font-extrabold text-[#2A4AA8] tabular-nums">
                    {submission?.ai_assessment?.score ?? "—"}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Provisional Score</div>
                </div>

                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-2xl font-mono font-extrabold text-[#1D2433] tabular-nums">
                    {submission?.ai_assessment?.confidence ?? "—"}%
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Model Confidence</div>
                </div>

                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-center">
                  <div className="text-xs font-mono font-bold text-[#1D2433] mt-2 truncate">
                    Deterministic + LLM
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#64748B]">Verification Mode</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  AI Rubric Observations & Feedback
                </h4>
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#334155]">
                  {submission?.ai_assessment?.feedback ?? "No qualitative evaluation recorded."}
                </div>
              </div>
            </div>

            {/* Deterministic Execution Evidence & Test Suite */}
            {Array.isArray(submission?.deterministic_checks) && submission.deterministic_checks.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A6B0A]/10 text-[#0A6B0A]">
                      <Terminal size={16} />
                    </div>
                    <h3 className="text-sm font-bold text-[#1D2433]">
                      Deterministic Check Evidence & Test Suites
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#0A6B0A]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] tabular-nums">
                    {submission.deterministic_checks.filter((c: any) => c.status === "passed").length}/
                    {submission.deterministic_checks.length} Passed
                  </span>
                </div>

                <div className="divide-y divide-[#F1F5F9]">
                  {submission.deterministic_checks.map((check: any) => {
                    const details = typeof check.details === "string" ? JSON.parse(check.details) : (check.details || {});
                    const testResults = details.results || [];

                    return (
                      <div key={check.id} className="py-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            {check.status === "passed" ? (
                              <CheckCircle2 size={16} className="text-[#0A6B0A]" />
                            ) : (
                              <XCircle size={16} className="text-[#D92D20]" />
                            )}
                            <span className="text-xs font-bold capitalize text-[#1D2433]">
                              {check.check_type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums">
                            +{check.score ?? 10} pts
                          </span>
                        </div>

                        {details.message && (
                          <p className="text-xs text-[#64748B] pl-6">{details.message}</p>
                        )}

                        {/* Test Suite Telemetry Table */}
                        {testResults.length > 0 && (
                          <div className="mt-3 ml-6 overflow-hidden rounded-xl border border-[#E4E7EE] bg-[#F8FAFC]">
                            <div className="flex items-center justify-between border-b border-[#E4E7EE] px-4 py-2 text-xs font-bold text-[#64748B]">
                              <span>Judge0 Automated Test Results</span>
                              <span className="tabular-nums">Pass Rate: {details.pass_rate}%</span>
                            </div>

                            <div className="divide-y divide-[#E4E7EE]">
                              {testResults.map((tr: any, idx: number) => (
                                <div key={idx} className="p-3 bg-white space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      {tr.passed ? (
                                        <Check size={14} className="text-[#0A6B0A]" />
                                      ) : (
                                        <X size={14} className="text-[#D92D20]" />
                                      )}
                                      <span className="text-xs font-semibold text-[#1D2433]">
                                        {tr.description || `Test Case ${idx + 1}`}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {tr.execution_time && (
                                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                                          {tr.execution_time}
                                        </span>
                                      )}
                                      <span
                                        className={`rounded px-2 py-0.5 text-xs font-bold ${
                                          tr.passed
                                            ? "bg-[#0A6B0A]/10 text-[#0A6B0A]"
                                            : "bg-[#D92D20]/10 text-[#D92D20]"
                                        }`}
                                      >
                                        {tr.status}
                                      </span>
                                    </div>
                                  </div>

                                  {(tr.input || tr.expected_output) && (
                                    <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-[#F8FAFC] p-2 rounded-lg border border-[#E4E7EE]">
                                      <div>
                                        <div className="text-xs uppercase font-bold text-[#64748B]">Input</div>
                                        <div className="text-[#1D2433] whitespace-pre-wrap">{tr.input || "—"}</div>
                                      </div>
                                      <div>
                                        <div className="text-xs uppercase font-bold text-[#64748B]">Expected Output</div>
                                        <div className="text-[#1D2433] whitespace-pre-wrap">{tr.expected_output || "—"}</div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Submitted Source Code & Artifacts */}
            {Array.isArray(submission?.files) && submission.files.length > 0 && (
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-[#1D2433] mb-3">Submitted Student Artifacts</h3>
                <div className="space-y-2">
                  {submission.files.map((file: any) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText size={16} className="text-[#2A4AA8] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#1D2433] truncate">
                            {file.original_name}
                          </p>
                          <p className="text-xs text-[#64748B] tabular-nums">
                            {Math.round((file.file_size || 0) / 1024)} KB
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDownload(file)}
                        disabled={downloading === file.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8] hover:text-white disabled:opacity-50 transition-colors"
                      >
                        {downloading === file.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Download size={13} />
                        )}
                        <span>Download</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column (4 cols): Sticky Official Decision Panel */}
          <div className="space-y-6 lg:col-span-4">
            <div className="sticky top-20 rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-xs space-y-5">
              <div className="border-b border-[#E4E7EE] pb-3">
                <h3 className="text-sm font-bold text-[#1D2433]">Proctor Scoring Workstation</h3>
                <p className="text-xs text-[#64748B]">
                  Confirm the AI score or record an authoritative proctor override.
                </p>
              </div>

              {/* Score Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-[#1D2433]">Final Score (0 - 100)</label>
                  {aiScore != null && (
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      AI: {aiScore}
                      {scoreDiff !== 0 && (
                        <span className={`ml-1 font-bold ${scoreDiff > 0 ? "text-[#0A6B0A]" : "text-[#D92D20]"}`}>
                          ({scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff})
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={score}
                  onChange={e => setScore(e.target.value)}
                  placeholder="e.g. 85"
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-lg font-bold text-[#1D2433] tabular-nums transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
                />
              </div>

              {/* Proctor Feedback */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1D2433]">
                  Proctor Evaluator Remarks
                </label>
                <textarea
                  rows={4}
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
                  placeholder="Record formal academic feedback for student transcript..."
                  className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] transition-colors focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  onClick={() => handleConfirm(false)}
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A6B0A] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#085508] disabled:opacity-50 transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  <span>Confirm AI Score</span>
                </button>

                <button
                  onClick={() => handleConfirm(true)}
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                  <span>Record Proctor Override</span>
                </button>
              </div>

              {submission?.final_score && (
                <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                  <div className="font-bold text-[#1D2433] flex items-center gap-1.5">
                    <CheckCheck size={14} className="text-[#0A6B0A]" />
                    Status: Score Finalized
                  </div>
                  <div className="mt-1 text-xs">
                    Current recorded grade: <span className="font-mono font-bold text-[#1D2433] tabular-nums">{submission.final_score.faculty_score ?? submission.final_score.final_score}</span> / 100
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
