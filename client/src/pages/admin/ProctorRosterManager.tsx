import { adminApi, examsApi, type Exam, type RoomAssignment, type User } from "@/api/services";
import { AlertCircle, Check, Loader2, RefreshCw, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ACADEMIC_PROGRAMS,
  YEAR_LEVELS,
  filterRosterRows,
  formatYearLevel,
  type ProgramFilter,
  type YearLevelFilter,
} from "@/lib/rosterFilters";

interface Room { id: number; name: string; capacity: number; time_slot: string | null }
const selectClass = "h-11 w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-sm text-[#1D2433] outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20";

export default function ProctorRosterManager() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [proctors, setProctors] = useState<User[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [roster, setRoster] = useState<RoomAssignment[]>([]);
  const [legacy, setLegacy] = useState<RoomAssignment[]>([]);
  const [examId, setExamId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [proctorId, setProctorId] = useState("");
  const [programFilter, setProgramFilter] = useState<ProgramFilter>("all");
  const [yearLevelFilter, setYearLevelFilter] = useState<YearLevelFilter>("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [legacySelected, setLegacySelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examRes, roomRes, proctorRes, userRes, assignmentRes] = await Promise.all([
        examsApi.list(), adminApi.listRooms(), adminApi.getProctors(), adminApi.getUsers(), adminApi.listAssignments(),
      ]);
      const examList = Array.isArray(examRes.data) ? examRes.data : [];
      const roomList = Array.isArray(roomRes.data) ? roomRes.data as Room[] : [];
      setExams(examList);
      setRooms(roomList);
      setProctors(Array.isArray(proctorRes.data) ? proctorRes.data : []);
      setStudents(Array.isArray(userRes.data) ? userRes.data.filter(user => user.role === "student") : []);
      const assignments = Array.isArray(assignmentRes.data) ? assignmentRes.data : [];
      setLegacy(assignments.filter(row => row.exam_id == null));
      setExamId(current => current || (examList[0] ? String(examList[0].id) : ""));
      setRoomId(current => current || (roomList[0] ? String(roomList[0].id) : ""));
    } catch {
      setExams([]);
      setRooms([]);
      setProctors([]);
      setStudents([]);
      setRoster([]);
      setLegacy([]);
      setError("Roster setup could not be loaded. Check your connection and refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRoster = useCallback(async () => {
    if (!examId || !roomId) { setRoster([]); return; }
    setRosterLoading(true);
    setError(null);
    try {
      const { data } = await adminApi.getProctorRosters(Number(examId), Number(roomId));
      setRoster(Array.isArray(data) ? data : []);
      setSelected([]);
    } catch {
      setRoster([]);
      setError("This roster could not be loaded. Try refreshing.");
    } finally {
      setRosterLoading(false);
    }
  }, [examId, roomId]);

  useEffect(() => { void loadBase(); }, [loadBase]);
  useEffect(() => { void loadRoster(); }, [loadRoster]);

  const chosenProctor = useMemo(() => proctors.find(user => String(user.id) === proctorId), [proctors, proctorId]);
  const toggle = (ids: number[], id: number, setter: (value: number[]) => void) =>
    setter(ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);

  const assign = async (ids: number[], setIds: (value: number[]) => void, proctorUserId: number | null) => {
    if (!examId || !roomId || ids.length === 0) return;
    setSaving(true);
    try {
      await adminApi.bulkAssignProctor({ exam_id: Number(examId), room_id: Number(roomId), proctor_user_id: proctorUserId, assignment_ids: ids });
      toast.success(proctorUserId ? `Assigned ${ids.length} student${ids.length === 1 ? "" : "s"} to ${chosenProctor?.name ?? "the Proctor"}.` : "Proctor assignment removed.");
      setIds([]);
      await Promise.all([loadRoster(), loadBase()]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Could not save the roster. Refresh and try again.");
    } finally { setSaving(false); }
  };

  const linkStudent = async (row: RoomAssignment, studentUserId: number | null) => {
    try {
      await adminApi.updateAssignment(row.id, { student_user_id: studentUserId });
      await Promise.all([loadRoster(), loadBase()]);
      toast.success(studentUserId ? "Student account linked." : "Student account unlinked.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Could not link this student account.");
    }
  };

  const rosterRows = useMemo(
    () => filterRosterRows(roster, { program: programFilter, yearLevel: yearLevelFilter }),
    [roster, programFilter, yearLevelFilter]
  );
  const legacyRows = useMemo(
    () => filterRosterRows(legacy, { program: programFilter, yearLevel: yearLevelFilter }),
    [legacy, programFilter, yearLevelFilter]
  );
  const academicFiltersActive = programFilter !== "all" || yearLevelFilter !== "all";
  const clearAcademicFilters = () => {
    setProgramFilter("all");
    setYearLevelFilter("all");
    setSelected([]);
    setLegacySelected([]);
  };
  const table = (
    rows: RoomAssignment[],
    sourceCount: number,
    selectable: boolean,
    picked: number[],
    setPicked: (value: number[]) => void
  ) => (
    <div className="overflow-x-auto rounded-xl border border-[#E4E7EE] bg-white w-full min-w-0">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-[#F8FAFC] text-xs uppercase tracking-wide text-[#64748B]"><tr>
          {selectable && <th className="w-10 px-4 py-3"><span className="sr-only">Select</span></th>}
          <th className="px-4 py-3">Student</th><th className="px-4 py-3">Course &amp; Section</th><th className="px-4 py-3">Room / Seat</th><th className="px-4 py-3">Student Account</th><th className="px-4 py-3">Proctor</th>
        </tr></thead>
        <tbody className="divide-y divide-[#E4E7EE]">
          {rows.map(row => <tr key={row.id} className="hover:bg-[#F8FAFC]">
            {selectable && <td className="px-4 py-3"><input aria-label={`Select ${row.student_name}`} type="checkbox" checked={picked.includes(row.id)} onChange={() => toggle(picked, row.id, setPicked)} className="h-4 w-4 accent-[#2A4AA8] focus-visible:ring-2 focus-visible:ring-[#2A4AA8] focus-visible:ring-offset-2" /></td>}
            <td className="px-4 py-3"><div className="font-semibold text-[#1D2433]">{row.student_name}</div><div className="font-mono text-xs text-[#64748B] tabular-nums">{row.student_id}</div></td>
            <td className="px-4 py-3 text-[#475467]"><div className="font-semibold text-[#344054]">{row.program ?? "Unspecified"} · {formatYearLevel(row.year_level)}</div><div className="mt-0.5 text-xs text-[#667085]">{row.section ?? "No section"}</div></td>
            <td className="px-4 py-3 text-[#475467] tabular-nums">{row.room?.name ?? "-"}{row.seat_number ? ` · ${row.seat_number}` : ""}</td>
            <td className="px-4 py-3">
              <label className="sr-only" htmlFor={`account-${row.id}`}>Link student account for {row.student_name}</label>
              <select id={`account-${row.id}`} className="h-10 max-w-[230px] rounded-lg border border-[#E4E7EE] bg-white px-2 text-xs" value={row.student_user_id ?? ""} onChange={event => void linkStudent(row, event.target.value ? Number(event.target.value) : null)}>
                <option value="">No account linked</option>{students.map(user => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}
              </select>
            </td>
            <td className="px-4 py-3 text-[#475467]">{row.proctor?.name ?? "Unassigned"}</td>
          </tr>)}
          {rows.length === 0 && <tr><td colSpan={selectable ? 6 : 5} className="px-5 py-10 text-center text-sm text-[#64748B]">
            <p className="font-semibold text-[#475467]">{sourceCount === 0 ? "No students in this list." : "No students match the selected course and year level."}</p>
            {sourceCount > 0 && academicFiltersActive && <button type="button" onClick={clearAcademicFilters} className="mt-3 min-h-[44px] rounded-lg border border-[#E4E7EE] bg-white px-3 text-xs font-semibold text-[#1E3576] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]">Clear filters</button>}
          </td></tr>}
        </tbody>
      </table>
    </div>
  );

  return <section className="space-y-6" aria-labelledby="proctor-rosters-title">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div><h3 id="proctor-rosters-title" className="text-lg font-bold text-[#1D2433]">Proctor Assignments</h3><p className="mt-1 text-sm text-[#64748B]">Select students and assign a supervising proctor.</p></div>
      <button onClick={() => void loadBase().then(loadRoster)} disabled={loading || rosterLoading} className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#E4E7EE] bg-white px-3.5 text-sm font-semibold text-[#344054] hover:bg-[#F8FAFC] disabled:opacity-60"><RefreshCw size={15} className={loading || rosterLoading ? "animate-spin" : ""}/>Refresh</button>
    </div>
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
    {loading ? <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EE] bg-white p-8 text-sm text-[#64748B]"><Loader2 size={17} className="animate-spin"/>Loading roster setup...</div> : <>
      <div className="grid gap-3 rounded-2xl border border-[#E4E7EE] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-semibold text-[#475467]">Exam<select className={`${selectClass} mt-1`} value={examId} onChange={event => { setExamId(event.target.value); setSelected([]); setLegacySelected([]); }}><option value="">Select exam</option>{exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#475467]">Room<select className={`${selectClass} mt-1`} value={roomId} onChange={event => { setRoomId(event.target.value); setSelected([]); setLegacySelected([]); }}><option value="">Select room</option>{rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#475467]">Proctor<select className={`${selectClass} mt-1`} value={proctorId} onChange={event => setProctorId(event.target.value)}><option value="">Select Proctor</option>{proctors.map(proctor => <option key={proctor.id} value={proctor.id}>{proctor.name} · {proctor.email}</option>)}</select></label>
        <label className="text-xs font-semibold text-[#475467]">Course<select className={`${selectClass} mt-1`} value={programFilter} onChange={event => { setProgramFilter(event.target.value as ProgramFilter); setSelected([]); setLegacySelected([]); }}><option value="all">All courses</option>{ACADEMIC_PROGRAMS.map(program => <option key={program} value={program}>{program}</option>)}<option value="unspecified">Unspecified</option></select></label>
        <label className="text-xs font-semibold text-[#475467]">Year Level<select className={`${selectClass} mt-1`} value={yearLevelFilter} onChange={event => { setYearLevelFilter(event.target.value as YearLevelFilter); setSelected([]); setLegacySelected([]); }}><option value="all">All year levels</option>{YEAR_LEVELS.map(yearLevel => <option key={yearLevel} value={yearLevel}>{formatYearLevel(yearLevel)}</option>)}<option value="unspecified">Unspecified</option></select></label>
      </div>
      {proctors.length === 0 && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">No Proctor accounts are available. Add a user with the Proctor role in User Management, then refresh.</p>}
      {!examId || !roomId ? <div className="rounded-xl border border-dashed border-[#CBD5E1] p-8 text-center text-sm text-[#64748B]">Select an exam and room to view its roster.</div> : <>
        <div className="space-y-3"><div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-3"><div><h4 className="font-bold text-[#1D2433]">{exams.find(exam => String(exam.id) === examId)?.name} · {rooms.find(room => String(room.id) === roomId)?.name}</h4><p className="text-xs text-[#64748B] tabular-nums">Showing {rosterRows.length} of {roster.length} students · {selected.length} selected</p></div><div className="flex flex-col sm:flex-row flex-wrap gap-2 w-full sm:w-auto"><button onClick={() => void assign(selected, setSelected, chosenProctor?.id ?? null)} disabled={!selected.length || !chosenProctor || saving || rosterLoading} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-4 text-sm font-semibold text-white hover:bg-[#1E3576] disabled:opacity-50"><Check size={15}/>{saving ? "Saving..." : "Assign selected"}</button><button onClick={() => void assign(selected, setSelected, null)} disabled={!selected.length || saving || rosterLoading} className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 text-sm font-semibold text-[#344054] disabled:opacity-50">Unassign selected</button></div></div>
          {rosterLoading ? <div className="rounded-xl border border-[#E4E7EE] bg-white p-8 text-center text-sm text-[#64748B]"><Loader2 size={17} className="mx-auto mb-2 animate-spin"/>Loading this roster...</div> : table(rosterRows, roster.length, true, selected, setSelected)}
        </div>
        <div className="space-y-3 border-t border-[#E4E7EE] pt-5"><div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-3"><div><h4 className="font-bold text-[#1D2433]">Unassigned Exam Rows</h4><p className="text-xs text-[#64748B]">Select rows to attach them to the chosen exam and room, then assign a proctor.</p></div><button onClick={() => void assign(legacySelected, setLegacySelected, chosenProctor?.id ?? null)} disabled={!legacySelected.length || !chosenProctor || saving} className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-4 text-sm font-semibold text-white disabled:opacity-50"><Users size={15}/>{saving ? "Saving..." : "Assign and attach selected"}</button></div>
          <p className="text-xs text-[#64748B] tabular-nums">Showing {legacyRows.length} of {legacy.length} students.</p>
          {table(legacyRows, legacy.length, true, legacySelected, setLegacySelected)}
        </div>
      </>}
    </>}
  </section>;
}
