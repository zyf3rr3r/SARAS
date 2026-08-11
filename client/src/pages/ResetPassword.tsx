import { authApi } from "@/api/services";
import AuthLayout from "@/components/auth/AuthLayout";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

const inputClass =
  "h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-12 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100";

export default function ResetPassword() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split("?")[1] ?? "");
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (!token) {
      toast.error("Invalid or missing reset token.");
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword(token, password, confirm);
      setDone(true);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ?? "Reset failed. The link may have expired.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      brandTitle="Restore your account access"
      supportingLine="Secure recovery. Clear next steps."
    >
      {!token && (
        <section className="text-center" aria-labelledby="invalid-link-heading">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-600 shadow-[0_9px_24px_rgba(220,38,38,0.10)]">
            <AlertCircle aria-hidden="true" size={38} />
          </div>
          <p className="mt-5 text-sm font-bold text-red-600">Recovery link issue</p>
          <h2
            id="invalid-link-heading"
            className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
          >
            Invalid reset link
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--saras-muted)]">
            This link is missing a reset token or is no longer valid. Request a
            fresh link to continue securely.
          </p>
          <div className="mt-7 grid gap-3">
            <Link
              href="/forgot-password"
              className="saras-primary-gradient flex min-h-[52px] items-center justify-center rounded-xl px-5 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.22)] transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
            >
              Request a New Link
            </Link>
            <Link
              href="/"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold text-[var(--saras-primary)] transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Back to Sign In
            </Link>
          </div>
        </section>
      )}

      {token && !done && (
        <section aria-labelledby="new-password-heading">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF3FF] text-[var(--saras-primary-bright)]">
            <LockKeyhole aria-hidden="true" size={26} />
          </div>
          <p className="mt-5 text-sm font-bold text-[var(--saras-primary)]">
            Account recovery
          </p>
          <h2
            id="new-password-heading"
            className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)] sm:text-4xl"
          >
            Set a new password
          </h2>
          <p className="mt-2 text-sm text-[var(--saras-muted)] sm:text-base">
            Choose a secure password for your SARAS account.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 grid gap-5">
            <div>
              <label
                htmlFor="reset-password"
                className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
              >
                New Password
              </label>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7C8AA5]"
                />
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#71809B] transition-colors hover:bg-blue-50 hover:text-[var(--saras-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-password-confirmation"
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
                  id="reset-password-confirmation"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={event => setConfirm(event.target.value)}
                  required
                  minLength={6}
                  placeholder="Re-enter your password"
                  aria-describedby={
                    confirm && password !== confirm
                      ? "password-mismatch"
                      : undefined
                  }
                  className={inputClass}
                />
              </div>
              {confirm && password !== confirm && (
                <p id="password-mismatch" className="mt-1.5 text-xs font-medium text-red-600">
                  Passwords do not match.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirm || password !== confirm}
              className="saras-primary-gradient flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.25)] transition-[transform,filter,box-shadow] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2 aria-hidden="true" size={18} className="animate-spin" />
                  Resetting password...
                </>
              ) : (
                "Reset Password"
              )}
            </button>
          </form>

          <div className="mt-7 border-t border-[#E8EDF5] pt-6 text-center">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold text-[var(--saras-primary)] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
            >
              <ArrowLeft aria-hidden="true" size={17} />
              Back to Sign In
            </Link>
          </div>
        </section>
      )}

      {done && (
        <section className="py-3 text-center" aria-labelledby="reset-success-heading">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-[#0A6B0A] shadow-[0_9px_24px_rgba(10,107,10,0.12)]">
            <CheckCircle2 aria-hidden="true" size={42} />
          </div>
          <p className="mt-5 text-sm font-bold text-[#0A6B0A]">
            Password updated
          </p>
          <h2
            id="reset-success-heading"
            className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
          >
            You&apos;re all set
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--saras-muted)]">
            Your password has been changed successfully. Sign in with your new
            credentials to continue.
          </p>
          <Link
            href="/"
            className="saras-primary-gradient mt-7 flex min-h-[52px] items-center justify-center rounded-xl px-5 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.22)] transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
          >
            Go to Sign In
          </Link>
        </section>
      )}
    </AuthLayout>
  );
}
