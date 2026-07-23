/** Registration Step 1 — Student ID lookup + institutional email.
 * Validates format, looks up the pre-made assignment list, shows helpful
 * errors, and preserves the email input on retry. */
import { isValidSmccEmail, isValidStudentIdFormat } from "@/hooks/useRegistration";
import { AlertCircle, IdCard, Mail } from "lucide-react";
import { useState } from "react";

interface Step1Props {
  studentId: string;
  email: string;
  lookupError: string | null;
  onChangeStudentId: (v: string) => void;
  onChangeEmail: (v: string) => void;
  onNext: () => void;
  onCancel: () => void;
}

export default function Step1Lookup({
  studentId,
  email,
  lookupError,
  onChangeStudentId,
  onChangeEmail,
  onNext,
  onCancel,
}: Step1Props) {
  const [touched, setTouched] = useState<{ studentId?: boolean; email?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);

  const idFormatValid = isValidStudentIdFormat(studentId);
  const emailValid = isValidSmccEmail(email);

  const idError =
    (touched.studentId || submitted) && studentId.trim() === ""
      ? "Student ID is required"
      : (touched.studentId || submitted) && !idFormatValid
        ? "Invalid student ID format"
        : null;
  const emailError =
    (touched.email || submitted) && email.trim() === ""
      ? "Institutional email is required"
      : (touched.email || submitted) && !emailValid
        ? "Please use your SMCC institutional email"
        : null;

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!idFormatValid || !emailValid) return;
    onNext();
  };

  return (
    <form onSubmit={handleNext} className="space-y-4" noValidate>
      <div>
        <label htmlFor="reg-student-id" className="mb-1.5 block text-sm font-medium text-[#1D2433]">
          Student ID
        </label>
        <div className="relative">
          <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            id="reg-student-id"
            value={studentId}
            onChange={e => onChangeStudentId(e.target.value)}
            onBlur={() => setTouched(t => ({ ...t, studentId: true }))}
            placeholder="e.g., 2023501438"
            inputMode="numeric"
            className={
              "h-11 w-full rounded-lg border pl-9 pr-3 text-sm outline-none transition-colors focus:ring-2 " +
              (idError || lookupError
                ? "border-[#D92D20] focus:border-[#D92D20] focus:ring-[#D92D20]/20"
                : "border-[#E4E7EE] focus:border-[#2A4AA8] focus:ring-[#2A4AA8]/20")
            }
          />
        </div>
        {idError ? (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {idError}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-[#667085]">Your SMCC student ID number</p>
        )}
      </div>

      <div>
        <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-[#1D2433]">
          Institutional Email
        </label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            id="reg-email"
            type="email"
            value={email}
            onChange={e => onChangeEmail(e.target.value)}
            onBlur={() => setTouched(t => ({ ...t, email: true }))}
            placeholder="e.g., student@smccnasipit.edu.ph"
            className={
              "h-11 w-full rounded-lg border pl-9 pr-3 text-sm outline-none transition-colors focus:ring-2 " +
              (emailError
                ? "border-[#D92D20] focus:border-[#D92D20] focus:ring-[#D92D20]/20"
                : "border-[#E4E7EE] focus:border-[#2A4AA8] focus:ring-[#2A4AA8]/20")
            }
          />
        </div>
        {emailError ? (
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#D92D20]">
            <AlertCircle className="h-3.5 w-3.5" /> {emailError}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-[#667085]">Must end with @smccnasipit.edu.ph</p>
        )}
      </div>

      {lookupError && (
        <div className="rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/5 p-3.5">
          <p className="flex items-start gap-2 text-sm font-medium text-[#D92D20]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {lookupError}
          </p>
          <p className="mt-1 pl-6 text-xs text-[#667085]">
            Contact your department if you believe this is an error, or double-check your student ID and try again.
          </p>
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 flex-1 rounded-lg border border-[#E4E7EE] bg-white text-sm font-semibold text-[#667085] transition-colors hover:bg-[#F6F7FB] hover:text-[#1D2433]">
          Cancel
        </button>
        <button
          type="submit"
          className="h-11 flex-1 rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576]">
          Next
        </button>
      </div>
    </form>
  );
}
