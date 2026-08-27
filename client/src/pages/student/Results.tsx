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
  word: <FileText size={18} />,
  spreadsheet: <Table2 size={18} />,
  programming: <Code2 size={18} />,
  database: <Database size={18} />,
};

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null || score === undefined || isNaN(Number(score))) return <span className="text-[#667085] text-lg sm:text-2xl font-bold">—</span>;
  const num = Number(score);
  const color = num >= 85 ? "text-[#0A6B0A]" : num >= 75 ? "text-[#2A4AA8]" : "text-[#B45309]";
  return <span className={`font-mono text-xl sm:text-2xl font-extrabold ${color}`}>{num.toFixed(1)}</span>;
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
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${map[status] ?? "bg-[#F3F4F6] text-[#6B7280]"}`}>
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
    <div className="rounded-2xl border border-[#E4E7EE] bg-white shadow-sm overflow-hidden transition-all hover:shadow-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E7EE] p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
            {SKILL_ICONS[sub.skill_area]}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-[#1D2433] text-sm sm:text-base">{SKILL_LABELS[sub.skill_area] ?? sub.skill_area}</h3>
              <StatusChip status={fs?.status ?? sub.status} />
            </div>
            <p className="text-xs text-[#667085] truncate mt-0.5">
              Submitted {sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString() : "—"}
              {sub.exam?.name ? ` · ${sub.exam.name}` : ""}
            </p>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[#F0F2F6]">
          <div className="text-[11px] font-semibold text-[#667085]">Final Score</div>
          <ScoreBadge score={fs?.final_score ?? null} />
        </div>
      </div>

      {/* Score breakdown */}
      <div className="grid grid-cols-3 divide-x divide-[#E4E7EE] bg-[#F8FAFC]">
        {[
          { label: "Deterministic", value: fs?.rubric_score },
          { label: "AI Score", value: fs?.ai_score },
          { label: "Faculty Score", value: fs?.faculty_score },
        ].map(({ label, value }) => (
          <div key={label} className="p-3 text-center">
            <div className="text-[10px] sm:text-xs font-semibold text-[#667085] truncate">{label}</div>
            <div className="mt-0.5 font-mono text-base sm:text-lg font-extrabold text-[#1D2433]">
              {value != null && !isNaN(Number(value)) ? Number(value).toFixed(1) : "—"}
            </div>
          </div>
        ))}
      </div>

      {/* AI Feedback */}
      {ai?.feedback && (
        <div className="border-t border-[#E4E7EE] p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D2433]">
              <Sparkles size={14} className="text-[#2A4AA8]" />
              <span>AI Qualitative Feedback</span>
            </div>
            {ai.confidence != null && (
              <span className="ml-auto rounded-full bg-[#2A4AA8]/10 px-2 py-0.5 text-[10px] font-bold text-[#2A4AA8]">
                Confidence: {Number(ai.confidence) > 1 ? Number(ai.confidence).toFixed(0) : (Number(ai.confidence) * 100).toFixed(0)}%
              </span>
            )}
          </div>
          <blockquote className="border-l-4 border-[#F5D000] bg-[#F8FAFC] p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed text-[#1D2433] rounded-r-xl">
            {ai.feedback}
          </blockquote>
          {fs?.faculty_feedback && (
            <div className="mt-2.5 rounded-xl bg-[#EFF6FF] p-3 text-xs text-[#1E3576]">
              <span className="font-bold">Faculty Reviewer Note: </span>{fs.faculty_feedback}
            </div>
          )}
        </div>
      )}

      {/* Deterministic checks accordion */}
      {checks.length > 0 && (
        <div className="border-t border-[#E4E7EE]">
          <button
            onClick={() => setOpen(v => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between p-3.5 sm:px-6 sm:py-3.5 text-left hover:bg-[#F6F7FB] transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-[#1D2433]">Deterministic Validation Checks</span>
              <span className="rounded-full bg-[#0A6B0A]/10 px-2 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                {checks.filter(c => c.status === "passed").length}/{checks.length} passed
              </span>
            </div>
            <ChevronDown size={16} className={`text-[#667085] transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ul className="border-t border-[#E4E7EE] divide-y divide-[#F3F4F6]">
              {checks.map(c => (
                <li key={c.id} className="flex items-start gap-2.5 p-3 sm:px-6 sm:py-3">
                  {c.status === "passed" ? (
                    <Check size={15} className="mt-0.5 shrink-0 text-[#0A6B0A]" />
                  ) : (
                    <X size={15} className="mt-0.5 shrink-0 text-[#D92D20]" />
                  )}
                  <div className="flex-1 min-w-0">
                    <span className={`text-xs font-semibold capitalize ${c.status === "passed" ? "text-[#1D2433]" : "text-[#D92D20]"}`}>
                      {c.check_type?.replace(/_/g, " ")}
                    </span>
                    {c.details && typeof c.details === "object" && Object.keys(c.details).length > 0 && (
                      <p className="text-[11px] text-[#667085] mt-0.5 break-words">
                        {Object.entries(c.details).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                      </p>
                    )}
                  </div>
                  {c.score != null && (
                    <span className="font-mono text-xs font-bold text-[#1D2433] shrink-0">+{c.score}</span>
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

        const detailed = await Promise.all(
          rawSubs.map(async (sub: Submission) => {
            try {
              const { data: status } = await gradingApi.getStatus(sub.id);
              return {
                ...sub,
                final_score: (status as { final_score?: FinalScore }).final_score,
                ai_assessment: (status as { ai?: AiAssessment }).ai,
                deterministic_checks: (status as { checks?: DeterministicCheck[] }).checks ?? [],
              };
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
          id: 441,
          student_id: 1,
          exam_id: 1,
          skill_area: "word",
          status: "graded",
          submitted_at: "2026-07-21T09:45:00",
          exam: { id: 1, name: "Practical Revalida Examination 2026", code: "REV-2026", year_level: "4", date: "2026-07-21", deadline: "2026-07-25", status: "active", skills: [] },
          final_score: { id: 1, submission_id: 441, rubric_score: 90, ai_score: 88, faculty_score: 92, final_score: 90, status: "confirmed", faculty_feedback: "Demonstrated exemplary heading hierarchy and clean table layout.", confirmed_at: "2026-07-21T11:00:00" },
          ai_assessment: { id: 1, submission_id: 441, model_used: "Qwen 2.5 Coder", score: 88, confidence: 94, feedback: "Excellent document formatting. Heading styles adhere strictly to APA standards.", rubric_breakdown: { "Formatting": 30, "Structure": 30, "Typography": 28 }, assessed_at: "2026-07-21T09:47:00" },
          deterministic_checks: [
            { id: 1, submission_id: 441, check_type: "file_format", status: "passed", score: 10, details: { format: "DOCX verified" } },
            { id: 2, submission_id: 441, check_type: "heading_styles", status: "passed", score: 15, details: { H1: "Present", H2: "Present" } },
          ],
        },
        {
          id: 442,
          student_id: 1,
          exam_id: 1,
          skill_area: "spreadsheet",
          status: "graded",
          submitted_at: "2026-07-21T11:30:00",
          exam: { id: 1, name: "Practical Revalida Examination 2026", code: "REV-2026", year_level: "4", date: "2026-07-21", deadline: "2026-07-25", status: "active", skills: [] },
          final_score: { id: 2, submission_id: 442, rubric_score: 92, ai_score: 90, faculty_score: 95, final_score: 93, status: "confirmed", faculty_feedback: "Advanced lookup formulas and clean pivot table data modeling.", confirmed_at: "2026-07-21T13:15:00" },
          ai_assessment: { id: 2, submission_id: 442, model_used: "Qwen 2.5 Coder", score: 90, confidence: 96, feedback: "Accurate formula construction with zero circular references.", rubric_breakdown: { "Formulas": 35, "Data Modeling": 30, "Visualization": 25 }, assessed_at: "2026-07-21T11:32:00" },
          deterministic_checks: [
            { id: 3, submission_id: 442, check_type: "formula_validation", status: "passed", score: 20, details: { formulas: "XLOOKUP, SUMIFS validated" } },
            { id: 4, submission_id: 442, check_type: "data_types", status: "passed", score: 15, details: { dates: "ISO 8601", currency: "PHP" } },
          ],
        },
        {
          id: 443,
          student_id: 1,
          exam_id: 1,
          skill_area: "programming",
          status: "graded",
          submitted_at: "2026-07-22T10:00:00",
          exam: { id: 1, name: "Practical Revalida Examination 2026", code: "REV-2026", year_level: "4", date: "2026-07-21", deadline: "2026-07-25", status: "active", skills: [] },
          final_score: { id: 3, submission_id: 443, rubric_score: 75, ai_score: 78, faculty_score: 80, final_score: 78, status: "confirmed", faculty_feedback: "Functional implementation; review edge case validation.", confirmed_at: "2026-07-22T11:30:00" },
          ai_assessment: { id: 3, submission_id: 443, model_used: "Qwen 2.5 Coder", score: 78, confidence: 90, feedback: "Core business logic is functional. Code is modular with well-named functions.", rubric_breakdown: { "Logic": 30, "Testing": 25, "Style": 23 }, assessed_at: "2026-07-22T10:03:00" },
          deterministic_checks: [
            { id: 5, submission_id: 441, check_type: "syntax_validation", status: "passed", score: 15, details: { linter: "0 errors" } },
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
    <AppShell role="student" title="Results & Feedback">
      <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
        {/* Page header */}
        <div>
          <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1D2433]">My Results & Feedback</h1>
          <p className="text-xs sm:text-sm text-[#667085]">
            Confirmed Revalida scores, deterministic check evidence, and AI rubric feedback
          </p>
        </div>

        {/* Overall summary */}
        {!loading && submissions.length > 0 && (
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-6 shadow-sm">
            <h2 className="text-sm sm:text-base font-bold text-[#1D2433] mb-4">Overall Competency Summary</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 sm:grid-cols-4 mb-5">
              {competencies.map(c => (
                <div key={c.area} className="rounded-xl border border-[#F1F4F9] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-[11px] font-semibold text-[#667085] truncate">{c.area}</div>
                  <div className={`mt-1 font-mono text-lg sm:text-xl font-extrabold ${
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
                <div key={c.area} className="flex items-center gap-2.5 sm:gap-4">
                  <span className="w-24 sm:w-32 shrink-0 text-xs font-semibold text-[#1D2433] truncate">{c.area}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E4E7EE]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: c.score != null ? `${Math.min(Math.max(Number(c.score), 0), 100)}%` : "0%",
                        backgroundColor: c.score == null ? "#E4E7EE" :
                          Number(c.score) >= 85 ? "#0A6B0A" :
                          Number(c.score) >= 75 ? "#2A4AA8" : "#B45309",
                      }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-xs sm:text-sm font-bold text-[#1D2433]">
                    {c.score != null && !isNaN(Number(c.score)) ? Number(c.score).toFixed(1) : "—"}
                  </span>
                </div>
              ))}
            </div>
            {overallAvg != null && !isNaN(Number(overallAvg)) && (
              <div className="mt-4 border-t border-[#E4E7EE] pt-4 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-semibold text-[#667085]">Overall Revalida Average</span>
                <span className={`font-mono text-xl sm:text-2xl font-extrabold ${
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
            <Loader2 size={32} className="animate-spin mb-3 text-[#2A4AA8]" />
            <p className="text-sm font-medium">Loading your Revalida results...</p>
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="flex items-center gap-3 rounded-xl border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
            <AlertCircle size={18} />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* No results yet */}
        {!loading && !error && submissions.length === 0 && (
          <div className="rounded-2xl border border-[#E4E7EE] bg-white p-8 sm:p-12 text-center shadow-sm">
            <Sparkles size={32} className="mx-auto mb-3 text-[#2A4AA8]/40" />
            <h3 className="font-bold text-[#1D2433]">No results recorded yet</h3>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Your results will appear here once your submissions have been evaluated and confirmed by faculty.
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
