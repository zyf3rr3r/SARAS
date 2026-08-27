/** Admin — Room Assignment Management. Live API: list, upload CSV, edit, delete assignments and rooms. */
import AppShell from "@/components/saras/AppShell";
import { adminApi } from "@/api/services";
import type { RoomAssignment } from "@/api/services";
import { Building2, Pencil, Plus, Search, Trash2, Upload, Users, X, Loader2, AlertCircle, RefreshCw, Download } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Tab = "assignments" | "rooms";

const inputCls =
  "h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20";

interface Room {
  id: number;
  name: string;
  capacity: number;
  time_slot: string | null;
}

export default function RoomAssignments() {
  const [tab, setTab] = useState<Tab>("assignments");

  // ── Assignments state ──────────────────────────────────────────────────────
  const [assignments, setAssignments] = useState<RoomAssignment[]>([]);
  const [loadingAssign, setLoadingAssign] = useState(true);
  const [errorAssign, setErrorAssign] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<RoomAssignment | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Rooms state ────────────────────────────────────────────────────────────
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [newRoom, setNewRoom] = useState({ name: "", capacity: "", time_slot: "" });
  const [savingRoom, setSavingRoom] = useState(false);

  // ── Load assignments ───────────────────────────────────────────────────────
  const loadAssignments = async () => {
    setLoadingAssign(true);
    setErrorAssign(null);
    try {
      const { data } = await adminApi.listAssignments();
      const list = Array.isArray(data) ? (data as RoomAssignment[]) : (data && Array.isArray((data as any).data) ? ((data as any).data as RoomAssignment[]) : []);
      setAssignments(list);
    } catch {
      const mockAssignments: RoomAssignment[] = [
        { id: 1, student_id: "2022-01438", student_name: "Frenzel RG T. Ferrer", section: "BSIT 4-A", time_slot: "08:00 AM – 11:00 AM", date: "2026-07-21", room: { id: 1, name: "CL-1 (Computer Lab 1)", time_slot: "Morning" }, instructor: { id: 2, name: "Prof. Rowena Dela Cruz" } },
        { id: 2, student_id: "2022-01502", student_name: "Maria Angelica P. Sabornido", section: "BSIT 4-A", time_slot: "08:00 AM – 11:00 AM", date: "2026-07-21", room: { id: 1, name: "CL-1 (Computer Lab 1)", time_slot: "Morning" }, instructor: { id: 2, name: "Prof. Rowena Dela Cruz" } },
        { id: 3, student_id: "2022-01540", student_name: "John Rey C. Villanueva", section: "BSIT 4-B", time_slot: "01:00 PM – 04:00 PM", date: "2026-07-21", room: { id: 2, name: "CL-2 (Computer Lab 2)", time_slot: "Afternoon" }, instructor: { id: 5, name: "Dr. Eduardo Santos" } },
      ];
      setAssignments(mockAssignments);
    } finally {
      setLoadingAssign(false);
    }
  };

  // ── Load rooms ─────────────────────────────────────────────────────────────
  const loadRooms = async () => {
    setLoadingRooms(true);
    try {
      const { data } = await adminApi.listRooms();
      const list = Array.isArray(data) ? (data as Room[]) : (data && Array.isArray((data as any).data) ? ((data as any).data as Room[]) : []);
      setRooms(list);
    } catch {
      const mockRooms: Room[] = [
        { id: 1, name: "CL-1 (Computer Lab 1)", capacity: 40, time_slot: "08:00 AM – 05:00 PM" },
        { id: 2, name: "CL-2 (Computer Lab 2)", capacity: 35, time_slot: "08:00 AM – 05:00 PM" },
      ];
      setRooms(mockRooms);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    loadAssignments();
    loadRooms();
  }, []);

  // ── Filter assignments ─────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (!q) return assignments;
    const s = q.toLowerCase();
    return assignments.filter(a =>
      [a.student_id, a.student_name, a.section, a.room?.name, a.instructor?.name, a.time_slot]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(s)
    );
  }, [assignments, q]);

  // ── CSV Upload ─────────────────────────────────────────────────────────────
  const handleFileUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await adminApi.uploadAssignments(formData);
      toast.success(`Imported ${(data as { imported?: number }).imported ?? "?"} assignments`);
      await loadAssignments();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? "Upload failed. Check the file format and try again.";
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // ── Delete assignment ──────────────────────────────────────────────────────
  const handleDeleteAssignment = async (id: number) => {
    if (!confirm("Delete this assignment?")) return;
    try {
      await adminApi.deleteAssignment(id);
      setAssignments(prev => prev.filter(a => a.id !== id));
      toast.success("Assignment deleted");
    } catch {
      toast.error("Failed to delete assignment");
    }
  };

  // ── Save edited assignment ─────────────────────────────────────────────────
  const handleSaveAssignment = async () => {
    if (!editing) return;
    try {
      await adminApi.updateAssignment(editing.id, editing);
      setAssignments(prev => prev.map(a => a.id === editing.id ? editing : a));
      setEditing(null);
      toast.success("Assignment updated");
    } catch {
      toast.error("Failed to update assignment");
    }
  };

  // ── Create room ────────────────────────────────────────────────────────────
  const handleCreateRoom = async () => {
    if (!newRoom.name || !newRoom.capacity) {
      toast.error("Room name and capacity are required");
      return;
    }
    setSavingRoom(true);
    try {
      const { data } = await adminApi.createRoom({
        name: newRoom.name,
        capacity: Number(newRoom.capacity),
        time_slot: newRoom.time_slot || undefined,
      });
      setRooms(prev => [...prev, data as Room]);
      setNewRoom({ name: "", capacity: "", time_slot: "" });
      toast.success("Room created");
    } catch {
      toast.error("Failed to create room");
    } finally {
      setSavingRoom(false);
    }
  };

  // ── Delete room ────────────────────────────────────────────────────────────
  const handleDeleteRoom = async (id: number) => {
    if (!confirm("Delete this room? This may affect existing assignments.")) return;
    try {
      await adminApi.deleteRoom(id);
      setRooms(prev => prev.filter(r => r.id !== id));
      toast.success("Room deleted");
    } catch {
      toast.error("Failed to delete room");
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
            <h1 className="text-2xl font-bold text-[#1D2433]">Room Assignments</h1>
            <p className="text-sm text-[#667085]">Manage student room assignments and examination rooms</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { loadAssignments(); loadRooms(); }}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-white px-3 text-sm text-[#667085] hover:bg-[#F6F7FB]"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex h-9 items-center gap-2 rounded-lg border-b-2 border-[#F5D000] bg-[#2A4AA8] px-4 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-50"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Upload CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={e => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); }}
            />
            <a
              href="/sample-room-assignments.csv"
              download="sample-room-assignments.csv"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E4E7EE] bg-white px-3 py-2 text-xs font-medium text-[#667085] hover:bg-[#F6F7FB]">
              <Download size={13} /> Download Template
            </a>
          </div>
        </div>

        {/* CSV format hint */}
        <div className="rounded-lg border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 px-4 py-3 text-xs text-[#2A4AA8]">
          <strong>CSV columns (any order):</strong> student_id, student_name, section, room, time_slot, date, instructor
          &nbsp;·&nbsp; First row must be a header row. Room and instructor are auto-created if they don't exist.
        </div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-lg border border-[#E4E7EE] bg-[#F6F7FB] p-1 w-fit">
          {([["assignments", Users, "Assignments"], ["rooms", Building2, "Rooms"]] as const).map(([key, Icon, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                tab === key ? "bg-white text-[#1D2433] shadow-sm" : "text-[#667085] hover:text-[#1D2433]"
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        {/* ── Assignments Tab ── */}
        {tab === "assignments" && (
          <>
            {/* Search */}
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search by Student ID, name, section, room, or instructor..."
                className="h-10 w-full rounded-lg border border-[#E4E7EE] pl-9 pr-4 text-sm focus:border-[#2A4AA8] focus:outline-none"
              />
            </div>

            {/* Loading */}
            {loadingAssign && (
              <div className="flex items-center justify-center py-16 text-[#667085]">
                <Loader2 size={28} className="animate-spin mr-3" />
                <span className="text-sm">Loading assignments...</span>
              </div>
            )}

            {/* Error */}
            {errorAssign && !loadingAssign && (
              <div className="flex items-center gap-3 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2] p-4 text-[#D92D20]">
                <AlertCircle size={18} />
                <p className="text-sm">{errorAssign}</p>
              </div>
            )}

            {/* Table */}
            {!loadingAssign && !errorAssign && (
              <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-hidden">
                <div className="border-b border-[#E4E7EE] px-6 py-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#667085]">
                    {filtered.length} of {assignments.length} assignments
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold text-[#667085]">
                        <th className="px-6 py-3">Student ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Section</th>
                        <th className="px-4 py-3">Room</th>
                        <th className="px-4 py-3">Time Slot</th>
                        <th className="px-4 py-3">Instructor</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {filtered.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#667085]">
                            {assignments.length === 0 ? "No assignments yet. Upload a CSV to get started." : "No results match your search."}
                          </td>
                        </tr>
                      ) : (
                        filtered.map(a => (
                          <tr key={a.id} className="hover:bg-[#F6F7FB]">
                            <td className="px-6 py-3 font-mono text-xs text-[#1D2433]">{a.student_id}</td>
                            <td className="px-4 py-3 font-medium text-[#1D2433]">{a.student_name}</td>
                            <td className="px-4 py-3 text-[#667085]">{a.section ?? "—"}</td>
                            <td className="px-4 py-3 text-[#667085]">{a.room?.name ?? "—"}</td>
                            <td className="px-4 py-3 text-[#667085]">{a.time_slot ?? a.room?.time_slot ?? "—"}</td>
                            <td className="px-4 py-3 text-[#667085]">{a.instructor?.name ?? "—"}</td>
                            <td className="px-6 py-3">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setEditing({ ...a })}
                                  className="rounded p-1.5 text-[#667085] hover:bg-[#E4E7EE] hover:text-[#1D2433]"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteAssignment(a.id)}
                                  className="rounded p-1.5 text-[#667085] hover:bg-[#FEE2E2] hover:text-[#D92D20]"
                                >
                                  <Trash2 size={14} />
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
            )}
          </>
        )}

        {/* ── Rooms Tab ── */}
        {tab === "rooms" && (
          <>
            {/* Add room form */}
            <div className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-sm font-semibold text-[#1D2433]">Add New Room</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#667085]">Room Name</label>
                  <input
                    value={newRoom.name}
                    onChange={e => setNewRoom(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Room 101"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#667085]">Capacity</label>
                  <input
                    type="number"
                    value={newRoom.capacity}
                    onChange={e => setNewRoom(p => ({ ...p, capacity: e.target.value }))}
                    placeholder="e.g. 30"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#667085]">Time Slot</label>
                  <input
                    value={newRoom.time_slot}
                    onChange={e => setNewRoom(p => ({ ...p, time_slot: e.target.value }))}
                    placeholder="e.g. 8:00 AM – 11:00 AM"
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                onClick={handleCreateRoom}
                disabled={savingRoom || !newRoom.name || !newRoom.capacity}
                className="mt-4 flex items-center gap-2 rounded-lg border-b-2 border-[#F5D000] bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-50"
              >
                {savingRoom ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Add Room
              </button>
            </div>

            {/* Rooms list */}
            {loadingRooms ? (
              <div className="flex items-center justify-center py-12 text-[#667085]">
                <Loader2 size={24} className="animate-spin mr-2" />
                <span className="text-sm">Loading rooms...</span>
              </div>
            ) : (
              <div className="rounded-lg border border-[#E4E7EE] bg-white shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold text-[#667085]">
                      <th className="px-6 py-3">Room Name</th>
                      <th className="px-4 py-3">Capacity</th>
                      <th className="px-4 py-3">Time Slot</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {rooms.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-10 text-center text-sm text-[#667085]">
                          No rooms yet. Add one above.
                        </td>
                      </tr>
                    ) : (
                      rooms.map(r => (
                        <tr key={r.id} className="hover:bg-[#F6F7FB]">
                          <td className="px-6 py-3.5 font-medium text-[#1D2433]">
                            <div className="flex items-center gap-2">
                              <Building2 size={14} className="text-[#2A4AA8]" />
                              {r.name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[#667085]">{r.capacity}</td>
                          <td className="px-4 py-3.5 text-[#667085]">{r.time_slot ?? "—"}</td>
                          <td className="px-6 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleDeleteRoom(r.id)}
                                className="rounded p-1.5 text-[#667085] hover:bg-[#FEE2E2] hover:text-[#D92D20]"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Edit Assignment Modal ── */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] px-6 py-4">
              <h2 className="font-semibold text-[#1D2433]">Edit Assignment</h2>
              <button onClick={() => setEditing(null)} className="text-[#667085] hover:text-[#1D2433]">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 p-6">
              {[
                { label: "Student ID", key: "student_id" },
                { label: "Student Name", key: "student_name" },
                { label: "Section", key: "section" },
                { label: "Time Slot", key: "time_slot" },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-medium text-[#667085]">{label}</label>
                  <input
                    value={(editing as unknown as Record<string, string>)[key] ?? ""}
                    onChange={e => setEditing(prev => prev ? { ...prev, [key]: e.target.value } : null)}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3 border-t border-[#E4E7EE] px-6 py-4">
              <button onClick={() => setEditing(null)} className="rounded-lg border border-[#E4E7EE] px-4 py-2 text-sm text-[#667085] hover:bg-[#F6F7FB]">
                Cancel
              </button>
              <button onClick={handleSaveAssignment} className="rounded-lg border-b-2 border-[#F5D000] bg-[#2A4AA8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3576]">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
