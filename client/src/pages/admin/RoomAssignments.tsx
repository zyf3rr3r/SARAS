/**
 * RoomAssignments.tsx - Admin Room & Workstation Allocation Management.
 * Live API: list, bulk CSV/XLSX import, edit, delete, and printable door signage PDF export.
 */
import AppShell from "@/components/saras/AppShell";
import { adminApi, examsApi, type Exam } from "@/api/services";
import type { RoomAssignment } from "@/api/services";
import ProctorRosterManager from "./ProctorRosterManager";
import {
  Building2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  Download,
  Printer,
  UserCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";
import { ACADEMIC_PROGRAMS, YEAR_LEVELS, formatYearLevel } from "@/lib/rosterFilters";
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

type Tab = "assignments" | "proctors" | "rooms";

const inputCls =
  "h-11 w-full rounded-xl border border-[#E4E7EE] px-3.5 text-xs font-medium outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 bg-white transition-colors";

interface Room {
  id: number;
  name: string;
  capacity: number;
  time_slot: string | null;
}

export default function RoomAssignments() {
  const [tab, setTab] = useState<Tab>("assignments");

  const [assignments, setAssignments] = useState<RoomAssignment[]>([]);
  const [loadingAssign, setLoadingAssign] = useState(true);
  const [errorAssign, setErrorAssign] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<RoomAssignment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [importExamId, setImportExamId] = useState("");
  const [importRoomId, setImportRoomId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number>(1);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [newRoom, setNewRoom] = useState({ name: "", capacity: "", time_slot: "" });
  const [savingRoom, setSavingRoom] = useState(false);
  const [exportingDoorPdf, setExportingDoorPdf] = useState(false);
  const [deleteAssignTarget, setDeleteAssignTarget] = useState<RoomAssignment | null>(null);
  const [deleteRoomTarget, setDeleteRoomTarget] = useState<Room | null>(null);

  const loadAssignments = async () => {
    setLoadingAssign(true);
    setErrorAssign(null);
    try {
      const { data } = await adminApi.listAssignments();
      const list = Array.isArray(data)
        ? (data as RoomAssignment[])
        : data && Array.isArray((data as any).data)
        ? ((data as any).data as RoomAssignment[])
        : [];
      setAssignments(list);
    } catch {
      setAssignments([]);
      setErrorAssign("Room assignments could not be loaded. Check your connection and refresh.");
    } finally {
      setLoadingAssign(false);
    }
  };

  const loadRooms = async () => {
    setLoadingRooms(true);
    try {
      const [{ data }, examResponse] = await Promise.all([adminApi.listRooms(), examsApi.list()]);
      const list = Array.isArray(data)
        ? (data as Room[])
        : data && Array.isArray((data as any).data)
        ? ((data as any).data as Room[])
        : [];
      setRooms(list);
      const examList = Array.isArray(examResponse.data) ? examResponse.data : [];
      setExams(examList);
      if (examList.length > 0) setImportExamId(current => current || String(examList[0].id));
      if (list.length > 0) setImportRoomId(current => current || String(list[0].id));
      if (list.length > 0) setSelectedRoomId(list[0].id);
    } catch {
      setRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    loadAssignments();
    loadRooms();
  }, []);

  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    return assignments.filter((a) => {
      const matchRoom = selectedRoomFilter === "all" || String(a.room?.id) === selectedRoomFilter;
      if (!matchRoom) return false;
      if (!q) return true;
      const s = q.toLowerCase();
      return [a.student_id, a.student_name, a.program, a.year_level, a.section, a.room?.name, a.instructor?.name, a.time_slot]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(s);
    });
  }, [assignments, q, selectedRoomFilter]);

  const activeRoomObj = useMemo(() => {
    return rooms.find((r) => r.id === selectedRoomId) ?? rooms[0];
  }, [rooms, selectedRoomId]);

  const handleExportDoorSignagePdf = async () => {
    if (!selectedRoomId) return;
    setExportingDoorPdf(true);
    try {
      const res = await adminApi.exportDoorSignagePdf(selectedRoomId);
      const cleanName = (activeRoomObj?.name || "Room").replace(/[^a-zA-Z0-9]/g, "_");
      const filename = `SMCC_Door_Signage_${cleanName}.pdf`;
      await downloadBlob(res.data, filename);
      toast.success("Door signage PDF exported!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Door Signage PDF.");
    } finally {
      setExportingDoorPdf(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!importExamId || !importRoomId) {
      toast.error("Select an exam and room before importing students.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("exam_id", importExamId);
      formData.append("room_id", importRoomId);
      const { data } = await adminApi.uploadAssignments(formData);
      const result = data as { imported?: number; warnings?: string[] };
      toast.success(`Imported ${result.imported ?? "?"} assignments`);
      if (result.warnings?.length) {
        toast.warning(`${result.warnings.length} row${result.warnings.length === 1 ? "" : "s"} skipped`, {
          description: result.warnings.slice(0, 3).join(" "),
        });
      }
      await loadAssignments();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data?.message ??
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        "Upload failed. Check the file format and try again.";
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await adminApi.downloadRoomAssignmentsTemplateCsv();
      await downloadBlob(res.data, "saras_room_assignments_template.csv");
      toast.success("CSV template downloaded.");
    } catch {
      const csv = [
        "student_id,student_name,program,year_level,section,room,time_slot,date,instructor",
        '2022-01438,"Frenzel RG T. Ferrer",BSIT,4,"BSIT 4-A","Room 301","08:00 AM - 10:00 AM",2026-07-21,"Prof. Rowena Dela Cruz"',
        '2022-01439,"Juan Dela Cruz",BSCS,4,"BSCS 4-A","Room 301","08:00 AM - 10:00 AM",2026-07-21,"Prof. Rowena Dela Cruz"',
        '2022-01440,"Maria Clara Reyes",BLIS,3,"BLIS 3-B","Room 302","10:00 AM - 12:00 PM",2026-07-21,"Prof. Rowena Dela Cruz"',
      ].join("\r\n");
      await downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "saras_room_assignments_template.csv");
      toast.success("CSV template downloaded.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const confirmDeleteAssignment = async () => {
    if (!deleteAssignTarget) return;
    try {
      await adminApi.deleteAssignment(deleteAssignTarget.id);
      setAssignments((prev) => prev.filter((a) => a.id !== deleteAssignTarget.id));
      toast.success("Assignment deleted");
    } catch {
      toast.error("Failed to delete assignment");
    } finally {
      setDeleteAssignTarget(null);
    }
  };

  const handleSaveAssignment = async () => {
    if (!editing) return;
    try {
      await adminApi.updateAssignment(editing.id, {
        student_id: editing.student_id,
        student_name: editing.student_name,
        program: editing.program,
        year_level: editing.year_level,
        section: editing.section,
        seat_number: editing.seat_number,
      });
      setAssignments((prev) => (prev.map((a) => (a.id === editing.id ? editing : a))));
      setEditing(null);
      toast.success("Assignment updated");
    } catch {
      toast.error("Failed to update assignment");
    }
  };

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
      setRooms((prev) => [...prev, data as Room]);
      setNewRoom({ name: "", capacity: "", time_slot: "" });
      toast.success("Room created successfully");
    } catch {
      toast.error("Failed to create room");
    } finally {
      setSavingRoom(false);
    }
  };

  const confirmDeleteRoom = async () => {
    if (!deleteRoomTarget) return;
    try {
      await adminApi.deleteRoom(deleteRoomTarget.id);
      setRooms((prev) => prev.filter((r) => r.id !== deleteRoomTarget.id));
      toast.success("Room deleted");
    } catch {
      toast.error("Failed to delete room");
    } finally {
      setDeleteRoomTarget(null);
    }
  };

  const assignedSeatsCount = assignments.filter((a) => a.seat_number).length;
  const uniqueProctorsCount = new Set(
    assignments.map((a) => a.proctor?.name || a.instructor?.name).filter(Boolean)
  ).size;

  return (
    <AppShell role="admin" title="Room Assignments">
      <div className="space-y-6">
        {/* Header with Navigation Tabs */}
        <div className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Room Assignments
            </h2>
            <p className="text-xs text-white/80 mt-1">
              Manage student room assignments, seat numbers, and proctor schedules.
            </p>
          </div>

          {/* Tab Buttons */}
          <div className="grid grid-cols-3 sm:inline-flex rounded-xl border border-white/20 bg-white/10 p-1 shadow-2xs w-full sm:w-auto backdrop-blur-xs">
            <button
              onClick={() => setTab("assignments")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                tab === "assignments"
                  ? "bg-white text-[#1E3576] shadow-xs font-bold"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
            >
              <Users size={14} className="shrink-0" />
              <span className="truncate">Students</span>
            </button>
            <button
              onClick={() => setTab("proctors")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                tab === "proctors"
                  ? "bg-white text-[#1E3576] shadow-xs font-bold"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
            >
              <UserCheck size={14} className="shrink-0" />
              <span className="truncate">Proctors</span>
            </button>
            <button
              onClick={() => setTab("rooms")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                tab === "rooms"
                  ? "bg-white text-[#1E3576] shadow-xs font-bold"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
            >
              <Building2 size={14} className="shrink-0" />
              <span className="truncate">Rooms</span>
            </button>
          </div>
        </div>

        {errorAssign && tab === "assignments" && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorAssign}</div>}

        {tab === "proctors" && <ProctorRosterManager />}

        {tab === "assignments" && (
          <div className="space-y-4">
            {/* Workstation & Logistics Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 text-center shadow-xs">
                <div className="text-2xl font-mono font-bold text-[#1D2433] tabular-nums">{assignments.length}</div>
                <div className="text-xs font-bold text-[#64748B] uppercase mt-1">Students</div>
              </div>
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 text-center shadow-xs">
                <div className="text-2xl font-mono font-bold text-[#2A4AA8] tabular-nums">{rooms.length}</div>
                <div className="text-xs font-bold text-[#64748B] uppercase mt-1">Rooms</div>
              </div>
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 text-center shadow-xs">
                <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums">{assignedSeatsCount}</div>
                <div className="text-xs font-bold text-[#64748B] uppercase mt-1">Assigned Seats</div>
              </div>
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4 text-center shadow-xs">
                <div className="text-2xl font-mono font-bold text-[#1D2433] tabular-nums">{uniqueProctorsCount}</div>
                <div className="text-xs font-bold text-[#64748B] uppercase mt-1">Proctors</div>
              </div>
            </div>

            {/* Search & Actions Bar */}
            <div className="space-y-3 rounded-2xl border border-[#E4E7EE] bg-white p-4 shadow-xs">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search by student name, ID, or section..."
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-9 pr-3 text-xs text-[#1D2433] placeholder:text-[#94A3B8] outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20 transition-colors"
                  />
                </div>

                <select
                  value={selectedRoomFilter}
                  onChange={(e) => {
                    setSelectedRoomFilter(e.target.value);
                    if (e.target.value !== "all") {
                      setSelectedRoomId(Number(e.target.value));
                    }
                  }}
                  className="h-11 w-full sm:w-48 min-w-0 truncate rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs font-bold text-[#1D2433] outline-none transition-colors focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                >
                  <option value="all">All Rooms</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={loadAssignments}
                  disabled={loadingAssign}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-3.5 text-xs font-bold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors shrink-0"
                  title="Refresh Roster"
                >
                  <RefreshCw size={13} className={loadingAssign ? "animate-spin text-[#2A4AA8]" : ""} />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-t border-[#E4E7EE] pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-0">
                  <div>
                    <label className="sr-only" htmlFor="import-exam">Import exam</label>
                    <select
                      id="import-exam"
                      value={importExamId}
                      onChange={event => setImportExamId(event.target.value)}
                      className="h-11 w-full min-w-0 truncate rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1D2433] outline-none transition-colors focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                      aria-label="Exam for imported students"
                    >
                      <option value="">Select exam for import</option>
                      {exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="sr-only" htmlFor="import-room">Import room</label>
                    <select
                      id="import-room"
                      value={importRoomId}
                      onChange={event => setImportRoomId(event.target.value)}
                      className="h-11 w-full min-w-0 truncate rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1D2433] outline-none transition-colors focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                      aria-label="Room for imported students"
                    >
                      <option value="">Select room for import</option>
                      {rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.xlsx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f);
                    }}
                  />
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading || !importExamId || !importRoomId}
                    className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2A4AA8] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1E3576] disabled:opacity-50"
                  >
                    {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                    <span>{uploading ? "Importing..." : "Import CSV / Excel"}</span>
                  </button>

                  <button
                    onClick={handleDownloadTemplate}
                    disabled={downloadingTemplate}
                    className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E4E7EE] bg-white px-3 py-2 text-xs font-bold text-[#1D2433] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
                  >
                    {downloadingTemplate ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                    <span>CSV Template</span>
                  </button>

                  <button
                    onClick={handleExportDoorSignagePdf}
                    disabled={exportingDoorPdf || rooms.length === 0}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#2A4AA8] bg-white px-3 py-2 text-xs font-bold text-[#2A4AA8] transition-colors hover:bg-[#2A4AA8]/5 disabled:opacity-50"
                  >
                    {exportingDoorPdf ? <Loader2 size={13} className="animate-spin" /> : <Printer size={13} />}
                    <span>Door Signage PDF</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Assignments Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Student ID</th>
                      <th className="px-4 py-3.5">Student Name</th>
                      <th className="px-4 py-3.5">Course &amp; Section</th>
                      <th className="px-4 py-3.5">Room</th>
                      <th className="px-4 py-3.5">Proctor</th>
                      <th className="px-4 py-3.5">Time Slot</th>
                      <th className="px-4 py-3.5">Seat</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {loadingAssign ? (
                      <tr><td colSpan={8} className="px-6 py-12 text-center text-[#64748B]"><Loader2 size={16} className="mx-auto mb-2 animate-spin"/>Loading room assignments...</td></tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-[#64748B]">
                          No room assignments found matching your search.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((a) => {
                        return (
                          <tr key={a.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="px-5 py-3.5 font-mono font-bold text-[#1D2433] tabular-nums">
                              {a.student_id}
                            </td>
                            <td className="px-4 py-3.5 font-bold text-[#1D2433]">
                              {a.student_name}
                            </td>
                            <td className="px-4 py-3.5 text-[#64748B]">
                              <div className="font-semibold text-[#344054]">
                                {a.program ?? "Unspecified"} · {formatYearLevel(a.year_level)}
                              </div>
                              <div className="mt-0.5 text-xs">{a.section ?? "No section"}</div>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-[#1D2433]">
                              <div className="flex items-center gap-1.5">
                                <Building2 size={13} className="text-[#2A4AA8]" />
                                <span>{a.room?.name ?? "-"}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-[#64748B]">{a.proctor?.name ?? "-"}</td>
                            <td className="px-4 py-3.5 font-mono text-xs text-[#64748B] tabular-nums">{a.time_slot ?? "-"}</td>
                            <td className="px-4 py-3.5">
                              <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {a.seat_number ? `Seat ${a.seat_number}` : "Unassigned"}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => setEditing({ ...a })}
                                  title="Edit Assignment"
                                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1D2433] transition-colors"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  onClick={() => setDeleteAssignTarget(a)}
                                  title="Delete Assignment"
                                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-600 transition-colors"
                                >
                                  <Trash2 size={15} />
                                </button>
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
          </div>
        )}

        {tab === "rooms" && (
          <div className="space-y-6">
            {/* Create Room Form */}
            <div className="rounded-2xl border border-[#E4E7EE] bg-white p-5 sm:p-6 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-[#1D2433]">Add Computer Room / Lab</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#64748B]">Room Name</label>
                  <input
                    value={newRoom.name}
                    onChange={(e) => setNewRoom((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Computer Lab 3"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#64748B]">Capacity</label>
                  <input
                    type="number"
                    value={newRoom.capacity}
                    onChange={(e) => setNewRoom((p) => ({ ...p, capacity: e.target.value }))}
                    placeholder="e.g. 40"
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#64748B]">Time Slot</label>
                  <input
                    value={newRoom.time_slot}
                    onChange={(e) => setNewRoom((p) => ({ ...p, time_slot: e.target.value }))}
                    placeholder="e.g. 08:00 AM - 05:00 PM"
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                onClick={handleCreateRoom}
                disabled={savingRoom || !newRoom.name || !newRoom.capacity}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#2A4AA8] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E3576] disabled:opacity-50 transition-colors"
              >
                {savingRoom ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                <span>Add Room</span>
              </button>
            </div>

            {/* Room List Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E4E7EE] bg-white shadow-xs w-full min-w-0">
              <div className="overflow-x-auto w-full min-w-0">
                <table className="w-full min-w-[500px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EE] bg-[#F8FAFC] text-xs font-bold text-[#64748B] uppercase tracking-wider">
                      <th className="px-5 py-3.5">Room Name</th>
                      <th className="px-4 py-3.5">Capacity</th>
                      <th className="px-4 py-3.5">Time Slot</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EE]">
                    {rooms.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-5 py-3.5 font-bold text-[#1D2433]">
                          <div className="flex items-center gap-2">
                            <Building2 size={15} className="text-[#2A4AA8]" />
                            <span>{r.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#64748B] tabular-nums">{r.capacity} PCs</td>
                        <td className="px-4 py-3.5 text-[#64748B]">{r.time_slot ?? "-"}</td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => setDeleteRoomTarget(r)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                            title="Delete Room"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Assignment Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white shadow-xl p-5 sm:p-6 space-y-4 border border-[#E4E7EE]">
            <div className="flex items-center justify-between border-b border-[#E4E7EE] pb-3">
              <h3 className="text-base font-bold text-[#1D2433]">Edit Student Assignment</h3>
              <button onClick={() => setEditing(null)} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:text-[#1D2433] hover:bg-[#F8FAFC] transition-colors">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#64748B]">Student ID</label>
                <input
                  value={editing.student_id}
                  onChange={(e) => setEditing({ ...editing, student_id: e.target.value })}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#64748B]">Student Name</label>
                <input
                  value={editing.student_name}
                  onChange={(e) => setEditing({ ...editing, student_name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#64748B]">Section</label>
                <input
                  value={editing.section ?? ""}
                  onChange={(e) => setEditing({ ...editing, section: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#64748B]">Course</label>
                  <select
                    value={editing.program ?? ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        program: (e.target.value || null) as RoomAssignment["program"],
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">Unspecified</option>
                    {ACADEMIC_PROGRAMS.map((program) => (
                      <option key={program} value={program}>{program}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#64748B]">Year Level</label>
                  <select
                    value={editing.year_level ?? ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        year_level: e.target.value
                          ? (Number(e.target.value) as RoomAssignment["year_level"])
                          : null,
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">Unspecified</option>
                    {YEAR_LEVELS.map((yearLevel) => (
                      <option key={yearLevel} value={yearLevel}>{formatYearLevel(yearLevel)}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#64748B]">Seat Number</label>
                <input
                  value={editing.seat_number ?? ""}
                  onChange={(e) => setEditing({ ...editing, seat_number: e.target.value })}
                  placeholder="e.g. 01"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 border-t border-[#E4E7EE] pt-3">
              <button
                onClick={() => setEditing(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#E4E7EE] px-4 py-2.5 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAssignment}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2A4AA8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E3576] shadow-xs transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Assignment Confirmation Dialog */}
      <AlertDialog open={!!deleteAssignTarget} onOpenChange={(open) => !open && setDeleteAssignTarget(null)}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-[#1D2433]">
              Delete Room Assignment?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-[#64748B] leading-relaxed">
              Remove the room assignment for &quot;{deleteAssignTarget?.student_name}&quot; ({deleteAssignTarget?.student_id})?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="min-h-[44px] rounded-xl border-[#E4E7EE] text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDeleteAssignment();
              }}
              className="min-h-[44px] rounded-xl bg-[#D92D20] text-xs font-bold text-white hover:bg-[#B42318] shadow-xs"
            >
              Delete Assignment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Room Confirmation Dialog */}
      <AlertDialog open={!!deleteRoomTarget} onOpenChange={(open) => !open && setDeleteRoomTarget(null)}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-[#1D2433]">
              Delete Room?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-[#64748B] leading-relaxed">
              Delete room &quot;{deleteRoomTarget?.name}&quot;? Students assigned to this room may need reassignment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="min-h-[44px] rounded-xl border-[#E4E7EE] text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDeleteRoom();
              }}
              className="min-h-[44px] rounded-xl bg-[#D92D20] text-xs font-bold text-white hover:bg-[#B42318] shadow-xs"
            >
              Delete Room
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
