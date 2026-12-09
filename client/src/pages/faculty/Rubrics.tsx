/**
 * Rubrics.tsx: C3 Rubric & Deterministic Checker Configuration.
 * Institutional authoring workstation for competence criteria,
 * Judge0 test suites, and multi-domain deterministic assertions.
 */
import AppShell from "@/components/saras/AppShell";
import SkillIcon from "@/components/saras/SkillIcon";
import { rubricApi, examsApi, rubricsApi } from "@/api/services";
import type { TestCase } from "@/api/services";
import {
  GripVertical,
  Plus,
  Save,
  Trash2,
  Loader2,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Settings2,
  Sliders,
  Layers,
  Scale,
} from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

const skillTabs = [
  { id: "programming", label: "Programming" },
  { id: "spreadsheet", label: "Spreadsheet" },
  { id: "database", label: "Database" },
  { id: "word", label: "Word Processing" },
  { id: "web_development", label: "Web Development" },
];

const evalTypes = ["deterministic", "ai_assisted", "manual"] as const;

const webChecks = [
  { value: "frontend_structure", label: "Semantic HTML and form controls" },
  { value: "styling_and_layout", label: "CSS file and responsive media query" },
  { value: "client_interactivity", label: "JavaScript event handler" },
  { value: "backend_processing", label: "PHP syntax and request handling" },
  { value: "database_integration", label: "SQL table and PHP database call" },
];

interface WebRuntimeTest {
  name: string;
  entry_file: string;
  method: "GET" | "POST";
  post: Record<string, string>;
  expected_output_contains?: string;
  schema_file?: string;
  expected_sql_scalar?: { query: string; value: string };
}

interface CriterionRow {
  id?: number;
  criteria: string;
  description: string;
  weight: number;
  max_points: number;
  eval_type: "deterministic" | "ai_assisted" | "manual";
  skill_type: string;
  rule_config?: Record<string, any>;
  test_cases?: TestCase[];
  isOpenConfig?: boolean;
}

export function getVisibleRubricSkillTabs(selectedExam: any, selectedRubric: any) {
  const hasLegacyWebDev = Boolean(
    selectedExam?.skills?.some(
      (skill: any) => skill.skill_type === "web_development" && skill.enabled
    ) ||
      selectedRubric?.criteria?.some((c: any) => c.skill_type === "web_development")
  );
  return hasLegacyWebDev
    ? skillTabs
    : skillTabs.filter((t) => t.id !== "web_development");
}

export default function RubricConfig() {
  const { can } = useAuth();
  const canEditRubrics = can("can_edit_rubrics");
  const canApproveRubrics = can("can_approve_rubrics");
  const [activeSkill, setActiveSkill] = useState("programming");
  const [exams, setExams] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [rubrics, setRubrics] = useState<any[]>([]);
  const [selectedRubricId, setSelectedRubricId] = useState<number | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [rows, setRows] = useState<CriterionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const selectedExam = exams.find(e => e.id === selectedExamId);
  const selectedRubric = rubrics.find(r => r.id === selectedRubricId);
  const visibleSkillTabs = useMemo(
    () => getVisibleRubricSkillTabs(selectedExam, selectedRubric),
    [selectedExam, selectedRubric]
  );

  const total = useMemo(() => rows.reduce((a, r) => a + (Number(r.weight) || 0), 0), [rows]);
  const balanced = total === 100;

  // Load exams and templates on mount
  useEffect(() => {
    setLoading(true);
    setLoadError("");
    Promise.all([
      examsApi.list(),
      rubricsApi.templates(),
    ])
      .then(([examsRes, tmplRes]) => {
        const list = Array.isArray(examsRes.data)
          ? examsRes.data
          : examsRes.data && Array.isArray((examsRes.data as any).data)
          ? (examsRes.data as any).data
          : [];
        setExams(list);
        const requestedExamId = Number(new URLSearchParams(window.location.search).get("exam_id"));
        if (list.length > 0) {
          const selectedExam = list.find((exam: any) => exam.id === requestedExamId) ?? list[0];
          setSelectedExamId(selectedExam.id);
          if (selectedExam.skills?.some((skill: any) => skill.skill_type === "web_development" && skill.enabled)) {
            setActiveSkill("web_development");
          }
        }

        const tmpls = Array.isArray(tmplRes.data) ? tmplRes.data : [];
        setTemplates(tmpls);
      })
      .catch(() => setLoadError("Rubrics and exams could not be loaded. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  // Load rubrics when exam changes
  useEffect(() => {
    if (!selectedExamId) return;
    rubricApi
      .list()
      .then(({ data }) => {
        const list = Array.isArray(data)
          ? data
          : data && Array.isArray((data as any).data)
          ? (data as any).data
          : [];
        const filtered = list.filter((r: any) => r.exam_id === selectedExamId);
        setRubrics(filtered);
        if (filtered.length > 0) {
          setSelectedRubricId(filtered[0].id);
          filterCriteriaForSkill(filtered[0].criteria ?? [], activeSkill);
        } else {
          setRows([]);
          setSelectedRubricId(null);
        }
      })
      .catch(() => {
        setRows([]);
        setLoadError("Rubric criteria could not be loaded. Try again.");
      });
  }, [selectedExamId, reloadKey]);

  // Filter criteria when skill tab or selected rubric changes
  useEffect(() => {
    if (!selectedRubricId) return;
    const rubric = rubrics.find(r => r.id === selectedRubricId);
    if (rubric) {
      filterCriteriaForSkill(rubric.criteria ?? [], activeSkill);
    }
  }, [activeSkill, selectedRubricId]);

  function filterCriteriaForSkill(allCriteria: any[], skill: string) {
    const matched = allCriteria.filter((c: any) => c.skill_type === skill);
    setRows(mapCriteria(matched));
    setDirty(false);
  }

  function mapCriteria(criteria: any[]): CriterionRow[] {
    return criteria.map(c => ({
      id: c.id,
      criteria: c.criteria ?? c.name ?? "Assessment Criterion",
      description: c.description ?? "",
      weight: Number(c.weight) || 0,
      max_points: Number(c.max_points) || 10,
      eval_type: (c.eval_type?.toLowerCase() || "deterministic") as any,
      skill_type: c.skill_type ?? activeSkill,
      rule_config: c.rule_config || {},
      test_cases: c.test_cases || c.testCases || [],
      isOpenConfig: false,
    }));
  }

  const update = (i: number, patch: Partial<CriterionRow>) => {
    setDirty(true);
    setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };

  const updateRuleConfig = (i: number, patch: Record<string, any>) => {
    setDirty(true);
    setRows(rs =>
      rs.map((r, j) =>
        j === i ? { ...r, rule_config: { ...(r.rule_config || {}), ...patch } } : r
      )
    );
  };

  const updateRuntimeTest = (criterionIndex: number, testIndex: number, patch: Partial<WebRuntimeTest>) => {
    setRows(current => current.map((row, index) => {
      if (index !== criterionIndex) return row;
      const tests: WebRuntimeTest[] = [...(row.rule_config?.runtime_tests ?? [])];
      tests[testIndex] = { ...tests[testIndex], ...patch };
      return { ...row, rule_config: { ...row.rule_config, runtime_tests: tests } };
    }));
    setDirty(true);
  };

  const addRuntimeTest = (criterionIndex: number) => {
    const tests: WebRuntimeTest[] = rows[criterionIndex].rule_config?.runtime_tests ?? [];
    updateRuleConfig(criterionIndex, {
      runtime_tests: [...tests, {
        name: `Request ${tests.length + 1}`,
        entry_file: "",
        method: "POST",
        post: {},
        expected_output_contains: "",
      }],
    });
  };

  const removeRuntimeTest = (criterionIndex: number, testIndex: number) => {
    const tests: WebRuntimeTest[] = rows[criterionIndex].rule_config?.runtime_tests ?? [];
    const remaining = tests.filter((_, index) => index !== testIndex);
    updateRuleConfig(criterionIndex, { runtime_tests: remaining.length > 0 ? remaining : undefined });
  };

  const addTestCase = (criterionIndex: number) => {
    setDirty(true);
    setRows(rs =>
      rs.map((r, j) => {
        if (j !== criterionIndex) return r;
        const currentTests = r.test_cases || [];
        const newTest: TestCase = {
          input: "5\n10",
          expected_output: "15",
          points: 10,
          description: `Test Case ${currentTests.length + 1}`,
          is_hidden: false,
        };
        return { ...r, test_cases: [...currentTests, newTest] };
      })
    );
  };

  const updateTestCase = (criterionIndex: number, testIndex: number, patch: Partial<TestCase>) => {
    setDirty(true);
    setRows(rs =>
      rs.map((r, j) => {
        if (j !== criterionIndex) return r;
        const currentTests = (r.test_cases || []).map((tc, ti) =>
          ti === testIndex ? { ...tc, ...patch } : tc
        );
        return { ...r, test_cases: currentTests };
      })
    );
  };

  const removeTestCase = (criterionIndex: number, testIndex: number) => {
    setDirty(true);
    setRows(rs =>
      rs.map((r, j) => {
        if (j !== criterionIndex) return r;
        return {
          ...r,
          test_cases: (r.test_cases || []).filter((_, ti) => ti !== testIndex),
        };
      })
    );
  };

  const handleApplyTemplate = (template: any) => {
    if (!template || !template.criteria) return;
    const mapped = template.criteria.map((c: any) => ({
      criteria: c.criteria,
      description: c.description,
      weight: c.weight,
      max_points: c.max_points,
      eval_type: c.eval_type,
      skill_type: activeSkill,
      rule_config: c.rule_config || {},
      test_cases: c.test_cases || [],
      isOpenConfig: true,
    }));
    setRows(mapped);
    setDirty(true);
    toast.success(`Template "${template.name}" applied for ${activeSkill}!`);
  };

  const handleCreateRubric = async () => {
    if (!selectedExamId) return;
    setCreating(true);
    try {
      const { data } = await rubricApi.create({
        exam_id: selectedExamId,
        name: `CCIS Revalida Rubric: Exam #${selectedExamId}`,
      });
      const newRubric = data as any;
      setRubrics(prev => [newRubric, ...prev]);
      setSelectedRubricId(newRubric.id);
      setRows([]);
      toast.success("Rubric initialized. Add criteria or apply a template below.");
    } catch {
      toast.error("Failed to create rubric.");
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!selectedRubricId) {
      toast.error("No rubric selected.");
      return;
    }
    if (!balanced) {
      toast.error("Criteria weights must total exactly 100%.");
      return;
    }

    setSaving(true);
    try {
      const currentRubric = rubrics.find(r => r.id === selectedRubricId);
      const otherCriteria = (currentRubric?.criteria ?? []).filter(
        (c: any) => c.skill_type !== activeSkill
      );

      const criteriaToSave = [
        ...otherCriteria,
        ...rows.map(r => ({
          criteria: r.criteria,
          description: r.description,
          weight: r.weight,
          max_points: r.max_points,
          eval_type: r.eval_type,
          skill_type: activeSkill,
          rule_config: r.rule_config || {},
          test_cases: r.test_cases || [],
        })),
      ];

      const { data } = await rubricApi.saveCriteria(selectedRubricId, criteriaToSave);
      toast.success(`Rubric criteria for ${activeSkill} saved successfully!`);

      setRubrics(prev =>
        prev.map(r => (r.id === selectedRubricId ? (data as any) : r))
      );
      setDirty(false);
    } catch {
      toast.error("Failed to save rubric criteria.");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedRubricId || dirty) return;
    setApproving(true);
    try {
      const { data } = await rubricApi.approve(selectedRubricId);
      setRubrics(prev => prev.map(r => r.id === selectedRubricId ? { ...r, ...data } : r));
      toast.success("Rubric approved. You can activate the exam when every enabled skill has approved criteria.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Rubric approval failed.");
    } finally {
      setApproving(false);
    }
  };

  const discardUnsavedChanges = () => !dirty || window.confirm("Discard unsaved rubric changes?");

  if (loading) {
    return (
      <AppShell title="Rubric Configuration">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading rubrics and evaluation criteria...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) return <AppShell title="Rubric Configuration"><div role="alert" className="rounded-xl border border-[#D92D20]/30 bg-[#FEE2E2] p-5 text-sm text-[#7A271A]">{loadError} <button type="button" onClick={() => setReloadKey(key => key + 1)} className="ml-2 min-h-11 font-semibold underline underline-offset-4">Try again</button></div></AppShell>;

  return (
    <AppShell title="Rubric Configuration">
      <div className="space-y-6">
        {/* Top bar: Exam Selector & Skill Area Tabs */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white space-y-4 min-w-0 w-full max-w-full">
          {/* Top Row: Exam Cycle Selectors */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
              <label className="text-xs font-bold uppercase tracking-wider text-white/80 shrink-0">
                Exam:
              </label>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <select
                  value={selectedExamId ?? ""}
                  onChange={e => { if (discardUnsavedChanges()) setSelectedExamId(Number(e.target.value)); }}
                  className="h-11 w-full sm:w-auto min-w-[200px] max-w-sm truncate rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white shadow-2xs outline-none transition-colors focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] cursor-pointer backdrop-blur-xs"
                >
                  {exams.length === 0 && <option className="bg-[#1E3576] text-white">No exams available</option>}
                  {exams.map(ex => (
                    <option key={ex.id} value={ex.id} className="bg-[#1E3576] text-white">
                      {ex.name || ex.title} ({ex.code})
                    </option>
                  ))}
                </select>

                {rubrics.length > 0 && (
                  <select
                    value={selectedRubricId ?? ""}
                    onChange={e => { if (discardUnsavedChanges()) setSelectedRubricId(Number(e.target.value)); }}
                    className="h-11 w-full sm:w-auto min-w-[180px] max-w-sm truncate rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white shadow-2xs outline-none transition-colors focus:border-[#F5D000] focus:ring-1 focus:ring-[#F5D000] cursor-pointer backdrop-blur-xs"
                  >
                    {rubrics.map(r => (
                      <option key={r.id} value={r.id} className="bg-[#1E3576] text-white">
                        {r.name ?? `Rubric #${r.id}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Row: Dedicated Competency Domain Switcher */}
          <div className="border-t border-white/15 pt-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white/90 shrink-0">
              <Layers size={14} className="text-[#93C5FD]" />
              <span>Skill Domain:</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs backdrop-blur-xs w-full md:w-auto">
              {visibleSkillTabs.map(t => {
                const isActive = t.id === activeSkill;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { if (discardUnsavedChanges()) setActiveSkill(t.id); }}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3 sm:px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer select-none ${
                      isActive
                        ? "bg-white text-[#1E3576] shadow-xs font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <div className={`flex h-5 w-5 items-center justify-center rounded-md p-0.5 shrink-0 ${
                      isActive ? "bg-[#1E3576]/5" : "bg-white/20"
                    }`}>
                      <SkillIcon skill={t.id} className="h-4 w-4 object-contain" />
                    </div>
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {!canEditRubrics && !canApproveRubrics && (
          <div className="rounded-xl border border-[#2A4AA8]/25 bg-[#F8FAFC] p-4 text-xs text-[#1E3576]">
            <strong>Read-Only Rubric View:</strong> You may inspect approved criteria and checking configurations for this examination. Only authorized evaluators with rubric editing permissions may modify or approve criteria.
          </div>
        )}

        {selectedRubric && (
          <div className="flex flex-col gap-3 rounded-xl border border-[#CBD5E1] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-[#1D2433]">
                {selectedRubric.status === "approved" ? "Rubric approved" : selectedRubric.status === "legacy" ? "Existing rubric awaiting sign-off" : "Rubric awaiting approval"}
              </p>
              <p className="mt-1 text-xs text-[#667085]">Review criteria for every assigned skill and save any changes before approval.</p>
            </div>
            {canApproveRubrics && selectedRubric.status !== "approved" && (
              <button type="button" onClick={handleApprove} disabled={dirty || approving || saving}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0A6B0A] px-4 text-xs font-bold text-white hover:bg-[#075407] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A6B0A] disabled:cursor-not-allowed disabled:opacity-50">
                {approving ? "Approving..." : dirty ? "Save changes first" : "Approve rubric"}
              </button>
            )}
          </div>
        )}

        {/* No rubric state */}
        {!selectedRubricId && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white py-16 px-4 text-center shadow-xs">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8] mb-3">
              <FlaskConical size={24} />
            </div>
            <h3 className="text-base font-bold text-[#1D2433]">No Rubric for This Exam</h3>
            <p className="text-xs text-[#64748B] max-w-md mt-1">
              {canEditRubrics
                ? "Create a rubric to configure grading criteria and automated checks."
                : "No rubric has been initialized for this examination yet."}
            </p>
            {canEditRubrics && (
              <button
                onClick={handleCreateRubric}
                disabled={creating || !selectedExamId}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2A4AA8] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
              >
                {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                <span>Create Exam Rubric</span>
              </button>
            )}
          </div>
        )}

        {selectedRubricId && (
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left/Main Column (8 cols): Criteria Builder & Assertion Editors */}
            <div className="space-y-4 xl:col-span-8 min-w-0">
              {/* Quick Preset Templates Bar */}
              {canEditRubrics && templates.filter(t => t.skill_type === activeSkill).length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#2A4AA8]">
                    <Sparkles size={16} />
                    <span>Preset Templates:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {templates
                      .filter(t => t.skill_type === activeSkill)
                      .map(tmpl => (
                        <button
                          key={tmpl.id}
                          onClick={() => handleApplyTemplate(tmpl)}
                          className="min-h-[40px] rounded-lg border border-[#2A4AA8]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4AA8] shadow-xs hover:bg-[#2A4AA8] hover:text-white transition-colors"
                        >
                          Apply: {tmpl.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Criteria List */}
              {rows.map((r, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 shadow-xs transition-colors hover:border-[#CBD5E1]"
                >
                  <div className="flex items-start gap-3">
                    <GripVertical size={16} className="mt-3 shrink-0 cursor-grab text-[#94A3B8] hidden sm:block" />

                    <div className="min-w-0 flex-1 space-y-3">
                      {/* Header: Title + Eval Type Switcher + Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <input
                          value={r.criteria}
                          disabled={!canEditRubrics}
                          onChange={e => update(i, { criteria: e.target.value })}
                          placeholder="Criterion Name..."
                          className="h-10 min-w-[180px] flex-1 rounded-xl border border-transparent px-2.5 text-sm font-bold text-[#1D2433] hover:border-[#E4E7EE] focus:border-[#2A4AA8] focus:outline-none disabled:opacity-75"
                        />

                        <div className="inline-flex rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-1">
                          {evalTypes.map(t => {
                            const isSelected = r.eval_type === t;
                            const label =
                              t === "deterministic"
                                ? "Automated"
                                : t === "ai_assisted"
                                ? "AI-Assisted"
                                : "Manual";
                            return (
                              <button
                                key={t}
                                type="button"
                                disabled={!canEditRubrics}
                                onClick={() => update(i, { eval_type: t })}
                                className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-default ${
                                  isSelected
                                    ? t === "deterministic"
                                      ? "bg-[#0A6B0A] text-white shadow-xs"
                                      : t === "ai_assisted"
                                      ? "bg-[#2A4AA8] text-white shadow-xs"
                                      : "bg-[#64748B] text-white shadow-xs"
                                    : "text-[#64748B] hover:text-[#1D2433]"
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>

                        {canEditRubrics && (
                          <button
                            onClick={() => { setDirty(true); setRows(rs => rs.filter((_, j) => j !== i)); }}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="Delete Criterion"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      {/* Description */}
                      <textarea
                        value={r.description}
                        disabled={!canEditRubrics}
                        onChange={e => update(i, { description: e.target.value })}
                        rows={2}
                        placeholder="Describe what this criterion checks..."
                        className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#334155] focus:border-[#2A4AA8] focus:outline-none resize-none disabled:opacity-75"
                      />

                      {/* Weights & Points Row */}
                      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F1F5F9] pt-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                            Weight:
                            <div className="flex items-center">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                disabled={!canEditRubrics}
                                value={r.weight}
                                onChange={e => update(i, { weight: Number(e.target.value) })}
                                className="h-9 w-16 rounded-lg border border-[#E4E7EE] px-2 text-center font-mono text-xs font-bold text-[#1D2433] tabular-nums focus:border-[#2A4AA8] focus:outline-none disabled:opacity-75"
                              />
                              <span className="ml-1 text-xs text-[#64748B] font-mono">%</span>
                            </div>
                          </label>

                          <label className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                            Max Points:
                            <input
                              type="number"
                              min={1}
                              max={100}
                              disabled={!canEditRubrics}
                              value={r.max_points}
                              onChange={e => update(i, { max_points: Number(e.target.value) })}
                              className="h-9 w-16 rounded-lg border border-[#E4E7EE] px-2 text-center font-mono text-xs font-bold text-[#1D2433] tabular-nums focus:border-[#2A4AA8] focus:outline-none disabled:opacity-75"
                            />
                          </label>
                        </div>

                        {/* Deterministic Config Trigger */}
                        {r.eval_type === "deterministic" && (
                          <button
                            onClick={() => setRows(rs => rs.map((row, index) => index === i ? { ...row, isOpenConfig: !row.isOpenConfig } : row))}
                            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                              r.isOpenConfig
                                ? "bg-[#0A6B0A] text-white"
                                : "bg-[#0A6B0A]/10 text-[#0A6B0A] hover:bg-[#0A6B0A]/20"
                            }`}
                          >
                            <Settings2 size={14} />
                            <span>Rules & Tests</span>
                            {r.isOpenConfig ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                        )}
                      </div>

                      {/* Deterministic Configuration Drawer */}
                      {r.eval_type === "deterministic" && r.isOpenConfig && (
                        <div className="mt-3 rounded-xl border border-[#0A6B0A]/20 bg-[#0A6B0A]/5 p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0A6B0A]/10 pb-2">
                            <span className="text-xs font-bold text-[#0A6B0A] uppercase tracking-wider">
                              Automated Rules ({activeSkill})
                            </span>
                            <span className="text-xs text-[#64748B]">
                              Checked automatically during grading
                            </span>
                          </div>

                          {activeSkill === "web_development" && (
                            <label className="block space-y-1.5 text-xs font-bold text-[#1D2433]">
                              <span>Check submitted files for</span>
                              <select value={r.rule_config?.check ?? ""}
                                onChange={e => updateRuleConfig(i, {
                                  check: e.target.value,
                                  runtime_tests: ["backend_processing", "database_integration"].includes(e.target.value)
                                    ? r.rule_config?.runtime_tests
                                    : undefined,
                                })}
                                className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#1D2433] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">
                                <option value="">Select a check</option>
                                {webChecks.map(check => <option key={check.value} value={check.value}>{check.label}</option>)}
                              </select>
                              <span className="block font-normal text-[#667085]">Source checks inspect files. Backend and database criteria can also run PHP request tests.</span>
                            </label>
                          )}

                          {activeSkill === "web_development" && ["backend_processing", "database_integration"].includes(r.rule_config?.check) && (
                            <div className="space-y-3 border-t border-[#0A6B0A]/15 pt-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-[#1D2433]">PHP request tests</p>
                                  <p className="mt-1 text-xs font-normal text-[#667085]">The isolated runner checks response text and, if set, a SQLite result. Without tests, this criterion requires proctor review.</p>
                                </div>
                                <button type="button" onClick={() => addRuntimeTest(i)} disabled={(r.rule_config?.runtime_tests?.length ?? 0) >= 10}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#0A6B0A] px-3 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A]/10 disabled:opacity-50">
                                  <Plus size={14} /> Add request test
                                </button>
                              </div>
                              {((r.rule_config?.runtime_tests ?? []) as WebRuntimeTest[]).map((test, testIndex) => (
                                <div key={testIndex} className="space-y-3 rounded-lg border border-[#CBD5E1] bg-white p-3">
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="text-xs font-bold text-[#1D2433]">Request {testIndex + 1}</span>
                                    <button type="button" onClick={() => removeRuntimeTest(i, testIndex)} aria-label={`Remove request ${testIndex + 1}`}
                                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#D92D20] hover:bg-[#FEE2E2]">
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Test name
                                      <input value={test.name ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { name: event.target.value })}
                                        className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                    </label>
                                    <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Submitted PHP file
                                      <input value={test.entry_file ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { entry_file: event.target.value })}
                                        placeholder="save.php" className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                    </label>
                                    <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Request method
                                      <select value={test.method ?? "GET"} onChange={event => updateRuntimeTest(i, testIndex, { method: event.target.value as WebRuntimeTest["method"] })}
                                        className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-normal">
                                        <option value="GET">GET</option><option value="POST">POST</option>
                                      </select>
                                    </label>
                                    <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Expected response contains
                                      <input value={test.expected_output_contains ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { expected_output_contains: event.target.value })}
                                        placeholder="Saved" className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                    </label>
                                  </div>
                                  {test.method === "POST" && (
                                    <div className="space-y-2">
                                      <span className="text-xs font-semibold text-[#1D2433]">POST fields</span>
                                      {Object.entries(test.post ?? {}).map(([key, value], fieldIndex) => (
                                        <div key={fieldIndex} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                                          <input aria-label="Field name" value={key} onChange={event => {
                                            const entries = Object.entries(test.post ?? {});
                                            entries[fieldIndex] = [event.target.value, value];
                                            updateRuntimeTest(i, testIndex, { post: Object.fromEntries(entries) });
                                          }} placeholder="field_name" className="min-w-0 min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-xs" />
                                          <input aria-label="Field value" value={value} onChange={event => updateRuntimeTest(i, testIndex, { post: { ...test.post, [key]: event.target.value } })}
                                            className="min-w-0 min-h-11 rounded-lg border border-[#CBD5E1] px-3 text-xs" />
                                          <button type="button" aria-label={`Remove field ${key}`} onClick={() => updateRuntimeTest(i, testIndex, { post: Object.fromEntries(Object.entries(test.post ?? {}).filter((_, index) => index !== fieldIndex)) })}
                                            className="min-h-11 min-w-11 rounded-lg text-[#D92D20] hover:bg-[#FEE2E2]"><Trash2 size={14} className="mx-auto" /></button>
                                        </div>
                                      ))}
                                      <button type="button" onClick={() => updateRuntimeTest(i, testIndex, { post: { ...test.post, [`field${Object.keys(test.post ?? {}).length + 1}`]: "" } })}
                                        className="min-h-11 text-xs font-semibold text-[#0A6B0A]">Add POST field</button>
                                    </div>
                                  )}
                                  {r.rule_config?.check === "database_integration" && (
                                    <div className="grid grid-cols-1 gap-3 border-t border-[#E4E7EE] pt-3 lg:grid-cols-3">
                                      <label className="space-y-1 text-xs font-semibold text-[#1D2433]">SQLite schema file
                                        <input value={test.schema_file ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { schema_file: event.target.value })}
                                          placeholder="schema.sql" className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                      </label>
                                      <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Expected SELECT query
                                        <input value={test.expected_sql_scalar?.query ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { expected_sql_scalar: { query: event.target.value, value: test.expected_sql_scalar?.value ?? "" } })}
                                          placeholder="SELECT COUNT(*) FROM tasks" className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                      </label>
                                      <label className="space-y-1 text-xs font-semibold text-[#1D2433]">Expected value
                                        <input value={test.expected_sql_scalar?.value ?? ""} onChange={event => updateRuntimeTest(i, testIndex, { expected_sql_scalar: { query: test.expected_sql_scalar?.query ?? "", value: event.target.value } })}
                                          placeholder="1" className="block min-h-11 w-full rounded-lg border border-[#CBD5E1] px-3 font-normal" />
                                      </label>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 1. Programming Test Suites Config */}
                          {activeSkill === "programming" && (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-[#1D2433] tabular-nums">
                                  Test Cases ({r.test_cases?.length || 0})
                                </span>
                                <button
                                  onClick={() => addTestCase(i)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#0A6B0A] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#085508] transition-colors"
                                >
                                  <Plus size={13} />
                                  <span>Add Test Case</span>
                                </button>
                              </div>

                              {(r.test_cases || []).map((tc, ti) => (
                                <div
                                  key={ti}
                                  className="rounded-xl border border-[#E4E7EE] bg-white p-3.5 space-y-2.5 shadow-xs"
                                >
                                  <div className="flex items-center justify-between">
                                    <input
                                      value={tc.description || `Test Case ${ti + 1}`}
                                      onChange={e =>
                                        updateTestCase(i, ti, { description: e.target.value })
                                      }
                                      className="text-xs font-bold text-[#1D2433] border-b border-dashed border-slate-300 focus:outline-none"
                                    />
                                    <div className="flex items-center gap-3">
                                      <label className="flex items-center gap-1.5 text-xs text-[#64748B]">
                                        <input
                                          type="checkbox"
                                          checked={tc.is_hidden || false}
                                          onChange={e =>
                                            updateTestCase(i, ti, { is_hidden: e.target.checked })
                                          }
                                          className="rounded border-[#CBD5E1] text-[#2A4AA8]"
                                        />
                                        <span>Hidden from Student</span>
                                      </label>
                                      <button
                                        onClick={() => removeTestCase(i, ti)}
                                        className="text-red-500 hover:text-red-700 p-1"
                                        title="Remove Test"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="text-xs font-semibold text-[#64748B]">
                                        Standard Input (stdin):
                                      </label>
                                      <textarea
                                        value={tc.input}
                                        onChange={e =>
                                          updateTestCase(i, ti, { input: e.target.value })
                                        }
                                        rows={2}
                                        placeholder="e.g. 5\n10"
                                        className="mt-1 w-full rounded-lg border border-[#E4E7EE] p-2 font-mono text-xs text-[#1D2433] focus:outline-none focus:border-[#2A4AA8] resize-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-xs font-semibold text-[#64748B]">
                                        Expected Output (stdout):
                                      </label>
                                      <textarea
                                        value={tc.expected_output}
                                        onChange={e =>
                                          updateTestCase(i, ti, {
                                            expected_output: e.target.value,
                                          })
                                        }
                                        rows={2}
                                        placeholder="e.g. 15"
                                        className="mt-1 w-full rounded-lg border border-[#E4E7EE] p-2 font-mono text-xs text-[#1D2433] focus:outline-none focus:border-[#2A4AA8] resize-none"
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 2. Spreadsheet Rules Config */}
                          {activeSkill === "spreadsheet" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="text-xs font-bold text-[#1D2433]">
                                  Required Formulas (Comma-separated)
                                </label>
                                <p className="text-xs text-[#64748B] mb-1.5">
                                  e.g. SUM, AVERAGE, IF, VLOOKUP, XLOOKUP, COUNTIF
                                </p>
                                <input
                                  value={(r.rule_config?.required_formulas || []).join(", ")}
                                  onChange={e =>
                                    updateRuleConfig(i, {
                                      required_formulas: e.target.value
                                        .split(",")
                                        .map(s => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  placeholder="SUM, VLOOKUP, IF"
                                  className="w-full rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-mono font-semibold text-[#1D2433] focus:outline-none focus:border-[#0A6B0A]"
                                />
                              </div>

                              <div className="flex flex-col justify-end space-y-2.5">
                                <label className="flex items-center gap-2 text-xs font-bold text-[#1D2433]">
                                  <input
                                    type="checkbox"
                                    checked={r.rule_config?.require_chart ?? false}
                                    onChange={e =>
                                      updateRuleConfig(i, { require_chart: e.target.checked })
                                    }
                                    className="rounded border-[#CBD5E1] text-[#0A6B0A]"
                                  />
                                  <span>Require Embedded Chart / Visual Graph</span>
                                </label>
                                <label className="flex items-center gap-2 text-xs text-[#64748B]">
                                  <span>Min Data Rows:</span>
                                  <input
                                    type="number"
                                    value={r.rule_config?.min_rows ?? 5}
                                    onChange={e =>
                                      updateRuleConfig(i, { min_rows: Number(e.target.value) })
                                    }
                                    className="h-8 w-16 rounded border border-[#E4E7EE] px-2 text-xs font-mono text-center tabular-nums"
                                  />
                                </label>
                              </div>
                            </div>
                          )}

                          {/* 3. Database Rules Config */}
                          {activeSkill === "database" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="text-xs font-bold text-[#1D2433]">
                                  Expected Table Names (Comma-separated)
                                </label>
                                <p className="text-xs text-[#64748B] mb-1.5">
                                  e.g. students, courses, enrollments
                                </p>
                                <input
                                  value={(r.rule_config?.required_tables || []).join(", ")}
                                  onChange={e =>
                                    updateRuleConfig(i, {
                                      required_tables: e.target.value
                                        .split(",")
                                        .map(s => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  placeholder="students, courses, enrollments"
                                  className="w-full rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-mono font-semibold text-[#1D2433] focus:outline-none focus:border-[#0A6B0A]"
                                />
                              </div>

                              <div className="flex flex-col justify-end space-y-2">
                                <label className="flex items-center gap-2 text-xs font-bold text-[#1D2433]">
                                  <input
                                    type="checkbox"
                                    checked={r.rule_config?.require_foreign_keys ?? false}
                                    onChange={e =>
                                      updateRuleConfig(i, {
                                        require_foreign_keys: e.target.checked,
                                      })
                                    }
                                    className="rounded border-[#CBD5E1] text-[#0A6B0A]"
                                  />
                                  <span>Require Relational Foreign Keys (1NF-3NF)</span>
                                </label>
                              </div>
                            </div>
                          )}

                          {/* 4. Word Processing Rules Config */}
                          {activeSkill === "word" && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="text-xs font-bold text-[#1D2433]">
                                  Required Section Headings (Comma-separated)
                                </label>
                                <p className="text-xs text-[#64748B] mb-1.5">
                                  e.g. Introduction, Methodology, Results, Conclusion
                                </p>
                                <input
                                  value={(r.rule_config?.required_headings || []).join(", ")}
                                  onChange={e =>
                                    updateRuleConfig(i, {
                                      required_headings: e.target.value
                                        .split(",")
                                        .map(s => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  placeholder="Introduction, Methodology, Conclusion"
                                  className="w-full rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D2433] focus:outline-none focus:border-[#0A6B0A]"
                                />
                              </div>

                              <div className="flex flex-col justify-end space-y-2">
                                <label className="flex items-center gap-2 text-xs text-[#64748B]">
                                  <span>Min Word Count:</span>
                                  <input
                                    type="number"
                                    value={r.rule_config?.min_words ?? 150}
                                    onChange={e =>
                                      updateRuleConfig(i, { min_words: Number(e.target.value) })
                                    }
                                    className="h-8 w-20 rounded border border-[#E4E7EE] px-2 text-xs font-mono text-center tabular-nums"
                                  />
                                </label>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {canEditRubrics && (
                <button
                  onClick={() => {
                    setDirty(true);
                    setRows(rs => [
                      ...rs,
                      {
                        criteria: "New Evaluation Criterion",
                        description: "Describe the specific requirements for this competency.",
                        weight: 0,
                        max_points: 10,
                        eval_type: "deterministic",
                        skill_type: activeSkill,
                        rule_config: {},
                        test_cases: [],
                      },
                    ]);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white/70 py-4 text-xs font-bold text-[#64748B] hover:border-[#2A4AA8] hover:text-[#2A4AA8] transition-colors"
                >
                  <Plus size={16} />
                  <span>Add Evaluation Criterion</span>
                </button>
              )}
            </div>

            {/* Right Column (4 cols): Sticky Rubric Weight Breakdown & Live Balance */}
            <div className="space-y-4 self-start xl:sticky xl:top-20 xl:col-span-4">
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1D2433]">
                      Rubric Summary
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {skillTabs.find(t => t.id === activeSkill)?.label} competency breakdown
                    </p>
                  </div>
                  <Scale size={18} className={balanced ? "text-[#0A6B0A]" : "text-[#D92D20]"} />
                </div>

                <div className="space-y-2">
                  {rows.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-xl bg-[#F8FAFC] p-3 border border-[#E4E7EE]"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-xs text-[#1D2433] truncate">
                          {r.criteria || `Criterion #${i + 1}`}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#64748B] mt-0.5">
                          <span className="capitalize font-semibold text-[#2A4AA8]">
                            {r.eval_type.replace(/_/g, " ")}
                          </span>
                          {r.eval_type === "deterministic" && r.test_cases?.length ? (
                            <span className="text-[#0A6B0A] tabular-nums">({r.test_cases.length} tests)</span>
                          ) : null}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#2A4AA8] tabular-nums shrink-0">
                        {r.weight}%
                      </span>
                    </div>
                  ))}

                  {rows.length === 0 && (
                    <div className="text-xs text-[#64748B] text-center py-6">
                      No criteria defined for this domain yet.
                    </div>
                  )}
                </div>

                {/* Weight Balance Progress Bar */}
                <div className="border-t border-[#E4E7EE] pt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-bold ${balanced ? "text-[#0A6B0A]" : "text-[#D92D20]"}`}
                    >
                      {balanced ? "Balanced (100%) ✓" : `Total: ${total}% (Must be 100%)`}
                    </span>
                    <span className="font-mono font-bold text-[#1D2433] tabular-nums">{total}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E4E7EE]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        balanced
                          ? "bg-[#0A6B0A]"
                          : total > 100
                          ? "bg-[#D92D20]"
                          : "bg-[#B45309]"
                      }`}
                      style={{ width: `${Math.min(100, total)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sticky Save Bar */}
        {canEditRubrics && selectedRubricId && (
          <div className="sticky bottom-4 z-20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 rounded-2xl border border-[#E4E7EE] bg-white p-4 shadow-lg min-w-0 w-full max-w-full">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <CheckCircle2
                size={18}
                className={`shrink-0 ${balanced ? "text-[#0A6B0A]" : "text-[#B45309]"}`}
              />
              <span className="text-xs font-bold text-[#1D2433]">
                {balanced
                  ? "All criterion weights are balanced and ready to save."
                  : `Total weight is ${total}%. Adjust criteria so sum equals 100%.`}
              </span>
            </div>

            <button
              disabled={!balanced || saving}
              onClick={handleSave}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              <span>{saving ? "Saving Changes..." : `Save ${skillTabs.find(t => t.id === activeSkill)?.label} Rubric`}</span>
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
