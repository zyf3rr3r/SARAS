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
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

interface StudentInfo {
  student_id: string;
  student_name: string;
  section: string;
  room: string;
  time_slot: string;
  instructor: string;
}

const registrationSteps = ["Find Account", "Verify Details", "Create Account"];

const inputClass =
  "h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-4 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100";

export default function RegisterRedesign() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentId, setStudentId] = useState("");
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!studentId.trim() || loading) return;
    setLoading(true);

    try {
      const { data } = await authApi.lookupStudent(studentId.trim());
      setStudentInfo(data as StudentInfo);
      setStep(2);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ?? "Student ID not found. Please contact your administrator.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await authApi.register({
        name: studentInfo!.student_name,
        email: `${studentInfo!.student_id}@smccnasipit.edu.ph`,
        password,
        password_confirmation: confirm,
      });
      toast.success("Account created! You can now log in.");
      navigate("/");
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Registration failed. Please try again.";
      toast.error(message);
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
      supportingLine="Simple registration. Verified student access."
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
                      "flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-all sm:h-10 sm:w-10 " +
                      (complete || active
                        ? "saras-primary-gradient text-white shadow-[0_7px_16px_rgba(36,72,168,0.22)]"
                        : "bg-[#EDF1F7] text-[#8B97AB]")
                    }
                  >
                    {complete ? <Check aria-hidden="true" size={17} /> : number}
                  </div>
                  <span
                    className={
                      "max-w-[76px] text-[10px] font-semibold leading-tight sm:max-w-none sm:text-xs " +
                      (active
                        ? "text-[var(--saras-primary)]"
                        : complete
                          ? "text-[#44516A]"
                          : "text-[#98A2B3]")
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
                      className={`block h-px w-full ${step > number ? "bg-[var(--saras-primary)]" : "bg-[#DCE3F0]"}`}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="mb-5 h-[3px] w-10 rounded-full bg-[var(--saras-yellow)]" />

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
            Enter your Student ID to look up your room assignment.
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

            <button
              type="submit"
              disabled={loading || !studentId.trim()}
              className="group flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl saras-primary-gradient px-5 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.25)] transition-[transform,filter,box-shadow] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_18px_34px_rgba(36,72,168,0.30)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    size={18}
                    className="animate-spin"
                  />
                  Looking up...
                </>
              ) : (
                <>
                  Look Up Student ID
                  <ArrowRight
                    aria-hidden="true"
                    size={18}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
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
              <p className="text-sm font-bold text-[#16844A]">Account found</p>
              <h2
                id="verify-details-heading"
                className="mt-1 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
              >
                Verify your details
              </h2>
              <p className="mt-2 text-sm text-[var(--saras-muted)]">
                Confirm that the information below belongs to you.
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl border border-blue-100 bg-[#F7F9FD] p-5 text-sm">
            {[
              ["Name", studentInfo.student_name],
              ["Student ID", studentInfo.student_id],
              ["Section", studentInfo.section],
              ["Room", studentInfo.room],
              ["Time Slot", studentInfo.time_slot],
              ["Instructor", studentInfo.instructor],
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
            <div className="col-span-2 min-w-0 border-t border-blue-100 pt-4">
              <dt className="text-xs font-medium text-[var(--saras-muted)]">
                Institutional Email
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
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--saras-input-border)] bg-white px-4 text-sm font-bold text-[#526079] transition-colors hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Not my account
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="group flex min-h-12 flex-[1.35] items-center justify-center gap-2 rounded-xl saras-primary-gradient px-4 text-sm font-bold text-white shadow-[0_12px_24px_rgba(36,72,168,0.22)] transition-transform hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
            >
              Continue
              <ArrowRight
                aria-hidden="true"
                size={17}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          </div>
        </section>
      )}

      {step === 3 && studentInfo && (
        <section aria-labelledby="create-account-heading">
          <p className="text-sm font-bold text-[var(--saras-primary)]">
            Final step
          </p>
          <h2
            id="create-account-heading"
            className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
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
                  placeholder="Minimum 6 characters"
                  className={`${inputClass} pr-12`}
                  required
                  minLength={6}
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
                  minLength={6}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirm}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl saras-primary-gradient px-5 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.25)] transition-[transform,filter,box-shadow] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    size={18}
                    className="animate-spin"
                  />
                  Creating account...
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
