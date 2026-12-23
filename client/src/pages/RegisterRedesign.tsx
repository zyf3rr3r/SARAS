import AuthLayout from "@/components/auth/AuthLayout";
import { authApi } from "@/api/services";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  Loader2,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

interface StudentInfo {
  exam_id: number;
  student_id: string;
  student_name: string;
  identity_verified?: boolean;
  section: string | null;
  room: string | null;
  time_slot: string | null;
  instructor: string | null;
}

const registrationSteps = ["Find Account", "Verify Details", "Create Account"];

const inputClass =
  "h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-4 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100";

function extractApiError(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.error === "string" && data.error.trim()) return data.error;
  if (typeof data.message === "string" && data.message.trim()) return data.message;
  const firstList = Object.values(data).find(
    (value) => Array.isArray(value) && value.length > 0 && typeof value[0] === "string"
  ) as string[] | undefined;
  return firstList?.[0] ?? fallback;
}

export default function RegisterRedesign() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentId, setStudentId] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedId = studentId.trim();
    const trimmedName = fullName.trim();
    if (!trimmedId || !trimmedName || loading) return;
    if (trimmedName.includes("*")) {
      toast.error("Enter your full name without asterisks to verify your roster record.");
      return;
    }
    setLoading(true);

    try {
      const { data } = await authApi.lookupStudent(trimmedId, trimmedName);
      const info = data as StudentInfo;
      if (!info.identity_verified || !info.student_name || info.student_name.includes("*")) {
        toast.error("Your identity could not be verified against the official roster.");
        return;
      }
      setStudentInfo(info);
      setStep(2);
    } catch (error: unknown) {
      toast.error(
        extractApiError(
          error,
          "Student ID and full name could not be verified. Contact your administrator."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || !studentInfo) return;
    if (!studentInfo.identity_verified || studentInfo.student_name.includes("*")) {
      toast.error("Please re-verify your student identity before creating an account.");
      setStep(1);
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      await authApi.register({
        name: fullName.trim(),
        email: `${studentInfo.student_id}@smccnasipit.edu.ph`,
        student_id: studentInfo.student_id,
        password,
        password_confirmation: confirm,
      });
      toast.success("Account created. Sign in with your student number.");
      navigate("/");
    } catch (error: unknown) {
      toast.error(
        extractApiError(error, "Registration failed. Please check your details and try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const resetLookup = () => {
    setStep(1);
    setStudentInfo(null);
    setPassword("");
    setConfirm("");
  };

  return (
    <AuthLayout
      supportingLine="Enter your student ID and full name as they appear on the Revalida exam roster."
      brandTitle="Create your SARAS account"
    >
      <nav aria-label="Registration progress" className="mb-7">
        <div className="sm:hidden">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--saras-primary)]">
              Step {step} of {registrationSteps.length}
            </p>
            <p className="text-xs font-semibold text-[var(--saras-text)]">
              {registrationSteps[step - 1]}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2" aria-hidden="true">
            {registrationSteps.map((label, index) => (
              <span
                key={label}
                className={`h-1.5 rounded-full transition-colors ${index < step ? "bg-[var(--saras-primary)]" : "bg-[#DFE6F1]"}`}
              />
            ))}
          </div>
        </div>

        <ol className="hidden items-center sm:flex">
          {registrationSteps.map((label, index) => {
            const number = index + 1;
            const complete = step > number;
            const active = step === number;
            return (
              <li
                key={label}
                className="flex min-w-0 flex-1 items-center last:flex-none"
              >
                <div className="flex min-w-0 shrink-0 items-center gap-2 text-left">
                  <div
                    aria-current={active ? "step" : undefined}
                    className={
                      "flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-all " +
                      (complete || active
                        ? "bg-[#2A4AA8] text-white shadow-sm"
                        : "bg-[#F1F5F9] text-[#64748B]")
                    }
                  >
                    {complete ? <Check aria-hidden="true" size={15} /> : number}
                  </div>
                  <span
                    className={
                      "max-w-[80px] text-xs font-semibold leading-tight sm:max-w-none " +
                      (active
                        ? "text-[#2A4AA8]"
                        : complete
                          ? "text-[#1D2433]"
                          : "text-[#94A3B8]")
                    }
                  >
                    {label}
                  </span>
                </div>
                {index < registrationSteps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="mx-2 min-w-3 flex-1 sm:mx-3"
                  >
                    <span
                      className={`block h-px w-full ${step > number ? "bg-[#2A4AA8]" : "bg-[#E2E8F0]"}`}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <section aria-labelledby="find-account-heading">
          <h2
            id="find-account-heading"
            className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)] sm:text-4xl"
          >
            Find your account
          </h2>
          <p
            id="student-id-help"
            className="mt-2 text-sm leading-relaxed text-[var(--saras-muted)] sm:text-base"
          >
            Enter your Student ID and official full name to verify your room assignment.
          </p>

          <form onSubmit={handleLookup} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="student-id"
                className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
              >
                Student ID
              </label>
              <div className="relative">
                <IdCard
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-[19px] w-[19px] -translate-y-1/2 text-[#7C8AA5]"
                />
                <input
                  id="student-id"
                  name="student_id"
                  value={studentId}
                  onChange={event => setStudentId(event.target.value)}
                  placeholder="e.g. 2023-00123"
                  aria-describedby="student-id-help"
                  className={inputClass}
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="student-full-name"
                className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
              >
                Full Name (as listed on the exam roster)
              </label>
              <div className="relative">
                <UserRound
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-[19px] w-[19px] -translate-y-1/2 text-[#7C8AA5]"
                />
                <input
                  id="student-full-name"
                  name="full_name"
                  autoComplete="name"
                  value={fullName}
                  onChange={event => setFullName(event.target.value)}
                  placeholder="e.g. Juan Dela Cruz"
                  className={inputClass}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !studentId.trim() || !fullName.trim()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    size={16}
                    className="animate-spin"
                  />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Verify Roster Record</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </>
              )}
            </button>
          </form>
        </section>
      )}

      {step === 2 && studentInfo && (
        <section aria-labelledby="verify-details-heading">
          <div className="flex items-start gap-3">
            <CheckCircle2
              aria-hidden="true"
              className="mt-1 h-6 w-6 shrink-0 text-[#16844A]"
            />
            <div>
              <h2
                id="verify-details-heading"
                className="text-2xl sm:text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
              >
                Verify your details
              </h2>
              <p className="mt-1 text-sm text-[var(--saras-muted)]">
                Confirm that the details below match your student record.
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4 rounded-2xl border border-blue-100 bg-[#F7F9FD] p-4 sm:p-5 text-sm">
            {[
              ["Name", studentInfo.student_name],
              ["Student ID", studentInfo.student_id],
              ["Section", studentInfo.section || "Not assigned"],
              ["Room", studentInfo.room || "Not assigned"],
              ["Time Slot", studentInfo.time_slot || "Not scheduled"],
              ["Proctor", studentInfo.instructor || "Assigned on exam day"],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs font-medium text-[var(--saras-muted)]">
                  {label}
                </dt>
                <dd className="mt-1 break-words font-semibold text-[var(--saras-text)]">
                  {value}
                </dd>
              </div>
            ))}
            <div className="sm:col-span-2 min-w-0 border-t border-blue-100 pt-4">
              <dt className="text-xs font-medium text-[var(--saras-muted)]">
                Recovery email
              </dt>
              <dd className="mt-1 break-all font-mono text-xs font-semibold text-[var(--saras-text)]">
                {studentInfo.student_id}@smccnasipit.edu.ph
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={resetLookup}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E4E7EE] bg-white px-4 text-sm font-semibold text-[#667085] transition-colors hover:bg-[#F8FAFC] hover:text-[#1D2433]"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Not my account
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex h-11 flex-[1.35] items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99]"
            >
              <span>Continue</span>
              <ArrowRight aria-hidden="true" size={16} />
            </button>
          </div>
        </section>
      )}

      {step === 3 && studentInfo && (
        <section aria-labelledby="create-account-heading">
          <h2
            id="create-account-heading"
            className="text-2xl font-extrabold tracking-tight text-[#1D2433]"
          >
            Create your account
          </h2>
          <p className="mt-2 text-sm text-[var(--saras-muted)]">
            Set a secure password to complete registration.
          </p>

          <form onSubmit={handleRegister} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="new-password"
                className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
              >
                Password
              </label>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7C8AA5]"
                />
                <input
                  id="new-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder="Minimum 8 characters"
                  className={`${inputClass} pr-12`}
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#71809B] transition-colors hover:bg-blue-50 hover:text-[var(--saras-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
              >
                Confirm Password
              </label>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7C8AA5]"
                />
                <input
                  id="confirm-password"
                  name="password_confirmation"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={event => setConfirm(event.target.value)}
                  placeholder="Re-enter your password"
                  className={inputClass}
                  required
                  minLength={8}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirm}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    size={16}
                    className="animate-spin"
                  />
                  <span>Creating account...</span>
                </>
              ) : (
                "Create Account"
              )}
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-[var(--saras-muted)] hover:text-[var(--saras-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Back to verified details
            </button>
          </form>
        </section>
      )}

      <p className="mt-7 border-t border-[#E8EDF5] pt-6 text-center text-sm text-[var(--saras-muted)]">
        Already have an account?{" "}
        <a
          href="/"
          onClick={event => {
            event.preventDefault();
            navigate("/");
          }}
          className="rounded font-bold text-[var(--saras-primary)] hover:text-[var(--saras-dark-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
        >
          Sign in
        </a>
      </p>
    </AuthLayout>
  );
}
