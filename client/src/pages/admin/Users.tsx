/** Admin User Management — list, create, edit, delete users */
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, X, Search, ShieldCheck, GraduationCap, BookOpen } from "lucide-react";

interface User {
  id: number;
  name: string;
  email: string;
  role: "student" | "faculty" | "admin";
  created_at: string;
}

const ROLE_LABELS: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  student:  { label: "Student",  color: "bg-[#EEF4FF] text-[#2A4AA8]", icon: <GraduationCap size={12} /> },
  faculty:  { label: "Faculty",  color: "bg-[#F0FDF4] text-[#0A6B0A]", icon: <BookOpen size={12} /> },
  admin:    { label: "Admin",    color: "bg-[#FFF7ED] text-[#B45309]", icon: <ShieldCheck size={12} /> },
};

interface FormState {
  name: string;
  email: string;
  role: "student" | "faculty" | "admin";
  password: string;
}

const EMPTY_FORM: FormState = { name: "", email: "", role: "student", password: "" };

export default function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadUsers = () => {
    setLoading(true);
    adminApi.getUsers()
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
        setUsers(list);
      })
      .catch(() => {
        // Fallback mock users for demo mode
        const mockUsers: User[] = [
          { id: 1, name: "Frenzel RG T. Ferrer", email: "student@smccnasipit.edu.ph", role: "student", created_at: "2026-06-01T08:00:00" },
          { id: 2, name: "Prof. Rowena Dela Cruz", email: "faculty@smccnasipit.edu.ph", role: "faculty", created_at: "2026-05-15T08:00:00" },
          { id: 3, name: "Administrator (Dean / Head)", email: "admin@smccnasipit.edu.ph", role: "admin", created_at: "2026-05-01T08:00:00" },
          { id: 4, name: "Maria Angelica P. Sabornido", email: "msabornido@smccnasipit.edu.ph", role: "student", created_at: "2026-06-02T09:00:00" },
          { id: 5, name: "Dr. Eduardo Santos", email: "esantos@smccnasipit.edu.ph", role: "faculty", created_at: "2026-05-10T10:00:00" },
        ];
        setUsers(mockUsers);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadUsers(); }, []);

  const openCreate = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setForm({ name: u.name, email: u.email, role: u.role, password: "" });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { toast.error("Name and email are required."); return; }
    if (!editingUser && !form.password) { toast.error("Password is required for new users."); return; }
    setSaving(true);
    try {
      if (editingUser) {
        const payload: Partial<FormState> = { name: form.name, email: form.email, role: form.role };
        if (form.password) payload.password = form.password;
        await adminApi.updateUser(editingUser.id, payload);
        toast.success("User updated.");
      } else {
        await adminApi.createUser(form);
        toast.success("User created.");
      }
      setModalOpen(false);
      loadUsers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? "Failed to save user.";
      toast.error(msg);
    } finally { setSaving(false); }
  };

  const handleDelete = async (u: User) => {
    if (!confirm(`Delete user "${u.name}"? This cannot be undone.`)) return;
    setDeletingId(u.id);
    try {
      await adminApi.deleteUser(u.id);
      toast.success("User deleted.");
      setUsers(prev => prev.filter(x => x.id !== u.id));
    } catch { toast.error("Failed to delete user."); }
    finally { setDeletingId(null); }
  };

  const filtered = users.filter(u => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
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
      {/* Header row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-white p-1 border border-[#E4E7EE]">
          {(["all", "student", "faculty", "admin"] as const).map(r => (
            <button key={r} onClick={() => setRoleFilter(r)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                roleFilter === r ? "bg-[#2A4AA8] text-white" : "text-[#667085] hover:text-[#1D2433]"
              }`}>
              {r === "all" ? `All (${counts.all})` : `${r.charAt(0).toUpperCase() + r.slice(1)} (${counts[r]})`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search users..."
              className="h-9 w-52 rounded-lg border border-[#E4E7EE] pl-8 pr-3 text-sm outline-none focus:border-[#2A4AA8]"
            />
          </div>
          <button onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]">
            <Plus size={15} /> Add User
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-[#667085]">
            <Loader2 size={18} className="animate-spin" /> Loading users...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#667085]">No users found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-[#E4E7EE] bg-[#F6F7FB]">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">Name</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">Email</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">Role</th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">Created</th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#667085]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EE]">
              {filtered.map(u => {
                const roleInfo = ROLE_LABELS[u.role] ?? ROLE_LABELS.student;
                return (
                  <tr key={u.id} className="hover:bg-[#F6F7FB]/60 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-[#1D2433]">{u.name}</td>
                    <td className="px-5 py-3.5 text-[#667085]">{u.email}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${roleInfo.color}`}>
                        {roleInfo.icon} {roleInfo.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#667085]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(u)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#EEF4FF] hover:text-[#2A4AA8] transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => handleDelete(u)} disabled={deletingId === u.id}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#667085] hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-40">
                          {deletingId === u.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1D2433]">
                {editingUser ? "Edit User" : "Create New User"}
              </h2>
              <button onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F6F7FB]">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#667085]">Full Name</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  required placeholder="e.g. Juan Dela Cruz"
                  className="h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#667085]">Institutional Email</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required placeholder="name@smccnasipit.edu.ph"
                  className="h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#667085]">Role</label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as FormState["role"] }))}
                  className="h-10 w-full rounded-lg border border-[#E4E7EE] bg-white px-3 text-sm outline-none focus:border-[#2A4AA8]">
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#667085]">
                  Password {editingUser && <span className="text-[#667085]/60">(leave blank to keep current)</span>}
                </label>
                <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required={!editingUser} placeholder={editingUser ? "Leave blank to keep current" : "Min. 6 characters"}
                  minLength={editingUser ? 0 : 6}
                  className="h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8]" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)}
                  className="flex-1 rounded-lg border border-[#E4E7EE] py-2.5 text-sm font-semibold text-[#667085] hover:bg-[#F6F7FB]">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="flex-1 rounded-lg bg-[#2A4AA8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-60">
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
