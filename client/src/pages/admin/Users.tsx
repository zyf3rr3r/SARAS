/**
 * Users.tsx — Admin Institutional User Directory & Role Management.
 * Manages students, faculty evaluators, and system administrators with granular RBAC permissions.
 */
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import { useState, useEffect } from "react";
import { toast } from "sonner";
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
  User,
  Users as UsersIcon,
  CheckCircle2,
} from "lucide-react";

interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: "student" | "faculty" | "admin";
  created_at: string;
}

const ROLE_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  student: {
    label: "Examinee / Student",
    color: "bg-[#2A4AA8]/10 text-[#2A4AA8]",
    icon: <GraduationCap size={13} />,
  },
  faculty: {
    label: "Proctor Evaluator",
    color: "bg-[#0A6B0A]/10 text-[#0A6B0A]",
    icon: <BookOpen size={13} />,
  },
  admin: {
    label: "System Administrator",
    color: "bg-amber-100 text-amber-800",
    icon: <ShieldCheck size={13} />,
  },
};

interface FormState {
  name: string;
  email: string;
  role: "student" | "faculty" | "admin";
  password: string;
}

const EMPTY_FORM: FormState = { name: "", email: "", role: "student", password: "" };

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadUsers = () => {
    setLoading(true);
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
        // Fallback mock users for demo mode
        const mockUsers: UserRecord[] = [
          {
            id: 1,
            name: "Frenzel RG T. Ferrer",
            email: "student@smccnasipit.edu.ph",
            role: "student",
            created_at: "2026-06-01T08:00:00",
          },
          {
            id: 2,
            name: "Prof. Rowena Dela Cruz",
            email: "faculty@smccnasipit.edu.ph",
            role: "faculty",
            created_at: "2026-05-15T08:00:00",
          },
          {
            id: 3,
            name: "Administrator (Dean / Head)",
            email: "admin@smccnasipit.edu.ph",
            role: "admin",
            created_at: "2026-05-01T08:00:00",
          },
          {
            id: 4,
            name: "Maria Angelica P. Sabornido",
            email: "msabornido@smccnasipit.edu.ph",
            role: "student",
            created_at: "2026-06-02T09:00:00",
          },
          {
            id: 5,
            name: "Dr. Eduardo Santos",
            email: "esantos@smccnasipit.edu.ph",
            role: "faculty",
            created_at: "2026-05-10T10:00:00",
          },
        ];
        setUsers(mockUsers);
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
    setForm({ name: u.name, email: u.email, role: u.role, password: "" });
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
      if (editingUser) {
        const payload: Partial<FormState> = { name: form.name, email: form.email, role: form.role };
        if (form.password) payload.password = form.password;
        await adminApi.updateUser(editingUser.id, payload);
        toast.success("User account updated successfully.");
      } else {
        await adminApi.createUser(form);
        toast.success("User account created successfully.");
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

  const handleDelete = async (u: UserRecord) => {
    if (!confirm(`Permanently delete account for "${u.name}"? This cannot be undone.`)) return;
    setDeletingId(u.id);
    try {
      await adminApi.deleteUser(u.id);
      toast.success("User account deleted.");
      setUsers(prev => prev.filter(x => x.id !== u.id));
    } catch {
      toast.error("Failed to delete user account.");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = users.filter(u => {
    const matchSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const counts = {
    all: users.length,
    student: users.filter(u => u.role === "student").length,
    faculty: users.filter(u => u.role === "faculty").length,
    admin: users.filter(u => u.role === "admin").length,
  };

  return (
    <AppShell role="admin" title="User Management">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E4E7EE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[#1D2433]">
                Institutional Directory & Access Roles
              </h2>
              <span className="rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-xs font-bold text-[#2A4AA8] tabular-nums">
                {counts.all} Total Accounts
              </span>
            </div>
            <p className="mt-1 text-sm text-[#667085]">
              Manage student candidates, proctor evaluators, and system administrators across the CCIS assessment portal.
            </p>
          </div>

          <button
            onClick={() => { setEditingUser(null); setForm(EMPTY_FORM); setModalOpen(true); }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] transition-colors shrink-0"
          >
            <Plus size={15} />
            <span>Add User Account</span>
          </button>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap rounded-xl border border-[#E4E7EE] bg-white p-1 shadow-xs">
            {(["all", "student", "faculty", "admin"] as const).map(r => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  roleFilter === r
                    ? "bg-[#2A4AA8] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#1D2433]"
                }`}
              >
                <span>{r === "all" ? "All Users" : r === "faculty" ? "Proctors" : r}</span>
                <span className="ml-1.5 font-mono text-xs tabular-nums opacity-80">
                  ({counts[r]})
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="h-9 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-3 text-xs text-[#1D2433] placeholder:text-[#94A3B8] shadow-xs outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
            />
          </div>
        </div>

        {/* Directory Table */}
        <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs">
          {loading ? (
            <div className="flex h-48 items-center justify-center gap-2.5 text-[#64748B]">
              <Loader2 size={18} className="animate-spin text-[#2A4AA8]" />
              <span className="text-xs font-medium">Loading institutional users...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#64748B]">
              No user accounts found matching your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                    <th className="px-5 py-3.5">User Identity</th>
                    <th className="px-4 py-3.5">Institutional Email</th>
                    <th className="px-4 py-3.5">Assigned Role</th>
                    <th className="px-4 py-3.5">Created Date</th>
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
                            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-xs font-bold text-[#2A4AA8]">
                              {u.name.charAt(0)}
                            </div>
                            <div className="font-bold text-[#1D2433]">{u.name}</div>
                          </div>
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
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#2A4AA8] transition-colors"
                              title="Edit User"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(u)}
                              disabled={deletingId === u.id}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-40"
                              title="Delete User"
                            >
                              {deletingId === u.id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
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
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 border border-[#E4E7EE]">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <h3 className="text-base font-bold text-[#1D2433]">
                {editingUser ? "Edit User Account" : "Create New User Account"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Full Legal Name</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  required
                  placeholder="e.g. Juan Dela Cruz"
                  className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Institutional Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required
                  placeholder="name@smccnasipit.edu.ph"
                  className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-[#1D2433]">Portal Role</label>
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value as FormState["role"] }))}
                  className="h-10 w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                >
                  <option value="student">Student / Examinee</option>
                  <option value="faculty">Proctor Evaluator</option>
                  <option value="admin">System Administrator</option>
                </select>
              </div>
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
                  className="h-10 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                />
              </div>
              <div className="flex gap-3 pt-2 border-t border-[#E4E7EE]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 rounded-xl border border-[#E4E7EE] py-2.5 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-[#2A4AA8] py-2.5 text-xs font-bold text-white hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
                >
                  {saving ? <Loader2 size={14} className="animate-spin mx-auto" /> : editingUser ? "Save Changes" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
