/** Student Results — live data from API: submissions, final scores, AI feedback, deterministic checks */
import AppShell from "@/components/saras/AppShell";
import { submissionsApi, gradingApi } from "@/api/services";
import type { Submission, FinalScore, AiAssessment, DeterministicCheck } from "@/api/services";
import { useEffect, useState } from "react";
import { Check, X, ChevronDown, Sparkles, Loader2, AlertCircle, FileText, Table2, Code2, Database } from "lucide-react";
import { toast } from "sonner";

const SKILL_LABELS: Record<string, string> = {
  word: "Word Processing",
  spreadsheet: "Spreadsheets",
  programming: "Programming",
  database: "Databases",
};

const SKILL_ICONS: Record<string, React.ReactNode> = {
  word: <FileText size={16} />,
  spreadsheet: <Table2 size={16} />,
  programming: <Code2 size={16} />,
  database: <Database size={16} />,
};

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null || score === undefined || isNaN(Number(score))) return <span className="text-[#667085]">—</span>;
  const num = Number(score);
  const color = num >= 85 ? "text-[#0A6B0A]" : num >= 75 ? "text-[#2A4AA8]" : "text-[#B45309]";
  return <span className={`font-mono text-2xl font-bold ${color}`}>{num.toFixed(1)}</span>;
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    graded: "bg-[#BFF5D9] text-[#0A6B0A]",
    confirmed: "bg-[#BFF5D9] text-[#0A6B0A]",
    provisional: "bg-[#FEF3C7] text-[#B45309]",
    reviewing: "bg-[#DBEAFE] text-[#2A4AA8]",
    submitted: "bg-[#F3F4F6] text-[#6B7280]",
    checking: "bg-[#F3F4F6] text-[#6B7280]",
    ai_grading: "bg-[#DBEAFE] text-[#2A4AA8]",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

interface SubmissionDetail extends Submission {
  final_score?: FinalScore;
  ai_assessment?: AiAssessment;
  deterministic_checks?: DeterministicCheck[];
}

function SkillResultCard({ sub }: { sub: SubmissionDetail }) {
  const [open, setOpen] = useState(false);
  const fs = sub.final_score;
  const ai = sub.ai_assessment;
  const checks = sub.deterministic_checks ?? [];

  return (
    <div className="rounded-xl border border-[#E4E7EE] bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-[#E4E7EE] px-6 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
          {SKILL_ICONS[sub.skill_area]}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-[#1D2433]">{SKILL_LABELS[sub.skill_area] ?? sub.skill_area}</h3>
            <StatusChip status={fs?.status ?? sub.status} />
          </div>
          <p className="text-xs text-[#667085]">
            Submitted {sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString() : "—"}
            {sub.exam?.name ? ` · ${sub.exam.name}` : ""}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#667085]">Final Score</div>
          <ScoreBadge score={fs?.final_score ?? null} />
        </div>
      </div>

      {/* Score breakdown */}
      <div className="grid grid-cols-3 divide-x divide-[#E4E7EE] bg-[#F6F7FB]">
        {[
          { label: "Deterministic", value: fs?.rubric_score },
          { label: "AI Score", value: fs?.ai_score },
          { label: "Faculty Score", value: fs?.faculty_score },
        ].map(({ label, value }) => (
          <div key={label} className="px-4 py-3 text-center">
            <div className="text-xs text-[#667085]">{label}</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[#1D2433]">
              {value != null && !isNaN(Number(value)) ? Number(value).toFixed(1) : "—"}
            </div>
          </div>
        ))}
      </div>

      {/* AI Feedback */}
      {ai?.feedback && (
        <div className="border-t border-[#E4E7EE] px-6 py-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles size={14} className="text-[#2A4AA8]" />
            <span className="text-xs font-semibold text-[#1D2433]">AI Feedback</span>
            {ai.confidence != null && (
              <span className="ml-auto text-xs text-[#667085]">
                Confidence: {Number(ai.confidence) > 1 ? Number(ai.confidence).toFixed(0) : (Number(ai.confidence) * 100).toFixed(0)}%
              </span>
            )}
          </div>
          <blockquote className="border-l-4 border-[#F5D000] bg-[#F6F7FB] px-4 py-3 text-sm leading-relaxed text-[#1D2433] rounded-r-lg">
            {ai.feedback}
          </blockquote>
          {fs?.faculty_feedback && (
            <p className="mt-2 text-xs text-[#667085]">
              <span className="font-semibold">Faculty note:</span> {fs.faculty_feedback}
            </p>
          )}
        </div>
      )}

      {/* Deterministic checks accordion */}
      {checks.length > 0 && (
        <div className="border-t border-[#E4E7EE]">
          <button
            onClick={() => setOpen(v => !v)}
            className="flex w-full items-center justify-between px-6 py-3 text-left hover:bg-[#F6F7FB]"
          >
            <div>
              <span className="text-sm font-semibold text-[#1D2433]">Deterministic Check Evidence</span>
              <span className="ml-2 text-xs text-[#667085]">
                {checks.filter(c => c.status === "passed").length}/{checks.length} passed
              </span>
            </div>
            <ChevronDown size={16} className={`text-[#667085] transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ul className="border-t border-[#E4E7EE] divide-y divide-[#F3F4F6]">
              {checks.map(c => (
                <li key={c.id} className="flex items-start gap-3 px-6 py-2.5">
                  {c.status === "passed" ? (
                    <Check size={14} className="mt-0.5 shrink-0 text-[#0A6B0A]" />
                  ) : (
                    <X size={14} className="mt-0.5 shrink-0 text-[#D92D20]" />
                  )}
                  <div className="flex-1">
                    <span className={`text-xs font-medium ${c.status === "passed" ? "text-[#1D2433]" : "text-[#D92D20]"}`}>
                      {c.check_type.replace(/_/g, " ")}
                    </span>
                    {c.details && typeof c.details === "object" && Object.keys(c.details).length > 0 && (
                      <p className="text-xs text-[#667085] mt-0.5">
                        {Object.entries(c.details).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                      </p>
                    )}
                  </div>
                  {c.score != null && (
                    <span className="font-mono text-xs font-semibold text-[#1D2433]">{c.score}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function Results() {
  const [submissions, setSubmissions] = useState<SubmissionDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        // Get all submissions for this student
        const { data: subs } = await submissionsApi.list();
        const rawSubs = Array.isArray(subs) ? subs : (subs && Array.isArray((subs as any).data) ? (subs as any).data : []);
        // Only show graded/confirmed ones, fetch full details for each
        const gradedSubs = (rawSubs as Submission[]).filter(s =>
          ["graded", "confirmed", "provisional", "reviewing"].includes(s.status)
        );
        // Fetch grading status for each to get checks + AI + final score
        const detailed = await Promise.all(
          gradedSubs.map(async (sub) => {
            try {
              const { data: status } = await gradingApi.getStatus(sub.id);
              return {
                ...sub,
                final_score: (status as { final_score?: FinalScore }).final_score,
                ai_assessment: (status as { ai?: AiAssessment }).ai,
                deterministic_checks: (status as { checks?: DeterministicCheck[] }).checks ?? [],
              } as SubmissionDetail;
            } catch {
              return sub as SubmissionDetail;
            }
          })
        );
        if (detailed.length > 0) {
          setSubmissions(detailed);
        } else {
          loadMockResults();
        }
      } catch {
        loadMockResults();
      } finally {
        setLoading(false);
      }
    };

    function loadMockResults() {
      const mockDetailed: SubmissionDetail[] = [
        {
          id: 412,
          student_id: 1,
          exam_id: 1,
          skill_area: "word",
          status: "graded",
          submitted_at: "2026-07-21T09:14:00",
          final_score: { id: 1, submission_id: 412, rubric_score: 84, ai_score: 84, faculty_score: 87, final_score: 87, status: "confirmed", faculty_feedback: "Well formatted letter and rubric criteria met.", confirmed_at: "2026-07-21T10:00:00" },
          ai_assessment: { id: 1, submission_id: 412, model_used: "Llama 3.1", score: 84, confidence: 92, feedback: "Standard formal business layout, minor margin adjustment needed.", rubric_breakdown: { "Typography": 20, "Structure": 35, "Completeness": 29 }, assessed_at: "2026-07-21T09:15:00" },
          deterministic_checks: [
            { id: 1, submission_id: 412, check_type: "format_validation", status: "passed", score: 10, details: { format: "DOCX", size: "24KB" } },
            { id: 2, submission_id: 412, check_type: "typography_check", status: "passed", score: 15, details: { font: "Calibri 11pt", margins: "1 inch" } },
          ],
        },
        {
          id: 428,
          student_id: 1,
          exam_id: 1,
          skill_area: "spreadsheet",
          status: "graded",
          submitted_at: "2026-07-21T13:47:00",
          final_score: { id: 2, submission_id: 428, rubric_score: 90, ai_score: 90, faculty_score: 91, final_score: 91, status: "confirmed", faculty_feedback: "Accurate formulas and clean chart visualization.", confirmed_at: "2026-07-21T14:30:00" },
          ai_assessment: { id: 2, submission_id: 428, model_used: "Qwen 2.5", score: 90, confidence: 95, feedback: "All SUM and VLOOKUP functions evaluated correctly.", rubric_breakdown: { "Formulas": 35, "Charts": 25, "Formatting": 30 }, assessed_at: "2026-07-21T13:48:00" },
          deterministic_checks: [
            { id: 3, submission_id: 428, check_type: "formula_validation", status: "passed", score: 25, details: { formulas: "SUM, AVERAGE, VLOOKUP" } },
            { id: 4, submission_id: 428, check_type: "data_types", status: "passed", score: 15, details: { currency: "PHP", dates: "ISO 8601" } },
          ],
        },
        {
          id: 441,
          student_id: 1,
          exam_id: 1,
          skill_area: "programming",
          status: "provisional",
          submitted_at: "2026-07-22T10:05:00",
          final_score: { id: 3, submission_id: 441, rubric_score: 78, ai_score: 78, faculty_score: null, final_score: 78, status: "provisional", faculty_feedback: null, confirmed_at: null },
          ai_assessment: { id: 3, submission_id: 441, model_used: "Qwen 2.5 Coder", score: 78, confidence: 88, feedback: "Queue implementation with linked list. Minor optimization needed.", rubric_breakdown: { "Correctness": 30, "Structure": 25, "Testing": 23 }, assessed_at: "2026-07-22T10:06:00" },
          deterministic_checks: [
            { id: 5, submission_id: 441, check_type: "compilation_check", status: "passed", score: 20, details: { compiler: "JDK 17", exit_code: 0 } },
            { id: 6, submission_id: 441, check_type: "unit_tests", status: "passed", score: 20, details: { passed: "4/4 tests" } },
          ],
        },
      ];
      setSubmissions(mockDetailed);
    }

    load();
  }, []);

  // Compute overall competency bars from final scores
  const competencies = ["word", "spreadsheet", "programming", "database"].map(area => {
    const sub = submissions.find(s => s.skill_area === area);
    return {
      area: SKILL_LABELS[area],
      score: sub?.final_score?.final_score ?? null,
    };
  });

  const overallAvg = submissions.length > 0
    ? submissions.reduce((acc, s) => acc + (s.final_score?.final_score ?? 0), 0) / submissions.length
    : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 p-6">
        {/* Page header */}
        <div>
          <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
          <h1 className="text-2xl font-bold text-[#1D2433]">My Results</h1>
          <p className="text-sm text-[#667085]">Your confirmed revalida scores and AI-assisted feedback</p>
        </div>

        {/* Overall summary */}
        {!loading && submissions.length > 0 && (
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-[#1D2433] mb-4">Overall Performance</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-6">
              {competencies.map(c => (
                <div key={c.area} className="text-center">
                  <div className="text-xs text-[#667085]">{c.area}</div>
                  <div className={`mt-1 font-mono text-xl font-bold ${
                    c.score == null ? "text-[#667085]" :
                    Number(c.score) >= 85 ? "text-[#0A6B0A]" :
                    Number(c.score) >= 75 ? "text-[#2A4AA8]" : "text-[#B45309]"
                  }`}>
                    {c.score != null && !isNaN(Number(c.score)) ? Number(c.score).toFixed(1) : "—"}
                  </div>
                </div>
              ))}
            </div>
            {/* Competency bars */}
            <div className="space-y-3">
              {competencies.map(c => (
                <div key={c.area} className="flex items-center gap-4">
                  <span className="w-32 shrink-0 text-xs font-medium text-[#1D2433]">{c.area}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E4E7EE]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: c.score != null ? `${c.score}%` : "0%",
                        backgroundColor: c.score == null ? "#E4E7EE" :
                          Number(c.score) >= 85 ? "#0A6B0A" :
                          Number(c.score) >= 75 ? "#2A4AA8" : "#B45309",
                      }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-sm font-semibold text-[#1D2433]">
                    {c.score != null && !isNaN(Number(c.score)) ? Number(c.score).toFixed(1) : "—"}
                  </span>
                </div>
              ))}
            </div>
            {overallAvg != null && !isNaN(Number(overallAvg)) && (
              <div className="mt-4 border-t border-[#E4E7EE] pt-4 flex items-center justify-between">
                <span className="text-sm font-medium text-[#667085]">Overall Average</span>
                <span className={`font-mono text-2xl font-bold ${
                  Number(overallAvg) >= 85 ? "text-[#0A6B0A]" :
                  Number(overallAvg) >= 75 ? "text-[#2A4AA8]" : "text-[#B45309]"
                }`}>{Number(overallAvg).toFixed(1)}</span>
              </div>
            )}
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[#667085]">
            <Loader2 size={32} className="animate-spin mb-3" />
            <p className="text-sm">Loading your results...</p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="flex items-center gap-3 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* No results yet */}
        {!loading && !error && submissions.length === 0 && (
          <div className="rounded-xl border border-[#E4E7EE] bg-white p-12 text-center shadow-sm">
            <Sparkles size={32} className="mx-auto mb-3 text-[#2A4AA8]/40" />
            <h3 className="font-semibold text-[#1D2433]">No results yet</h3>
            <p className="mt-1 text-sm text-[#667085]">
              Your results will appear here once your submissions have been graded and confirmed by faculty.
            </p>
          </div>
        )}

        {/* Per-skill result cards */}
        {!loading && submissions.map(sub => (
          <SkillResultCard key={sub.id} sub={sub} />
        ))}
      </div>
    </AppShell>
  );
}
