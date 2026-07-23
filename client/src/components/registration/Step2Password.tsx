/** Registration Step 2 — shows the found exam assignment (read-only card)
 * and collects password + confirm password + terms agreement. Includes a
 * live password strength meter (weak/medium/strong). */
import {
  getPasswordStrength,
  isPasswordValid,
  type PasswordStrength,
} from "@/hooks/useRegistration";
import type { RoomAssignment } from "@/lib/mockData";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  User,
} from "lucide-react";
import { useState } from "react";

const strengthMeta: Record<PasswordStrength, { label: string; color: string; width: string }> = {
  weak: { label: "Weak", color: "#D92D20", width: "33%" },
  medium: { label: "Medium", color: "#B45309", width: "66%" },
  strong: { label: "Strong", color: "#0A6B0A", width: "100%" },
};

interface Step2Props {
  assignment: RoomAssignment;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;
  onChangePassword: (v: string) => void;
  onChangeConfirmPassword: (v: string) => void;
  onChangeAgreeTerms: (v: boolean) => void;
  onCreateAccount: () => void;
  onBack: () => void;
}

export default function Step2Password({
  assignment,
  password,
  confirmPassword,
  agreeTerms,
  onChangePassword,
  onChangeConfirmPassword,
  onChangeAgreeTerms,
  onCreateAccount,
  onBack,
}: Step2Props) {
  const [submitted, setSubmitted] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const pwValid = isPasswordValid(password);
  const confirmValid = confirmPassword.length > 0 && confirmPassword === password;
  const strength = password ? getPasswordStrength(password) : null;

  const pwError = submitted && !pwValid ? "Password doesn't meet requirements" : null;
  const confirmError =
    (submitted || confirmPassword.length > 0) && confirmPassword !== password ? "Passwords don't match" : null;
  const termsError = submitted && !agreeTerms ? "You must agree to the terms" : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!pwValid || !confirmValid || !agreeTerms) return;
    onCreateAccount();
  };

  const detailRows = [
    { icon: Building2, label: "Room", value: assignment.room },
    { icon: Clock, label: "Time", value: assignment.timeSlot },
    { icon: CalendarDays, label: "Date", value: assignment.date },
    { icon: User, label: "Assigned Instructor", value: assignment.instructorName },
    {
      icon: GraduationCap,
      label: "Program · Year",
      value: `${assignment.program} · ${ordinal(assignment.yearLevel)} Year`,
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Assignment details card (read-only) */}
      <div className="rounded-lg border border-[#0A6B0A]/25 bg-[#0A6B0A]/5 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-[#0A6B0A]">
          <CheckCircle2 className="h-4.5 w-4.5" size={18} /> Student ID Found! Your Exam Assignment:
        </p>
        <div className="mt-3 space-y-2.5">
          {detailRows.map(row => (
            <div key={row.label} className="flex items-center gap-3 text-sm">
              <row.icon className="h-4 w-4 shrink-0 text-[#2A4AA8]" />
              <span className="w-40 shrink-0 text-[#667085]">{row.label}</span>
              <span className="font-semibold text-[#1D2433]">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-[#1D2433]">
          Password
        </label>
        <div className="relative">
          <input
            id="reg-password"
            type={showPw ? "text" : "password"}
            value={password}
            onChange={e => onChangePassword(e.target.value)}
            placeholder="••••••••"
            className={
              "h-11 w-full rounded-lg border px-3 pr-11 text-sm outline-none transition-colors focus:ring-2 " +
              (pwError
                ? "border-[#D92D20] focus:border-[#D92D20] focus:ring-[#D92D20]/20"
                : "border-[#E4E7EE] focus:border-[#2A4AA8] focus:ring-[#2A4AA8]/20")
            }
          />
          <button
            type="button"
            onClick={() => setShowPw(s => !s)}
            aria-label={showPw ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#667085] hover:bg-[#F6F7FB]">
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {/* Strength meter */}
        {strength && (
          <div className="mt-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4E7EE]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: strengthMeta[strength].width, backgroundColor: strengthMeta[strength].color }}
              />
            </div>
            <p className="mt-1 text-xs font-medium" style={{ color: strengthMeta[strength].color }}>
              Password strength: {strengthMeta[strength].label}
            </p>
          </div>
        )}
        {pwError ? (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {pwError}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-[#667085]">
            At least 8 characters with uppercase, lowercase, and number
          </p>
        )}
      </div>

      <div>
        <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-medium text-[#1D2433]">
          Confirm Password
        </label>
        <div className="relative">
          <input
            id="reg-confirm"
            type={showConfirm ? "text" : "password"}
            value={confirmPassword}
            onChange={e => onChangeConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className={
              "h-11 w-full rounded-lg border px-3 pr-11 text-sm outline-none transition-colors focus:ring-2 " +
              (confirmError
                ? "border-[#D92D20] focus:border-[#D92D20] focus:ring-[#D92D20]/20"
                : "border-[#E4E7EE] focus:border-[#2A4AA8] focus:ring-[#2A4AA8]/20")
            }
          />
          <button
            type="button"
            onClick={() => setShowConfirm(s => !s)}
            aria-label={showConfirm ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#667085] hover:bg-[#F6F7FB]">
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {confirmError && (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {confirmError}
          </p>
        )}
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#1D2433]">
          <input
            type="checkbox"
            checked={agreeTerms}
            onChange={e => onChangeAgreeTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E4E7EE] accent-[#2A4AA8]"
          />
          <span>
            I agree to the{" "}
            <a
              href="#"
              onClick={e => e.preventDefault()}
              className="font-medium text-[#2A4AA8] hover:underline">
              SMCC Academic Integrity Policy
            </a>
          </span>
        </label>
        {termsError && (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {termsError}
          </p>
        )}
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="h-11 flex-1 rounded-lg border border-[#E4E7EE] bg-white text-sm font-semibold text-[#667085] transition-colors hover:bg-[#F6F7FB] hover:text-[#1D2433]">
          Back
        </button>
        <button
          type="submit"
          className="h-11 flex-1 rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
          Create Account
        </button>
      </div>
    </form>
  );
}

function ordinal(n: number): string {
  const map: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };
  return map[n] ?? `${n}th`;
}
