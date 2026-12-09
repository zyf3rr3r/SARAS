/**
 * Users.tsx - Admin Institutional User Directory & Role Management.
 * Manages students, Proctors, EDP personnel, Deans, and Program Chairs with granular RBAC permissions.
 */
import AppShell from "@/components/saras/AppShell";
import {
  adminApi,
  academicStructureApi,
  systemApi,
  type Department,
  type Program,
  type UserAccessScope,
} from "@/api/services";
import { useState, useEffect, useRef } from "react";
import { downloadBlob } from "@/lib/utils";
import { toast } from "sonner";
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
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Download,
  Upload,
} from "lucide-react";

type UserRole = "student" | "proctor" | "edp" | "admin" | "dean" | "program_chair";

interface UserRecord {
  id: number;
  name: string;
  email: string;
  student_id?: string | null;
  role: UserRole;
  department_id?: number | null;
  program_id?: number | null;
  access_scopes?: UserAccessScope[];
  created_at: string;
}

const ROLE_CONFIG: Record<UserRole, { label: string; color: string; icon: React.ReactNode }> = {
  student: {
    label: "Student Examinee",
    color: "bg-[#2A4AA8]/10 text-[#2A4AA8]",
    icon: <GraduationCap size={13} />,
  },
  proctor: {
    label: "Proctor Evaluator",
    color: "bg-[#0A6B0A]/10 text-[#0A6B0A]",
    icon: <BookOpen size={13} />,
  },
  edp: {
    label: "EDP System Administrator",
    color: "bg-amber-100 text-amber-800",
    icon: <ShieldCheck size={13} />,
  },
  admin: {
    label: "EDP System Administrator",
    color: "bg-amber-100 text-amber-800",
    icon: <ShieldCheck size={13} />,
  },
  dean: {
    label: "Dean / Program Chair (Dean)",
    color: "bg-[#1E3576]/10 text-[#1E3576]",
    icon: <BookOpen size={13} />,
  },
  program_chair: {
    label: "Dean / Program Chair (Chair)",
    color: "bg-[#1E3576]/10 text-[#1E3576]",
    icon: <BookOpen size={13} />,
  },
};

const OVERSIGHT_CAPABILITY_FIELDS = [
  { key: "can_manage_exams", label: "Manage Examinations" },
  { key: "can_manage_rosters", label: "Manage Student Rosters" },
  { key: "can_manage_proctors", label: "Manage Proctor Assignments" },
  { key: "can_manage_technical_config", label: "Manage Technical Config" },
  { key: "can_edit_rubrics", label: "Edit Academic Rubrics" },
  { key: "can_approve_rubrics", label: "Approve Academic Rubrics" },
  { key: "can_modify_scores", label: "Modify Criterion Scores" },
  { key: "can_validate_scores", label: "Validate Academic Results" },
  { key: "can_release_results", label: "Release Official Results" },
] as const;

type OversightCapabilityKey = (typeof OVERSIGHT_CAPABILITY_FIELDS)[number]["key"];

interface FormState {
  name: string;
  email: string;
  student_id?: string;
  role: UserRole;
  password: string;
  department_id: string;
  program_id: string;
  capabilities: Record<OversightCapabilityKey, boolean>;
}

const DEFAULT_CAPABILITIES: Record<OversightCapabilityKey, boolean> = {
  can_manage_exams: false,
  can_manage_rosters: false,
  can_manage_proctors: false,
  can_manage_technical_config: false,
  can_edit_rubrics: false,
  can_approve_rubrics: false,
  can_modify_scores: false,
  can_validate_scores: false,
  can_release_results: false,
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  student_id: "",
  role: "student",
  password: "",
  department_id: "",
  program_id: "",
  capabilities: { ...DEFAULT_CAPABILITIES },
};

export async function executeBulkUserImport(
  file: File,
  importApi: typeof adminApi.bulkImportUsers = adminApi.bulkImportUsers
): Promise<{
  ok: true;
  message: string;
  warnings: string[];
} | {
  ok: false;
  error: string;
}> {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return { ok: false, error: "Please upload a valid CSV file (.csv)." };
  }
  try {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await importApi(formData);
    return {
      ok: true,
      message: data.message || "User accounts imported.",
      warnings: Array.isArray(data.warnings) ? data.warnings : [],
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      "Bulk import failed on the server. No user accounts were created.";
    return { ok: false, error: msg };
  }
}

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [expandedAuthorityEnabled, setExpandedAuthorityEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserRecord | null>(null);

  const loadUsers = () => {
    setLoading(true);
    setLoadError("");
    Promise.all([
      adminApi.getUsers(),
      academicStructureApi.get().catch(() => null),
      systemApi.getHealth().catch(() => null),
    ])
      .then(([usersRes, structureRes, healthRes]) => {
        const data = usersRes.data;
        const list = Array.isArray(data)
          ? data
          : data && Array.isArray((data as any).data)
          ? (data as any).data
          : [];
        setUsers(list);
        if (structureRes?.data) {
          setDepartments(Array.isArray(structureRes.data.departments) ? structureRes.data.departments : []);
          setPrograms(Array.isArray(structureRes.data.programs) ? structureRes.data.programs : []);
        }
        setExpandedAuthorityEnabled(
          Boolean(healthRes?.data?.features?.expanded_oversight_authority)
        );
      })
      .catch(() => {
        setUsers([]);
        setLoadError("User accounts could not be loaded. Check your connection and try again.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openCreate = () => {
    setEditingUser(null);
    setForm({ ...EMPTY_FORM, capabilities: { ...DEFAULT_CAPABILITIES } });
    setModalOpen(true);
  };

  const openEdit = (u: UserRecord) => {
    setEditingUser(u);
    const primaryScope = u.access_scopes?.[0];
    const capabilities: Record<OversightCapabilityKey, boolean> = { ...DEFAULT_CAPABILITIES };
    if (primaryScope) {
      for (const field of OVERSIGHT_CAPABILITY_FIELDS) {
        capabilities[field.key] = Boolean(primaryScope[field.key]);
      }
    }
    setForm({
      name: u.name,
      email: u.email,
      student_id: u.student_id || "",
      role: u.role,
      password: "",
      department_id: primaryScope?.department_id
        ? String(primaryScope.department_id)
        : u.department_id
          ? String(u.department_id)
          : "",
      program_id: primaryScope?.program_id
        ? String(primaryScope.program_id)
        : u.program_id
          ? String(u.program_id)
          : "",
      capabilities,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }
    if (!editingUser && form.password.length < 8) {
      toast.error("Password must be at least 8 characters for new accounts.");
      return;
    }
    if (editingUser && form.password && form.password.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    setSaving(true);
    try {
      const isOversight = form.role === "dean" || form.role === "program_chair";
      const departmentId = form.department_id ? Number(form.department_id) : null;
      const programId = form.program_id ? Number(form.program_id) : null;
      const payload: any = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        student_id: form.role === "student" ? form.student_id?.trim() || null : null,
        department_id: departmentId,
        program_id: programId,
      };
      if (isOversight) {
        payload.access_scopes =
          departmentId || programId
            ? [
                {
                  department_id: departmentId,
                  program_id: programId,
                  scope_role: "oversight",
                  ...form.capabilities,
                },
              ]
            : [];
      }
      if (form.password) payload.password = form.password;

      if (editingUser) {
        await adminApi.updateUser(editingUser.id, payload);
        toast.success("User account updated.");
      } else {
        await adminApi.createUser(payload);
        toast.success("User account created.");
      }
      setModalOpen(false);
      loadUsers();
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data;
      toast.error(data?.message ?? data?.error ?? "Failed to save user account.");
    } finally {
      setSaving(false);
    }
  };

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await adminApi.downloadUsersTemplateCsv();
      await downloadBlob(res.data, "saras_user_accounts_template.csv");
      toast.success("CSV template downloaded.");
    } catch {
      const csv = [
        "student_id,name,email,role,password",
        'FIX-2026-001,"Synthetic Examinee One",student1.fixture@example.test,student,ReplaceWithStrongPass8!',
        ',"Synthetic Proctor Evaluator",proctor.fixture@example.test,proctor,ReplaceWithStrongPass8!',
        ',"Synthetic EDP Operator",edp.fixture@example.test,edp,ReplaceWithStrongPass8!',
        ',"Synthetic Program Chair",chair.fixture@example.test,program_chair,ReplaceWithStrongPass8!',
      ].join("\r\n");
      await downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "saras_user_accounts_template.csv");
      toast.success("CSV template downloaded.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const handleBulkImport = async (file: File) => {
    setImporting(true);
    try {
      const result = await executeBulkUserImport(file);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      if (result.warnings.length > 0) {
        toast.info(`Warnings: ${result.warnings.slice(0, 3).join("; ")}`);
      }
      loadUsers();
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeletingId(deleteUserTarget.id);
    try {
      await adminApi.deleteUser(deleteUserTarget.id);
      toast.success("User account deleted.");
      setUsers(prev => prev.filter(x => x.id !== deleteUserTarget.id));
    } catch {
      toast.error("Failed to delete user account.");
    } finally {
      setDeletingId(null);
      setDeleteUserTarget(null);
    }
  };

  const filtered = users.filter(u => {
    const matchSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.student_id ? u.student_id.toLowerCase().includes(search.toLowerCase()) : false);
    const matchRole =
      roleFilter === "all" ||
      (roleFilter === "edp" && (u.role === "edp" || u.role === "admin")) ||
      (roleFilter === "oversight" && (u.role === "dean" || u.role === "program_chair")) ||
      u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const counts = {
    all: users.length,
    student: users.filter(u => u.role === "student").length,
    proctor: users.filter(u => u.role === "proctor").length,
    edp: users.filter(u => u.role === "edp" || u.role === "admin").length,
    oversight: users.filter(u => u.role === "dean" || u.role === "program_chair").length,
  };

  return (
    <AppShell role="admin" title="User Management">
      <div className="space-y-6">
        {loadError && <div role="alert" className="rounded-xl border border-[#D92D20]/30 bg-[#FEE2E2] p-4 text-sm text-[#7A271A]">{loadError} <button type="button" onClick={loadUsers} className="ml-2 min-h-11 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#2A4AA8]">Try again</button></div>}
        {/* Header */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                User Accounts
              </h2>
              <span className="rounded-full bg-[#10B981]/25 px-2.5 py-0.5 text-xs font-bold text-[#34D399] border border-[#10B981]/40 tabular-nums">
                {counts.all} Total
              </span>
            </div>
            <p className="mt-1 text-xs text-white/75">
              Manage student, Proctor, EDP personnel, and Dean / Program Chair accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleBulkImport(f);
              }}
            />
            <button
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate}
              className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 text-xs font-bold text-white shadow-xs transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              {downloadingTemplate ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              <span>CSV Template</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 text-xs font-bold text-white shadow-xs transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              {importing ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              <span>{importing ? "Importing..." : "Import CSV"}</span>
            </button>

            <button
              onClick={openCreate}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#1E3576] shadow-xs hover:bg-white/90 transition-colors shrink-0 cursor-pointer"
            >
              <Plus size={15} />
              <span>Add User</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap rounded-xl border border-[#E4E7EE] bg-white p-1 shadow-xs w-full sm:w-auto gap-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "student", label: "Students" },
                { id: "proctor", label: "Proctors" },
                { id: "edp", label: "EDP" },
                { id: "oversight", label: "Deans / Chairs" },
              ] as const
            ).map(r => (
              <button
                key={r.id}
                onClick={() => setRoleFilter(r.id)}
                className={`flex min-h-[40px] items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  roleFilter === r.id
                    ? "bg-[#2A4AA8] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#1D2433]"
                }`}
              >
                <span>{r.label}</span>
                <span className="ml-1.5 font-mono text-xs tabular-nums opacity-80">
                  ({counts[r.id]})
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, email, or student ID..."
              className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-3 text-xs text-[#1D2433] placeholder:text-[#94A3B8] shadow-xs outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
            />
          </div>
        </div>

        {/* Directory Table */}
        <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
          {loading ? (
            <div className="flex h-48 items-center justify-center gap-2.5 text-[#64748B]">
              <Loader2 size={18} className="animate-spin text-[#2A4AA8]" />
              <span className="text-xs font-medium">Loading users...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#64748B]">
              No user accounts found matching your search.
            </div>
          ) : (
            <div className="overflow-x-auto w-full min-w-0">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Student ID</th>
                    <th className="px-4 py-3.5">Email</th>
                    <th className="px-4 py-3.5">Role</th>
                    <th className="px-4 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EE]">
                  {filtered.map(u => {
                    const roleInfo = ROLE_CONFIG[u.role] ?? ROLE_CONFIG.student;
                    return (
                      <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-xs font-bold text-[#2A4AA8]">
                              {u.name.charAt(0)}
                            </div>
                            <div className="font-bold text-[#1D2433]">{u.name}</div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {u.role === "student" ? (
                            u.student_id ? (
                              <span className="inline-flex items-center rounded-lg bg-[#2A4AA8]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#1E3576] border border-[#2A4AA8]/20 tabular-nums">
                                {u.student_id}
                              </span>
                            ) : (
                              <span className="text-xs text-[#94A3B8] italic">Unassigned</span>
                            )
                          ) : (
                            <span className="font-mono text-xs text-[#94A3B8]">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#64748B]">{u.email}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleInfo.color}`}
                          >
                            {roleInfo.icon}
                            <span>{roleInfo.label}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[#64748B] tabular-nums">
                          {new Date(u.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEdit(u)}
                              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#2A4AA8] transition-colors"
                              title="Edit User"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              onClick={() => setDeleteUserTarget(u)}
                              disabled={deletingId === u.id}
                              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-40"
                              title="Delete User"
                            >
                              {deletingId === u.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl space-y-4 border border-[#E4E7EE]">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <h3 className="text-base font-bold text-[#1D2433]">
                {editingUser ? "Edit User Account" : "Add User Account"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Full Name</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  required
                  placeholder="e.g. Juan Dela Cruz"
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required
                  placeholder="name@smccnasipit.edu.ph"
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Role</label>
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value as FormState["role"] }))}
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                >
                  <option value="student">Student</option>
                  <option value="proctor">Proctor</option>
                  <option value="edp">EDP Personnel</option>
                  <option value="admin">EDP Administrator</option>
                  <option value="program_chair">Program Chair</option>
                  <option value="dean">College Dean</option>
                </select>
              </div>
              {form.role === "student" && (
                <div className="space-y-1.5">
                  <label className="font-bold text-[#1D2433]">Student ID</label>
                  <input
                    value={form.student_id || ""}
                    onChange={e => setForm(f => ({ ...f, student_id: e.target.value }))}
                    placeholder="e.g. 2022-01438"
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 font-mono text-xs text-[#1D2433] placeholder:text-[#94A3B8] placeholder:font-sans focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors tabular-nums"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Used for student sign-in and room roster matching.
                  </p>
                </div>
              )}
              {(form.role === "dean" || form.role === "program_chair") && (
                <div className="space-y-3 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-bold text-[#1D2433]">Academic Unit Scope &amp; Permissions</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                      {expandedAuthorityEnabled
                        ? "Expanded oversight authority is institutionally enabled. Only explicitly checked capabilities apply within the assigned unit."
                        : "Expanded academic authority is currently disabled at the institutional level. Checked permissions remain inactive until authorized by policy."}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="user-department-select" className="font-bold text-[#1D2433]">Department</label>
                      <select
                        id="user-department-select"
                        value={form.department_id}
                        onChange={e => setForm(f => ({ ...f, department_id: e.target.value }))}
                        className="h-10 w-full rounded-lg border border-[#E4E7EE] bg-white px-2.5 text-xs text-[#1D2433]"
                      >
                        <option value="">Unassigned</option>
                        {departments.map(d => (
                          <option key={d.id} value={String(d.id)}>
                            {d.code} - {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="user-program-select" className="font-bold text-[#1D2433]">Program</label>
                      <select
                        id="user-program-select"
                        value={form.program_id}
                        onChange={e => setForm(f => ({ ...f, program_id: e.target.value }))}
                        className="h-10 w-full rounded-lg border border-[#E4E7EE] bg-white px-2.5 text-xs text-[#1D2433]"
                      >
                        <option value="">All Programs in Department</option>
                        {programs
                          .filter(p => !form.department_id || String(p.department_id) === form.department_id)
                          .map(p => (
                            <option key={p.id} value={String(p.id)}>
                              {p.code} - {p.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block font-bold text-[#1D2433]">Granular Capabilities (default off)</span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {OVERSIGHT_CAPABILITY_FIELDS.map(cap => (
                        <label
                          key={cap.key}
                          className="flex min-h-[36px] items-center gap-2 rounded-lg border border-[#E4E7EE] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#334155] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={form.capabilities[cap.key]}
                            onChange={e =>
                              setForm(f => ({
                                ...f,
                                capabilities: {
                                  ...f.capabilities,
                                  [cap.key]: e.target.checked,
                                },
                              }))
                            }
                            className="h-4 w-4 accent-[#2A4AA8]"
                          />
                          <span>{cap.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">
                  Password {editingUser && <span className="font-normal text-[#64748B]">(leave blank to keep current)</span>}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required={!editingUser}
                  placeholder={editingUser ? "Leave blank to keep unchanged" : "Min. 8 characters"}
                  minLength={editingUser ? 0 : 8}
                  className="h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2 border-t border-[#E4E7EE]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E4E7EE] py-2.5 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : editingUser ? "Save Changes" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      <AlertDialog open={!!deleteUserTarget} onOpenChange={(open) => !open && setDeleteUserTarget(null)}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-[#1D2433]">
              Delete User Account?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-[#64748B] leading-relaxed">
              Permanently delete &quot;{deleteUserTarget?.name}&quot; ({deleteUserTarget?.email})? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel
              disabled={deletingId !== null}
              className="min-h-[44px] rounded-xl border-[#E4E7EE] text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC]"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingId !== null}
              onClick={(e) => {
                e.preventDefault();
                confirmDeleteUser();
              }}
              className="min-h-[44px] rounded-xl bg-[#D92D20] text-xs font-bold text-white hover:bg-[#B42318] shadow-xs"
            >
              {deletingId !== null ? <Loader2 size={14} className="animate-spin" /> : "Delete User"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
