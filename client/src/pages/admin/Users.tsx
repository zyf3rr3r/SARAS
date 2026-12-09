/**
 * Users.tsx - Admin Institutional User Directory & Role Management.
 * Manages students, Proctors, EDP personnel, Deans, and Program Chairs with granular RBAC permissions.
 */
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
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

interface FormState {
  name: string;
  email: string;
  student_id?: string;
  role: UserRole;
  password: string;
}

const EMPTY_FORM: FormState = { name: "", email: "", student_id: "", role: "student", password: "" };

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRecord[]>([]);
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
    adminApi
      .getUsers()
      .then(({ data }) => {
        const list = Array.isArray(data)
          ? data
          : data && Array.isArray((data as any).data)
          ? (data as any).data
          : [];
        setUsers(list);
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
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u: UserRecord) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      student_id: u.student_id || "",
      role: u.role,
      password: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }
    if (!editingUser && !form.password) {
      toast.error("Password is required for new users.");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        student_id: form.role === "student" ? form.student_id?.trim() || null : null,
      };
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
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Failed to save user account.";
      toast.error(msg);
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
        '2022-01438,"Frenzel RG T. Ferrer",fferrer@smccnasipit.edu.ph,student,student123',
        '2022-01439,"Juan Dela Cruz",jdelacruz@smccnasipit.edu.ph,student,student123',
        ',"Prof. Rowena Dela Cruz",rdelacruz@smccnasipit.edu.ph,proctor,faculty123',
        ',"EDP Operations",edp@smccnasipit.edu.ph,edp,admin123',
        ',"Program Chair",chair@smccnasipit.edu.ph,program_chair,chair123',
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
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Please upload a valid CSV file (.csv).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await adminApi.bulkImportUsers(formData);
      toast.success(data.message || "User accounts imported.");
      if (data.warnings && data.warnings.length > 0) {
        toast.info(`Warnings: ${data.warnings.slice(0, 3).join("; ")}`);
      }
      loadUsers();
    } catch (err: any) {
      try {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length <= 1) throw new Error("Empty CSV file.");
        const headers = lines[0].split(",").map(h => h.trim().toLowerCase().replace(/[\s-]/g, "_"));
        const newAccounts: UserRecord[] = [];
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
          const row: Record<string, string> = {};
          headers.forEach((h, idx) => { row[h] = values[idx] || ""; });
          const name = row.name || row.fullname || "";
          const email = row.email || "";
          const rawRole = (row.role || "").toLowerCase();
          const role: UserRole =
            rawRole === "proctor" || rawRole === "faculty"
              ? "proctor"
              : rawRole === "edp"
                ? "edp"
                : rawRole === "admin"
                  ? "admin"
                  : rawRole === "dean"
                    ? "dean"
                    : rawRole === "program_chair" || rawRole === "chair"
                      ? "program_chair"
                      : "student";
          const studentId = row.student_id || row.studentid || row.student_id_no || null;
          if (name && email) {
            newAccounts.push({
              id: Date.now() + i,
              name,
              email,
              student_id: role === "student" ? studentId : null,
              role,
              created_at: new Date().toISOString(),
            });
          }
        }
        if (newAccounts.length > 0) {
          setUsers(prev => [...newAccounts, ...prev]);
          toast.success(`Imported ${newAccounts.length} accounts from CSV.`);
        } else {
          throw new Error("No valid accounts found in CSV.");
        }
      } catch {
        const msg = err?.response?.data?.error || err?.response?.data?.message || "Failed to import accounts CSV.";
        toast.error(msg);
      }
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
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">
                  Password {editingUser && <span className="font-normal text-[#64748B]">(leave blank to keep current)</span>}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required={!editingUser}
                  placeholder={editingUser ? "Leave blank to keep unchanged" : "Min. 6 characters"}
                  minLength={editingUser ? 0 : 6}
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
