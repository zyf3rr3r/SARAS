/**
 * Exams.tsx - Admin Exam Lifecycle Management.
 * Manages institutional revalida cycles, scheduling, year level configurations (BSIT 1-4),
 * Word vs. Excel tracks, and access control.
 */
import AppShell from "@/components/saras/AppShell";
import StatusChip from "@/components/saras/StatusChip";
import SkillIcon from "@/components/saras/SkillIcon";
import {
  examsApi,
  academicStructureApi,
  type Department,
  type Program,
  type Course,
} from "@/api/services";
import {
  Plus,
  Loader2,
  Trash2,
  PlayCircle,
  StopCircle,
  Calendar,
  Clock,
  FileText,
  AlertCircle,
  Shield,
  Layers,
  X,
  GraduationCap,
  Sparkles,
  Archive,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import SchoolYearManagementModal from "@/components/saras/SchoolYearManagementModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const YEAR_LEVEL_OPTIONS = [
  { value: "1st Year", code: "Y1", label: "1st Year", defaultLang: "c" as const },
  { value: "2nd Year", code: "Y2", label: "2nd Year", defaultLang: "java" as const },
  { value: "3rd Year", code: "Y3", label: "3rd Year", defaultLang: "python" as const },
  { value: "4th Year", code: "Y4", label: "4th Year", defaultLang: "python" as const },
] as const;

export const APPROVED_COMPETENCIES = [
  { key: "word", label: "Word Processing (.docx)" },
  { key: "spreadsheet", label: "Spreadsheet (.xlsx)" },
  { key: "database", label: "Database (.sql)" },
  { key: "programming", label: "Programming (.py, .java, .c)" },
] as const;

type ApprovedCompetencyKey = (typeof APPROVED_COMPETENCIES)[number]["key"];
type ProgrammingLang = "c" | "java" | "python";

export function buildExamCreatePayload(form: {
  name: string;
  code: string;
  year_level: string;
  date: string;
  time_limit: number;
  instructions: string;
  department_id: string;
  program_id: string;
  course_id: string;
  selectedSkills: ApprovedCompetencyKey[];
  programmingLanguage: ProgrammingLang;
}, revalidaCycleId?: number) {
  const skills = form.selectedSkills.map((skill_type) => ({
    skill_type,
    enabled: true,
    ...(skill_type === "programming"
      ? { programming_language: form.programmingLanguage }
      : {}),
  }));
  const hasWord = form.selectedSkills.includes("word");
  const hasSpreadsheet = form.selectedSkills.includes("spreadsheet");
  const track = hasWord && !hasSpreadsheet ? "word" : !hasWord && hasSpreadsheet ? "excel" : "standard";

  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    year_level: form.year_level,
    track,
    date: form.date || new Date().toISOString().split("T")[0],
    time_limit: form.time_limit || 180,
    status: "draft" as const,
    instructions: form.instructions,
    revalida_cycle_id: revalidaCycleId,
    department_id: form.department_id ? Number(form.department_id) : null,
    program_id: form.program_id ? Number(form.program_id) : null,
    course_id: form.course_id ? Number(form.course_id) : null,
    required_skills_count: skills.length,
    skills,
  };
}

export default function AdminExams() {
  const { cycles, selectedCycle, selectCycle, updateCycle, deleteCycle } = useSchoolYear();
  const [pageTab, setPageTab] = useState<"exams" | "school_years">("exams");
  const [syModalOpen, setSyModalOpen] = useState(false);
  const [syModalTab, setSyModalTab] = useState<"create" | "list">("create");
  const [syActionLoadingId, setSyActionLoadingId] = useState<number | null>(null);

  const [exams, setExams] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState(false);
  const [deleteExamTarget, setDeleteExamTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customCodeTouched, setCustomCodeTouched] = useState(false);

  useEffect(() => {
    if (window.location.search.includes("tab=cycles") || window.location.search.includes("tab=school_years")) {
      setPageTab("school_years");
    }
  }, []);
  const [form, setForm] = useState({
    name: "",
    code: "",
    year_level: "1st Year",
    date: new Date().toISOString().split("T")[0],
    time_limit: 180,
    department_id: "",
    program_id: "",
    course_id: "",
    selectedSkills: ["word", "database", "programming"] as ApprovedCompetencyKey[],
    programmingLanguage: "c" as ProgrammingLang,
    instructions: "Complete Word Processing (.docx), Database (.sql), and Programming (C) practical outputs.",
  });

  const buildDefaultInstructions = (
    skills: ApprovedCompetencyKey[],
    lang: ProgrammingLang
  ) => {
    const labels = skills.map((k) => {
      if (k === "word") return "Word Processing (.docx)";
      if (k === "spreadsheet") return "Spreadsheet (.xlsx)";
      if (k === "database") return "Database (.sql)";
      return `Programming (${lang === "python" ? "Python" : lang === "java" ? "Java" : "C"})`;
    });
    return labels.length > 0
      ? `Complete ${labels.join(", ")} practical outputs.`
      : "Follow the official examination instructions provided by your proctor.";
  };

  const generateExamCode = (title: string, yearLevel?: string) => {
    const yrOption = YEAR_LEVEL_OPTIONS.find((y) => y.value === yearLevel);
    const yrSuffix = yrOption ? yrOption.code : "";
    if (!title.trim()) {
      return `REV-${new Date().getFullYear()}${yrSuffix ? `-${yrSuffix}` : ""}`;
    }
    const clean = title
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, "")
      .trim()
      .split(/\s+/)
      .filter((w) => !["THE", "OF", "AND", "FOR", "IN", "TO", "A", "AN", "ON"].includes(w));
    const prefix = clean.slice(0, 3).join("-");
    return prefix
      ? `REV-${prefix}${yrSuffix ? `-${yrSuffix}` : ""}`
      : `REV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  };

  const handleNameChange = (val: string) => {
    setForm((f) => {
      const newCode = customCodeTouched ? f.code : generateExamCode(val, f.year_level);
      return { ...f, name: val, code: newCode };
    });
  };

  const handleYearChange = (yearLevel: string) => {
    const preset = YEAR_LEVEL_OPTIONS.find((y) => y.value === yearLevel);
    const defaultLang: ProgrammingLang = preset?.defaultLang ?? "python";
    setForm((f) => {
      const nextCode = customCodeTouched ? f.code : generateExamCode(f.name, yearLevel);
      return {
        ...f,
        year_level: yearLevel,
        programmingLanguage: defaultLang,
        instructions: buildDefaultInstructions(f.selectedSkills, defaultLang),
        code: nextCode,
      };
    });
  };

  const toggleSkill = (skill: ApprovedCompetencyKey) => {
    setForm((f) => {
      const exists = f.selectedSkills.includes(skill);
      const nextSkills = exists
        ? f.selectedSkills.filter((k) => k !== skill)
        : [...f.selectedSkills, skill];
      return {
        ...f,
        selectedSkills: nextSkills,
        instructions: buildDefaultInstructions(nextSkills, f.programmingLanguage),
      };
    });
  };

  const handleLanguageChange = (lang: ProgrammingLang) => {
    setForm((f) => ({
      ...f,
      programmingLanguage: lang,
      instructions: buildDefaultInstructions(f.selectedSkills, lang),
    }));
  };

  const handleCodeChange = (val: string) => {
    setCustomCodeTouched(true);
    setForm((f) => ({ ...f, code: val.toUpperCase().replace(/\s+/g, "-") }));
  };

  const handleRegenerateCode = () => {
    const code =
      generateExamCode(form.name, form.year_level) ||
      `REV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setForm((f) => ({ ...f, code }));
    setCustomCodeTouched(false);
  };

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [{ data }, structureRes] = await Promise.all([
        examsApi.list(),
        academicStructureApi.get().catch(() => null),
      ]);
      const list = Array.isArray(data)
        ? data
        : data && Array.isArray((data as any).data)
        ? (data as any).data
        : [];
      setExams(list);
      if (structureRes?.data) {
        setDepartments(Array.isArray(structureRes.data.departments) ? structureRes.data.departments : []);
        setPrograms(Array.isArray(structureRes.data.programs) ? structureRes.data.programs : []);
        setCourses(Array.isArray(structureRes.data.courses) ? structureRes.data.courses : []);
      }
    } catch {
      setExams([]);
      setLoadError("Examination cycles could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    if (!form.name.trim()) {
      toast.error("Please enter an examination title.");
      return;
    }
    if (form.selectedSkills.length === 0) {
      toast.error("Select at least one approved competency area.");
      return;
    }

    const codeToUse = (
      form.code.trim() ||
      generateExamCode(form.name, form.year_level) ||
      `REV-${Date.now().toString().slice(-4)}`
    ).toUpperCase();

    setSaving(true);
    try {
      const payload = buildExamCreatePayload(
        { ...form, code: codeToUse },
        selectedCycle?.id
      );

      const res = await examsApi.create(payload as any);
      toast.success(
        `Exam "${res.data?.name || payload.name}" created as a draft. Assign a Proctor Evaluator to review and approve its rubric before activation.`
      );
      setModal(false);
      setForm({
        name: "",
        code: "",
        year_level: "1st Year",
        date: new Date().toISOString().split("T")[0],
        time_limit: 180,
        department_id: "",
        program_id: "",
        course_id: "",
        selectedSkills: ["word", "database", "programming"],
        programmingLanguage: "c",
        instructions: "Complete Word Processing (.docx), Database (.sql), and Programming (C) practical outputs.",
      });
      setCustomCodeTouched(false);
      load();
    } catch (err: any) {
      const errData = err?.response?.data;
      let msg = errData?.message;
      if (!msg && typeof errData === "object") {
        msg = Object.values(errData).flat().join(" ");
      }
      toast.error(msg || "Failed to create examination cycle.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id: number, action: "activate" | "close") => {
    try {
      if (action === "activate") await examsApi.activate(id);
      else await examsApi.close(id);
      toast.success(`Exam cycle ${action === "activate" ? "activated" : "closed"}.`);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update exam status.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteExamTarget) return;
    setDeleting(true);
    try {
      await examsApi.delete(deleteExamTarget.id);
      toast.success("Examination cycle deleted.");
      setExams((prev) => prev.filter((e) => e.id !== deleteExamTarget.id));
      load();
    } catch {
      toast.error("Failed to delete exam cycle.");
    } finally {
      setDeleting(false);
      setDeleteExamTarget(null);
    }
  };

  const handleSetSyActive = async (cycle: any) => {
    setSyActionLoadingId(cycle.id);
    try {
      await updateCycle(cycle.id, { is_active: true, status: "active" });
      await selectCycle(cycle);
      toast.success(`"${cycle.school_year_label}" is now the active School Year.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update active School Year.");
    } finally {
      setSyActionLoadingId(null);
    }
  };

  const handleArchiveSy = async (cycle: any) => {
    setSyActionLoadingId(cycle.id);
    try {
      await updateCycle(cycle.id, { is_active: false, status: "archived" });
      toast.success(`"${cycle.school_year_label}" has been archived.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to archive School Year.");
    } finally {
      setSyActionLoadingId(null);
    }
  };

  const handleDeleteSy = async (cycle: any) => {
    if (cycle.is_active) {
      toast.error("Cannot delete the currently active School Year. Set another year as active first.");
      return;
    }
    if (!confirm(`Are you sure you want to delete "${cycle.school_year_label}"? This action cannot be undone.`)) {
      return;
    }
    setSyActionLoadingId(cycle.id);
    try {
      await deleteCycle(cycle.id);
      toast.success(`"${cycle.school_year_label}" deleted successfully.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete School Year.");
    } finally {
      setSyActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <AppShell role="admin" title="Exam Management">
        <div className="flex h-64 items-center justify-center gap-2.5 text-[#64748B]">
          <Loader2 size={20} className="animate-spin text-[#2A4AA8]" />
          <span className="text-sm font-medium">Loading examination cycles...</span>
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return <AppShell role="admin" title="Exam Management"><div role="alert" className="rounded-xl border border-[#D92D20]/30 bg-[#FEE2E2] p-5 text-sm text-[#7A271A]">{loadError} <button type="button" onClick={() => void load()} className="ml-2 min-h-11 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#2A4AA8]">Try again</button></div></AppShell>;
  }

  const activeCount = exams.filter((e) => e.status === "active").length;

  return (
    <AppShell role="admin" title="Exam Management">
      <div className="space-y-6">
        {/* Navigation Tabs between Examination Cohorts and Academic School Years */}
        <div className="flex flex-wrap border-b border-[#E4E7EE] gap-4 sm:gap-6 text-xs sm:text-sm font-bold">
          <button
            type="button"
            onClick={() => setPageTab("exams")}
            className={cn(
              "pb-3.5 relative transition-colors cursor-pointer min-h-[44px] flex items-center gap-2 tabular-nums",
              pageTab === "exams"
                ? "text-[#2A4AA8] border-b-2 border-[#2A4AA8]"
                : "text-[#64748B] hover:text-[#1D2433]"
            )}
          >
            <GraduationCap size={16} />
            <span>Examinations ({exams.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setPageTab("school_years")}
            className={cn(
              "pb-3.5 relative transition-colors cursor-pointer min-h-[44px] flex items-center gap-2 tabular-nums",
              pageTab === "school_years"
                ? "text-[#2A4AA8] border-b-2 border-[#2A4AA8]"
                : "text-[#64748B] hover:text-[#1D2433]"
            )}
          >
            <Calendar size={16} />
            <span>School Years ({cycles.length})</span>
          </button>
        </div>

        {pageTab === "exams" ? (
          <>
            {/* Header & New Exam Action */}
            <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    Examinations
                  </h2>
                  <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40 tabular-nums">
                    {activeCount} Active
                  </span>
                </div>
                <p className="text-xs text-white/75 mt-1">
                  Manage exam schedules, year-level tracks, and session status.
                </p>
              </div>

              <button
                onClick={() => setModal(true)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 transition-colors cursor-pointer shrink-0"
              >
                <Plus size={15} />
                <span>Create Exam</span>
              </button>
            </div>

            {/* Exams Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Examination</th>
                      <th className="px-4 py-3.5">Year &amp; Track</th>
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Duration</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {exams.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-[#64748B]">
                          No exams created yet. Click &quot;Create Exam&quot; to add one.
                        </td>
                      </tr>
                    ) : (
                      exams.map((e) => (
                        <tr key={e.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="font-bold text-[#1D2433]">{e.name}</div>
                            <div className="text-xs text-[#64748B] font-mono mt-0.5">{e.code || `EXAM-${e.id}`}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col gap-1 items-start">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#1E3576]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1E3576] border border-[#1E3576]/20 tabular-nums">
                                {e.year_level || "Unassigned Year"}
                                {e.program?.code ? ` · ${e.program.code}` : ""}
                              </span>
                              <span className="text-[11px] text-[#64748B]">
                                {Array.isArray(e.skills) && e.skills.length > 0
                                  ? e.skills
                                      .filter((s: any) => s.enabled !== false)
                                      .map((s: any) => {
                                        if (s.skill_type === "word") return "Word";
                                        if (s.skill_type === "spreadsheet") return "Spreadsheet";
                                        if (s.skill_type === "database") return "Database";
                                        if (s.skill_type === "programming") {
                                          return s.programming_language
                                            ? `Programming (${String(s.programming_language).toUpperCase()})`
                                            : "Programming";
                                        }
                                        return `${String(s.skill_type).replace(/_/g, " ")} (legacy)`;
                                      })
                                      .join(" + ")
                                  : "Competencies not configured"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 text-[#334155]">
                              <Calendar size={13} className="text-[#64748B]" />
                              <span className="font-medium tabular-nums">
                                {e.date
                                  ? new Date(e.date).toLocaleDateString(undefined, {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })
                                  : "-"}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5 text-[#334155]">
                              <Clock size={13} className="text-[#64748B]" />
                              <span className="font-mono font-medium tabular-nums">{e.time_limit || 180} min</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusChip status={e.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <a
                                href={`/proctor/rubrics?exam_id=${e.id}`}
                                className="inline-flex min-h-[40px] items-center rounded-lg border border-[#2A4AA8]/30 px-3 py-1.5 text-xs font-bold text-[#1E3576] hover:bg-[#2A4AA8]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]"
                              >
                                Rubric
                              </a>
                              {e.status !== "active" && (
                                <button
                                  onClick={() => handleStatus(e.id, "activate")}
                                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 px-3 py-1.5 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A] hover:text-white transition-colors cursor-pointer"
                                  title="Activate Exam"
                                >
                                  <PlayCircle size={13} />
                                  <span>Activate</span>
                                </button>
                              )}
                              {e.status === "active" && (
                                <button
                                  onClick={() => handleStatus(e.id, "close")}
                                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-600 hover:text-white transition-colors cursor-pointer"
                                  title="Close Exam"
                                >
                                  <StopCircle size={13} />
                                  <span>Close</span>
                                </button>
                              )}
                              <button
                                onClick={() => setDeleteExamTarget(e)}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                                title="Delete Exam"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* School Years Header Banner */}
            <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    School Years
                  </h2>
                  {selectedCycle && (
                    <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40 tabular-nums">
                      {selectedCycle.school_year_label} Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/75 mt-1">
                  Manage academic school years for rosters, proctor assignments, and score records.
                </p>
              </div>

              <button
                onClick={() => {
                  setSyModalTab("create");
                  setSyModalOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 transition-colors cursor-pointer shrink-0"
              >
                <Plus size={15} />
                <span>Create School Year</span>
              </button>
            </div>

            {/* School Years Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">School Year</th>
                      <th className="px-4 py-3.5">Term Dates</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Notes</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {cycles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-[#64748B]">
                          No school years configured yet. Click &quot;Create School Year&quot; to add one.
                        </td>
                      </tr>
                    ) : (
                      cycles.map((c) => {
                        const isSelected = selectedCycle?.id === c.id;
                        const isProcessing = syActionLoadingId === c.id;

                        return (
                          <tr key={c.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[#1D2433] text-sm tabular-nums">
                                  {c.school_year_label}
                                </span>
                                {c.is_active && (
                                  <span className="rounded bg-[#BFF5D9] px-2 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                                    Active
                                  </span>
                                )}
                                {isSelected && (
                                  <span className="rounded bg-[#2A4AA8]/10 px-2 py-0.5 text-[10px] font-bold text-[#2A4AA8]">
                                    Viewing
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5 text-[#334155]">
                                <Calendar size={13} className="text-[#64748B]" />
                                <span className="font-medium tabular-nums">
                                  {c.start_date
                                    ? new Date(c.start_date).toLocaleDateString(undefined, {
                                        month: "short",
                                        year: "numeric",
                                      })
                                    : "Start N/A"}{" "}
                                  to{" "}
                                  {c.end_date
                                    ? new Date(c.end_date).toLocaleDateString(undefined, {
                                        month: "short",
                                        year: "numeric",
                                      })
                                    : "Present"}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              {c.is_active ? (
                                <span className="inline-flex items-center rounded-full bg-[#10B981]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A6B0A] border border-[#10B981]/20">
                                  Active
                                </span>
                              ) : c.status === "archived" ? (
                                <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#64748B] border border-[#E2E8F0]">
                                  Archived
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200">
                                  Inactive
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-[#64748B] max-w-xs truncate">
                              {c.description || "Revalida cycle"}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {!c.is_active && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleSetSyActive(c)}
                                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 px-3 py-1.5 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                                    title="Set as Active School Year"
                                  >
                                    {isProcessing ? (
                                      <Loader2 size={13} className="animate-spin" />
                                    ) : (
                                      <Check size={13} />
                                    )}
                                    <span>Set Active</span>
                                  </button>
                                )}

                                {!c.is_active && c.status !== "archived" && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleArchiveSy(c)}
                                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer disabled:opacity-50"
                                    title="Archive School Year"
                                  >
                                    <Archive size={13} />
                                    <span>Archive</span>
                                  </button>
                                )}

                                {!c.is_active && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleDeleteSy(c)}
                                    aria-label={`Delete ${c.school_year_label}`}
                                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
                                    title="Delete School Year"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Modal: New Exam Dialog */}
        {modal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <div className="w-[calc(100vw-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap size={18} className="text-[#2A4AA8] shrink-0" />
                  <h3 className="text-base font-bold text-[#1D2433]">Create Exam</h3>
                </div>
                <button
                  onClick={() => setModal(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1D2433] transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3.5 text-xs">
                {/* Year Level & Approved Competencies */}
                <div className="rounded-xl border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1E3576]">Year Level &amp; Approved Competencies</span>
                    <span className="text-[11px] font-semibold text-[#2A4AA8]">4 Official Domains</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="exam-year-level" className="font-bold text-[#1D2433]">Year Level *</label>
                      <select
                        id="exam-year-level"
                        value={form.year_level}
                        onChange={(e) => handleYearChange(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                      >
                        {YEAR_LEVEL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="exam-program-select" className="font-bold text-[#1D2433]">Program</label>
                      <select
                        id="exam-program-select"
                        value={form.program_id}
                        onChange={(e) => {
                          const progId = e.target.value;
                          const matched = programs.find((p) => String(p.id) === progId);
                          setForm((f) => ({
                            ...f,
                            program_id: progId,
                            department_id: matched ? String(matched.department_id) : f.department_id,
                            course_id: "",
                          }));
                        }}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                      >
                        <option value="">All / Optional Program</option>
                        {programs.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.code} - {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {departments.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="exam-department-select" className="font-bold text-[#1D2433]">Department</label>
                        <select
                          id="exam-department-select"
                          value={form.department_id}
                          onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
                          className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                        >
                          <option value="">Optional Department</option>
                          {departments.map((d) => (
                            <option key={d.id} value={String(d.id)}>
                              {d.code} - {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {courses.length > 0 && (
                        <div className="space-y-1">
                          <label htmlFor="exam-course-select" className="font-bold text-[#1D2433]">Course</label>
                          <select
                            id="exam-course-select"
                            value={form.course_id}
                            onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
                            className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                          >
                            <option value="">Optional Course</option>
                            {courses
                              .filter((c) => !form.program_id || String(c.program_id) === form.program_id)
                              .map((c) => (
                                <option key={c.id} value={String(c.id)}>
                                  {c.code} - {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="block font-bold text-[#1D2433]">Enabled Competencies *</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {APPROVED_COMPETENCIES.map((comp) => {
                        const checked = form.selectedSkills.includes(comp.key);
                        return (
                          <label
                            key={comp.key}
                            className={cn(
                              "flex min-h-[40px] items-center gap-2.5 rounded-lg border px-3 py-2 cursor-pointer transition-colors",
                              checked
                                ? "border-[#2A4AA8] bg-white text-[#1E3576] font-semibold"
                                : "border-[#E4E7EE] bg-white/70 text-[#64748B]"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSkill(comp.key)}
                              className="h-4 w-4 accent-[#2A4AA8]"
                            />
                            <span>{comp.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {form.selectedSkills.includes("programming") && (
                    <div className="space-y-1">
                      <label htmlFor="exam-prog-lang" className="font-bold text-[#1D2433]">Programming Language</label>
                      <select
                        id="exam-prog-lang"
                        value={form.programmingLanguage}
                        onChange={(e) => handleLanguageChange(e.target.value as ProgrammingLang)}
                        className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none"
                      >
                        <option value="c">C (.c)</option>
                        <option value="java">Java (.java)</option>
                        <option value="python">Python (.py)</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Exam Title *</label>
                  <input
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    placeholder="e.g. Practical Revalida 2026 - BSIT 1 Word Track"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[#1D2433]">Exam Code *</label>
                    <button
                      type="button"
                      onClick={handleRegenerateCode}
                      className="text-[11px] font-semibold text-[#2A4AA8] hover:underline cursor-pointer"
                    >
                      Auto-Generate
                    </button>
                  </div>
                  <input
                    value={form.code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-xs uppercase tracking-wide text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    placeholder="e.g. REV-2026-Y1A"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1D2433]">Exam Date</label>
                    <input
                      type="date"
                      value={form.date}
                      onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                      className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3 text-xs text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-[#1D2433]">Time Limit (minutes)</label>
                    <input
                      type="number"
                      value={form.time_limit}
                      onChange={(e) => setForm((f) => ({ ...f, time_limit: Number(e.target.value) }))}
                      className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3 text-xs font-mono font-bold text-[#1D2433] tabular-nums focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs leading-relaxed text-[#667085]">
                    The exam starts as a draft. An assigned Proctor Evaluator must approve rubric criteria for every enabled competency before EDP activates the examination.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Student Instructions</label>
                  <textarea
                    value={form.instructions}
                    onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
                    rows={3}
                    className="w-full rounded-xl border border-[#E4E7EE] p-3 text-xs leading-relaxed text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors resize-none"
                    placeholder="Instructions shown to students..."
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E4E7EE] py-2.5 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={saving || !form.name.trim()}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Create Exam"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Delete Confirmation Alert Dialog */}
        <AlertDialog open={!!deleteExamTarget} onOpenChange={(open) => !open && setDeleteExamTarget(null)}>
          <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-bold text-[#1D2433]">
                Delete Exam?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-[#64748B] leading-relaxed">
                Permanently delete &quot;{deleteExamTarget?.name}&quot; ({deleteExamTarget?.code})? This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-4 gap-2">
              <AlertDialogCancel
                disabled={deleting}
                className="min-h-[44px] rounded-xl border-[#E4E7EE] text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC]"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={deleting}
                onClick={(e) => {
                  e.preventDefault();
                  confirmDelete();
                }}
                className="min-h-[44px] rounded-xl bg-[#D92D20] text-xs font-bold text-white hover:bg-[#B42318] shadow-xs"
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Modal: School Year Management */}
        <SchoolYearManagementModal
          open={syModalOpen}
          onOpenChange={setSyModalOpen}
          initialTab={syModalTab}
        />
      </div>
    </AppShell>
  );
}
