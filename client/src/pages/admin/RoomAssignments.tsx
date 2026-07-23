/** Admin — Room Assignment Management. Upload CSV assignment lists, view/edit/
 * delete assignments, and manage rooms & time slots (SMCC pre-made list model). */
import AppShell from "@/components/saras/AppShell";
import {
  roomAssignments as seedAssignments,
  rooms as seedRooms,
  timeSlots as seedTimeSlots,
  type Room,
  type RoomAssignment,
  type TimeSlot,
} from "@/lib/mockData";
import {
  Building2,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Tab = "assignments" | "rooms" | "timeslots";

const inputCls =
  "h-10 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20";

export default function RoomAssignments() {
  const [tab, setTab] = useState<Tab>("assignments");
  const [assignments, setAssignments] = useState<RoomAssignment[]>(seedAssignments);
  const [rooms, setRooms] = useState<Room[]>(seedRooms);
  const [slots, setSlots] = useState<TimeSlot[]>(seedTimeSlots);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<RoomAssignment | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [editingSlot, setEditingSlot] = useState<TimeSlot | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    if (!q) return assignments;
    const s = q.toLowerCase();
    return assignments.filter(a =>
      (a.studentId + (a.studentName ?? "") + a.program + a.room + a.instructorName + a.timeSlot)
        .toLowerCase()
        .includes(s),
    );
  }, [assignments, q]);

  /** Parse uploaded CSV: StudentID,Program,YearLevel,Room,TimeSlot,InstructorName */
  const handleCsvUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? "");
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length === 0) throw new Error("File is empty");
        // Skip header row if present
        const start = /studentid/i.test(lines[0]) ? 1 : 0;
        const parsed: RoomAssignment[] = [];
        const errors: string[] = [];
        for (let i = start; i < lines.length; i++) {
          const cols = lines[i].split(",").map(c => c.trim());
          if (cols.length < 6) {
            errors.push(`Row ${i + 1}: expected 6 columns, got ${cols.length}`);
            continue;
          }
          const [studentId, program, yearLevel, room, timeSlot, instructorName] = cols;
          if (!/^\d{4}-?\d{5,6}$/.test(studentId)) {
            errors.push(`Row ${i + 1}: invalid Student ID "${studentId}"`);
            continue;
          }
          parsed.push({
            studentId,
            program,
            yearLevel: Number(yearLevel) || 1,
            room,
            timeSlot,
            instructorName,
            date: "February 12, 2026",
          });
        }
        if (parsed.length === 0) throw new Error(errors[0] ?? "No valid rows found");
        setAssignments(prev => {
          const ids = new Set(parsed.map(p => p.studentId));
          return [...prev.filter(a => !ids.has(a.studentId)), ...parsed];
        });
        toast.success(`Imported ${parsed.length} assignment${parsed.length === 1 ? "" : "s"}`, {
          description: errors.length ? `${errors.length} row(s) skipped: ${errors[0]}` : "Assignment list validated and stored.",
        });
      } catch (err: any) {
        toast.error("Upload failed", { description: err.message ?? "Could not parse the CSV file." });
      }
    };
    reader.readAsText(file);
  };

  const deleteAssignment = (id: string) => {
    setAssignments(prev => prev.filter(a => a.studentId !== id));
    toast.success("Assignment deleted", { description: `Student ID ${id} removed from the list.` });
  };

  const saveEdit = (updated: RoomAssignment) => {
    setAssignments(prev => prev.map(a => (a.studentId === updated.studentId ? updated : a)));
    setEditing(null);
    toast.success("Assignment updated", { description: `Changes to ${updated.studentId} saved.` });
  };

  const saveRoom = (updated: Room, isNew: boolean) => {
    setRooms(prev => (isNew ? [...prev, updated] : prev.map(r => (r.id === updated.id ? updated : r))));
    setEditingRoom(null);
    toast.success(isNew ? "Room created" : "Room updated", { description: `${updated.name} saved.` });
  };

  const saveSlot = (updated: TimeSlot, isNew: boolean) => {
    setSlots(prev => (isNew ? [...prev, updated] : prev.map(s => (s.id === updated.id ? updated : s))));
    setEditingSlot(null);
    toast.success(isNew ? "Time slot created" : "Time slot updated", { description: `${updated.label} saved.` });
  };

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "assignments", label: "Assignment List", icon: Users },
    { key: "rooms", label: "Rooms", icon: Building2 },
    { key: "timeslots", label: "Time Slots", icon: Clock },
  ];

  return (
    <AppShell role="admin" title="Room Assignments">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-[#1D2433]">Room Assignment Management</h2>
        <p className="text-sm text-[#667085]">
          Pre-create the exam room assignment list — students register against this list using their Student ID.
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors " +
              (tab === t.key
                ? "bg-[#2A4AA8] text-white shadow-sm"
                : "border border-[#E4E7EE] bg-white text-[#667085] hover:border-[#2A4AA8]/40")
            }>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "assignments" && (
        <>
          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search by Student ID, Room, or Instructor…"
                className="h-10 w-80 max-w-full rounded-lg border border-[#E4E7EE] bg-white pl-9 pr-3 text-sm focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) handleCsvUpload(f);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="ml-auto flex h-10 items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
              <Upload className="h-4 w-4" /> Upload CSV
            </button>
          </div>
          <p className="mb-4 text-xs text-[#667085]">
            CSV format: <span className="font-mono">StudentID,Program,YearLevel,Room,TimeSlot,InstructorName</span>
          </p>

          {/* Assignments table */}
          <div className="overflow-hidden rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                    <th className="px-6 py-3">Student ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Year</th>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Time Slot</th>
                    <th className="px-4 py-3">Instructor</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a, i) => (
                    <tr key={a.studentId} className={i % 2 ? "bg-[#F6F7FB]/50" : ""}>
                      <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-semibold text-[#2A4AA8]">
                        {a.studentId}
                      </td>
                      <td className="px-4 py-3.5 text-[#1D2433]">{a.studentName ?? "—"}</td>
                      <td className="px-4 py-3.5 text-[#1D2433]">{a.program}</td>
                      <td className="px-4 py-3.5 text-[#1D2433]">{a.yearLevel}</td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-[#2A4AA8]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2A4AA8]">
                          {a.room}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#1D2433]">{a.timeSlot}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#1D2433]">{a.instructorName}</td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <button
                          onClick={() => setEditing({ ...a })}
                          aria-label={`Edit ${a.studentId}`}
                          className="mr-1 rounded-md p-2 text-[#2A4AA8] hover:bg-[#2A4AA8]/10">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteAssignment(a.studentId)}
                          aria-label={`Delete ${a.studentId}`}
                          className="rounded-md p-2 text-[#D92D20] hover:bg-[#D92D20]/10">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-6 py-10 text-center text-sm text-[#667085]">
                        No assignments match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[#E4E7EE] bg-[#F6F7FB] px-6 py-3 text-xs text-[#667085]">
              Showing {filtered.length} of {assignments.length} assignments · Students register by looking up their
              Student ID against this list
            </div>
          </div>
        </>
      )}

      {tab === "rooms" && (
        <>
          <div className="mb-4 flex justify-end">
            <button
              onClick={() =>
                setEditingRoom({
                  id: `room-${String(rooms.length + 1).padStart(3, "0")}`,
                  name: "",
                  capacity: 30,
                  timeSlot: slots[0]?.label ?? "",
                  instructorId: `fac-${String(rooms.length + 1).padStart(3, "0")}`,
                  instructorName: "",
                })
              }
              className="flex h-10 items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
              <Plus className="h-4 w-4" /> New Room
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map(r => {
              const assigned = assignments.filter(a => a.room === r.name).length;
              return (
                <div key={r.id} className="rounded-lg border border-[#E4E7EE] bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2A4AA8]/10">
                        <Building2 className="h-5 w-5 text-[#2A4AA8]" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#1D2433]">{r.name}</div>
                        <div className="text-xs text-[#667085]">Capacity: {r.capacity}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditingRoom({ ...r })}
                      aria-label={`Edit ${r.name}`}
                      className="rounded-md p-2 text-[#2A4AA8] hover:bg-[#2A4AA8]/10">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 space-y-1.5 text-sm">
                    <div className="flex items-center gap-2 text-[#667085]">
                      <Clock className="h-4 w-4" /> {r.timeSlot}
                    </div>
                    <div className="flex items-center gap-2 text-[#667085]">
                      <Users className="h-4 w-4" /> {r.instructorName}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-[#E4E7EE] pt-3 text-xs text-[#667085]">
                    <span className="font-semibold text-[#1D2433]">{assigned}</span> / {r.capacity} students assigned
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "timeslots" && (
        <>
          <div className="mb-4 flex justify-end">
            <button
              onClick={() =>
                setEditingSlot({
                  id: `slot-${String(slots.length + 1).padStart(3, "0")}`,
                  label: "",
                  date: "February 12, 2026",
                })
              }
              className="flex h-10 items-center gap-2 rounded-lg bg-[#2A4AA8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
              <Plus className="h-4 w-4" /> New Time Slot
            </button>
          </div>
          <div className="overflow-hidden rounded-lg border border-[#E4E7EE] bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EE] bg-[#F6F7FB] text-left text-xs font-semibold uppercase tracking-wide text-[#667085]">
                  <th className="px-6 py-3">Time Slot</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Rooms Using</th>
                  <th className="px-4 py-3">Students</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((s, i) => {
                  const roomsUsing = rooms.filter(r => r.timeSlot === s.label).map(r => r.name);
                  const students = assignments.filter(a => a.timeSlot === s.label).length;
                  return (
                    <tr key={s.id} className={i % 2 ? "bg-[#F6F7FB]/50" : ""}>
                      <td className="whitespace-nowrap px-6 py-3.5 font-semibold text-[#1D2433]">{s.label}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#1D2433]">{s.date}</td>
                      <td className="px-4 py-3.5 text-[#667085]">{roomsUsing.join(", ") || "—"}</td>
                      <td className="px-4 py-3.5 text-[#1D2433]">{students}</td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <button
                          onClick={() => setEditingSlot({ ...s })}
                          aria-label={`Edit ${s.label}`}
                          className="rounded-md p-2 text-[#2A4AA8] hover:bg-[#2A4AA8]/10">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Edit assignment modal */}
      {editing && (
        <Modal title={`Edit Assignment — ${editing.studentId}`} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <Field label="Program">
              <input value={editing.program} onChange={e => setEditing({ ...editing, program: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Year Level">
              <input
                type="number"
                min={1}
                max={4}
                value={editing.yearLevel}
                onChange={e => setEditing({ ...editing, yearLevel: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
            <Field label="Room">
              <select value={editing.room} onChange={e => setEditing({ ...editing, room: e.target.value })} className={inputCls}>
                {rooms.map(r => (
                  <option key={r.id} value={r.name}>{r.name}</option>
                ))}
                {!rooms.some(r => r.name === editing.room) && <option value={editing.room}>{editing.room}</option>}
              </select>
            </Field>
            <Field label="Time Slot">
              <select value={editing.timeSlot} onChange={e => setEditing({ ...editing, timeSlot: e.target.value })} className={inputCls}>
                {slots.map(s => (
                  <option key={s.id} value={s.label}>{s.label}</option>
                ))}
                {!slots.some(s => s.label === editing.timeSlot) && <option value={editing.timeSlot}>{editing.timeSlot}</option>}
              </select>
            </Field>
            <Field label="Instructor">
              <input value={editing.instructorName} onChange={e => setEditing({ ...editing, instructorName: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <ModalActions onCancel={() => setEditing(null)} onSave={() => saveEdit(editing)} />
        </Modal>
      )}

      {/* Edit/create room modal */}
      {editingRoom && (
        <Modal
          title={rooms.some(r => r.id === editingRoom.id) ? `Edit Room — ${editingRoom.name}` : "New Room"}
          onClose={() => setEditingRoom(null)}>
          <div className="space-y-3">
            <Field label="Room Name">
              <input
                value={editingRoom.name}
                onChange={e => setEditingRoom({ ...editingRoom, name: e.target.value })}
                placeholder="e.g., COMLAB 3"
                className={inputCls}
              />
            </Field>
            <Field label="Capacity">
              <input
                type="number"
                min={1}
                value={editingRoom.capacity}
                onChange={e => setEditingRoom({ ...editingRoom, capacity: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
            <Field label="Time Slot">
              <select
                value={editingRoom.timeSlot}
                onChange={e => setEditingRoom({ ...editingRoom, timeSlot: e.target.value })}
                className={inputCls}>
                {slots.map(s => (
                  <option key={s.id} value={s.label}>{s.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Assigned Instructor">
              <input
                value={editingRoom.instructorName}
                onChange={e => setEditingRoom({ ...editingRoom, instructorName: e.target.value })}
                placeholder="e.g., Prof. Santos"
                className={inputCls}
              />
            </Field>
          </div>
          <ModalActions
            onCancel={() => setEditingRoom(null)}
            onSave={() => {
              if (!editingRoom.name.trim() || !editingRoom.instructorName.trim()) {
                toast.error("Room name and instructor are required");
                return;
              }
              saveRoom(editingRoom, !rooms.some(r => r.id === editingRoom.id));
            }}
          />
        </Modal>
      )}

      {/* Edit/create time slot modal */}
      {editingSlot && (
        <Modal
          title={slots.some(s => s.id === editingSlot.id) ? `Edit Time Slot — ${editingSlot.label}` : "New Time Slot"}
          onClose={() => setEditingSlot(null)}>
          <div className="space-y-3">
            <Field label="Time Slot Label">
              <input
                value={editingSlot.label}
                onChange={e => setEditingSlot({ ...editingSlot, label: e.target.value })}
                placeholder="e.g., 8-10 AM"
                className={inputCls}
              />
            </Field>
            <Field label="Date">
              <input
                value={editingSlot.date}
                onChange={e => setEditingSlot({ ...editingSlot, date: e.target.value })}
                placeholder="e.g., February 12, 2026"
                className={inputCls}
              />
            </Field>
          </div>
          <ModalActions
            onCancel={() => setEditingSlot(null)}
            onSave={() => {
              if (!editingSlot.label.trim()) {
                toast.error("Time slot label is required");
                return;
              }
              saveSlot(editingSlot, !slots.some(s => s.id === editingSlot.id));
            }}
          />
        </Modal>
      )}
    </AppShell>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-[#E4E7EE] bg-white p-6 shadow-lg"
        onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#1D2433]">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-[#667085] hover:bg-[#F6F7FB]">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">{label}</label>
      {children}
    </div>
  );
}

function ModalActions({ onCancel, onSave }: { onCancel: () => void; onSave: () => void }) {
  return (
    <div className="mt-5 flex gap-3">
      <button
        onClick={onCancel}
        className="h-10 flex-1 rounded-lg border border-[#E4E7EE] bg-white text-sm font-semibold text-[#667085] transition-colors hover:bg-[#F6F7FB]">
        Cancel
      </button>
      <button
        onClick={onSave}
        className="h-10 flex-1 rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
        Save Changes
      </button>
    </div>
  );
}
