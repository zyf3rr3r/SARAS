import AppShell from "@/components/saras/AppShell";
import { proctorApi, resultsApi, type RoomAssignment } from "@/api/services";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  Loader2,
  Monitor,
  RefreshCw,
  Send,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ACADEMIC_PROGRAMS,
  YEAR_LEVELS,
  filterRosterRows,
  formatYearLevel,
  hasActiveRosterFilters,
  type ProgramFilter,
  type YearLevelFilter,
} from "@/lib/rosterFilters";

export default function ProctorRoster() {
  const { user } = useAuth();
  const { selectedCycle } = useSchoolYear();
  const isAdmin = user?.role === "admin";
  const [rows, setRows] = useState<RoomAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingInId, setCheckingInId] = useState<number | null>(null);
  const [releasingId, setReleasingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [examFilter, setExamFilter] = useState("all");
  const [roomFilter, setRoomFilter] = useState("all");
  const [programFilter, setProgramFilter] = useState<ProgramFilter>("all");
  const [yearLevelFilter, setYearLevelFilter] = useState<YearLevelFilter>("all");

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await proctorApi.roster();
      setRows(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setRows([]);
      setError(
        err?.response?.status === 403
          ? "You do not have permission to view this roster. Ask an administrator to assign students to you."
          : "Your roster could not be loaded. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const exams = useMemo(
    () =>
      Array.from(
        new Map(rows.filter((row) => row.exam).map((row) => [row.exam!.id, row.exam!])).values()
      ),
    [rows]
  );
  const rooms = useMemo(
    () =>
      Array.from(
        new Map(rows.filter((row) => row.room).map((row) => [row.room!.id, row.room!])).values()
      ),
    [rows]
  );
  const rosterFilters = useMemo(
    () => ({
      examId: examFilter,
      roomId: roomFilter,
      program: programFilter,
      yearLevel: yearLevelFilter,
    }),
    [examFilter, roomFilter, programFilter, yearLevelFilter]
  );
  const filtered = useMemo(() => filterRosterRows(rows, rosterFilters), [rows, rosterFilters]);
  const filtersActive = hasActiveRosterFilters(rosterFilters);
  const clearFilters = () => {
    setExamFilter("all");
    setRoomFilter("all");
    setProgramFilter("all");
    setYearLevelFilter("all");
  };

  const handleCheckIn = async (
    row: RoomAssignment,
    status: "present" | "absent" | "pending"
  ) => {
    setCheckingInId(row.id);
    try {
      const { data } = await proctorApi.checkIn(row.id, {
        attendance_status: status,
        seat_number: row.seat_number ?? null,
      });
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, attendance_status: data?.attendance_status ?? status }
            : item
        )
      );
      toast.success(
        `Attendance for ${row.student_name} updated to ${status}.`
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to update attendance status."
      );
    } finally {
      setCheckingInId(null);
    }
  };

  const handleReleaseResults = async (row: RoomAssignment) => {
    const studentUserId = row.student_user_id;
    const cycleId = row.exam?.revalida_cycle_id;
    if (!studentUserId || !row.exam_id || !cycleId) {
      toast.error("This roster entry does not have an unambiguous Revalida cycle and examination scope.");
      return;
    }
    setReleasingId(studentUserId);
    try {
      const res = await resultsApi.releaseResults(studentUserId, cycleId, row.exam_id);
      toast.success(
        res.data?.message || `Assessment results for ${row.student_name} successfully released!`
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to release student results. Please try again."
      );
    } finally {
      setReleasingId(null);
    }
  };

  const handleDownloadPdf = async (row: RoomAssignment) => {
    const studentUserId = row.student_user_id;
    const cycleId = row.exam?.revalida_cycle_id;
    if (!studentUserId || !row.exam_id || !cycleId) {
      toast.error("This roster entry does not have an unambiguous Revalida cycle and examination scope.");
      return;
    }
    setDownloadingId(studentUserId);
    try {
      const res = await resultsApi.downloadIndividualPdf(studentUserId, cycleId, row.exam_id);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `SARAS_Revalida_Result_${row.student_name.replace(/\s+/g, "_")}.pdf`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Individual Revalida Result for ${row.student_name} downloaded successfully.`);
    } catch (err: any) {
      if (err.response?.status === 403) {
        toast.error("This student result has not been released or is not accessible.");
      } else {
        toast.error("Failed to download result PDF.");
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <AppShell title={isAdmin ? "Supervised Roster" : "My Proctor Roster"}>
      <div
        className="mx-auto w-full max-w-6xl space-y-5 px-1 pb-8 min-w-0"
        aria-labelledby="roster-heading"
      >
        <header className="rounded-2xl border border-[#2A4AA8]/40 bg-gradient-to-br from-[#1E3576] via-[#1B3270] to-[#2A4AA8] p-5 sm:p-6 shadow-sm text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1
                id="roster-heading"
                className="text-xl sm:text-2xl font-black text-white tracking-tight"
              >
                {isAdmin ? "Supervised Exam Roster" : "My Assigned Students"}
              </h1>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-white border border-white/20 tabular-nums">
                {selectedCycle?.school_year_label ?? "SY 2026-2027"}
              </span>
            </div>
            <p className="mt-1 text-xs text-white/75">
              Manage attendance, seat assignments, result release, and PDF reports.
            </p>
          </div>
          <button
            onClick={() => void loadRoster()}
            disabled={loading}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs sm:text-sm font-bold text-[#1E3576] shadow-xs hover:bg-white/90 disabled:opacity-60 cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D000]"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin text-[#1E3576]" : "text-[#1E3576]"}
            />
            <span>Refresh</span>
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 shrink-0" size={17} />
            {error}
          </div>
        )}

        {!error && (
          <>
            <section
              className="grid gap-3 grid-cols-1 sm:grid-cols-3"
              aria-label="Roster summary"
            >
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Users size={15} />
                  Assigned Students
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#1D2433] tabular-nums">{rows.length}</p>
              </div>
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Building2 size={15} />
                  Rooms
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#2A4AA8] tabular-nums">
                  {rooms.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E4E7EE] bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <Monitor size={15} />
                  Assigned Seats
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {rows.filter((row) => row.seat_number).length}
                </p>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-[#E4E7EE] bg-white p-4 sm:p-5 min-w-0 w-full max-w-full">
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-semibold text-[#475467]">
                  Exam
                  <select
                    className="mt-1 h-11 w-full min-w-0 max-w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs sm:text-sm truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]/40"
                    value={examFilter}
                    onChange={(event) => setExamFilter(event.target.value)}
                  >
                    <option value="all">All assigned exams</option>
                    {exams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#475467]">
                  Room
                  <select
                    className="mt-1 h-11 w-full min-w-0 max-w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs sm:text-sm truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]/40"
                    value={roomFilter}
                    onChange={(event) => setRoomFilter(event.target.value)}
                  >
                    <option value="all">All assigned rooms</option>
                    {rooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#475467]">
                  Course
                  <select
                    className="mt-1 h-11 w-full min-w-0 max-w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs sm:text-sm truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]/40"
                    value={programFilter}
                    onChange={(event) => setProgramFilter(event.target.value as ProgramFilter)}
                  >
                    <option value="all">All courses</option>
                    {ACADEMIC_PROGRAMS.map((program) => (
                      <option key={program} value={program}>{program}</option>
                    ))}
                    <option value="unspecified">Unspecified</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#475467]">
                  Year Level
                  <select
                    className="mt-1 h-11 w-full min-w-0 max-w-full rounded-xl border border-[#E4E7EE] bg-white px-3 text-xs sm:text-sm truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]/40"
                    value={yearLevelFilter}
                    onChange={(event) => setYearLevelFilter(event.target.value as YearLevelFilter)}
                  >
                    <option value="all">All year levels</option>
                    {YEAR_LEVELS.map((yearLevel) => (
                      <option key={yearLevel} value={yearLevel}>{formatYearLevel(yearLevel)}</option>
                    ))}
                    <option value="unspecified">Unspecified</option>
                  </select>
                </label>
              </div>

              <p className="text-xs text-[#667085] tabular-nums" aria-live="polite">
                Showing {filtered.length} of {rows.length} assigned students.
              </p>

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]">
                  <Loader2 size={18} className="animate-spin" />
                  Loading supervised roster...
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 py-12 text-center">
                  <Users className="mx-auto text-[#94A3B8]" size={24} />
                  <p className="mt-3 font-semibold text-[#344054]">
                    {rows.length === 0 ? "No students in this roster yet" : "No students match these filters"}
                  </p>
                  <p className="mt-1 text-sm text-[#64748B]">
                    {rows.length === 0
                      ? isAdmin
                        ? "Assign students to rooms and examinations in Room Assignments to populate the roster."
                        : "When an administrator assigns students to you, they will appear here."
                      : "Adjust the exam, room, course, or year level to see more students."}
                  </p>
                  {rows.length > 0 && filtersActive && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-4 min-h-[44px] rounded-lg border border-[#E4E7EE] bg-white px-3.5 text-xs font-semibold text-[#1E3576] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E4E7EE] w-full min-w-0">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="bg-[#F8FAFC] text-xs uppercase tracking-wide text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Exam</th>
                        <th className="px-4 py-3">Room / Seat</th>
                        <th className="px-4 py-3">Attendance</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7EE]">
                      {filtered.map((row) => {
                        const targetStudentUserId = row.student_user_id;
                        const attendance = row.attendance_status ?? "pending";

                        return (
                          <tr key={row.id}>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#1D2433]">
                                {row.student_name}
                              </div>
                              <div className="font-mono text-xs text-[#64748B]">
                                {row.student_id}
                              </div>
                              <div className="mt-0.5 text-xs text-[#667085]">
                                {row.program ?? "Unspecified course"} · {formatYearLevel(row.year_level)}
                                {row.section ? ` · ${row.section}` : ""}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#475467]">
                              <div>{row.exam?.name ?? "Exam details unavailable"}</div>
                              {row.proctor?.name && (
                                <div className="mt-0.5 text-xs text-[#667085]">
                                  Proctor: <span className="font-semibold text-[#1D2433]">{row.proctor.name}</span>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[#475467]">
                              {row.room?.name ?? "-"}
                              {row.seat_number ? ` · ${row.seat_number}` : ""}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <select
                                  aria-label={`Attendance status for ${row.student_name}`}
                                  disabled={checkingInId === row.id}
                                  value={attendance}
                                  onChange={(e) =>
                                    void handleCheckIn(
                                      row,
                                      e.target.value as "present" | "absent" | "pending"
                                    )
                                  }
                                  className={`h-11 rounded-lg border px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] cursor-pointer ${
                                    attendance === "present"
                                      ? "border-[#0A6B0A]/30 bg-[#0A6B0A]/10 text-[#0A6B0A]"
                                      : attendance === "absent"
                                      ? "border-[#D92D20]/30 bg-[#FEE2E2]/60 text-[#D92D20]"
                                      : "border-[#E4E7EE] bg-white text-[#475467]"
                                  }`}
                                >
                                  <option value="pending">Pending</option>
                                  <option value="present">Present</option>
                                  <option value="absent">Absent</option>
                                </select>
                                {checkingInId === row.id && (
                                  <Loader2 size={14} className="animate-spin text-[#2A4AA8]" />
                                )}
                                {checkingInId !== row.id && attendance === "present" && (
                                  <CheckCircle2 size={14} className="text-[#0A6B0A] shrink-0" />
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {targetStudentUserId && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={releasingId === targetStudentUserId}
                                      onClick={() =>
                                        handleReleaseResults(row)
                                      }
                                      title="Release validated evaluation results to this student"
                                      className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 px-3 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A]/20 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B0A]"
                                    >
                                      {releasingId === targetStudentUserId ? (
                                        <Loader2 size={13} className="animate-spin" />
                                      ) : (
                                        <Send size={13} />
                                      )}
                                      <span className="hidden sm:inline">Release</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={downloadingId === targetStudentUserId}
                                      onClick={() =>
                                        handleDownloadPdf(row)
                                      }
                                      title="Download Individual Revalida Result PDF"
                                      className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-3 text-xs font-bold text-[#1D2433] hover:bg-[#F6F7FB] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                                    >
                                      {downloadingId === targetStudentUserId ? (
                                        <Loader2 size={13} className="animate-spin" />
                                      ) : (
                                        <Download size={13} className="text-[#2A4AA8]" />
                                      )}
                                      <span className="hidden sm:inline">PDF</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
