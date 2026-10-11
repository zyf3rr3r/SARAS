/** Registration Step 3 — confirmation page shown after account creation.
 * Displays all exam details and a "Sign In Now" call to action. */
import type { RoomAssignment } from "@/lib/mockData";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  IdCard,
  Mail,
  User,
} from "lucide-react";
import { useLocation } from "wouter";

interface ConfirmationProps {
  studentId: string;
  email: string;
  assignment: RoomAssignment;
}

export default function ConfirmationPage({ studentId, email, assignment }: ConfirmationProps) {
  const [, navigate] = useLocation();

  const rows = [
    { icon: IdCard, label: "Student ID", value: studentId },
    { icon: Mail, label: "Password recovery email", value: email },
    { icon: Building2, label: "Room", value: assignment.room },
    { icon: Clock, label: "Time", value: `${assignment.timeSlot} (${assignment.date})` },
    { icon: User, label: "Assigned Instructor", value: assignment.instructorName },
    {
      icon: GraduationCap,
      label: "Program · Year",
      value: `${assignment.program} · ${ordinal(assignment.yearLevel)} Year`,
    },
  ];

  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#0A6B0A]/10">
        <CheckCircle2 className="h-9 w-9 text-[#0A6B0A]" />
      </div>
      <h2 className="text-2xl font-semibold text-[#1D2433]">Account Created Successfully!</h2>
      <p className="mt-1 text-sm text-[#667085]">Your exam details are confirmed below.</p>

      <div className="mt-6 rounded-lg border border-[#E4E7EE] bg-[#F6F7FB] p-4 text-left">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#667085]">Your Exam Details</p>
        <div className="space-y-2.5">
          {rows.map(row => (
            <div key={row.label} className="flex items-center gap-3 text-sm">
              <row.icon className="h-4 w-4 shrink-0 text-[#2A4AA8]" />
              <span className="w-40 shrink-0 text-[#667085]">{row.label}</span>
              <span className="min-w-0 break-all font-semibold text-[#1D2433]">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-5 text-sm text-[#667085]">You can now sign in with your student number and password.</p>
      <button
        onClick={() => navigate("/")}
        className="mt-4 h-11 w-full rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
        Sign In Now
      </button>
    </div>
  );
}

function ordinal(n: number): string {
  const map: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };
  return map[n] ?? `${n}th`;
}
