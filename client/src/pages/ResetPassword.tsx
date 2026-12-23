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
import { Link, useSearch } from "wouter";

const inputClass =
  "h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-12 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100";

export function parseResetTokenFromSearch(search: string): string {
  const normalized = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(normalized).get("token")?.trim() ?? "";
}

export default function ResetPassword() {
  const search = useSearch();
  const rawSearch = search || (typeof window !== "undefined" ? window.location.search : "");
  const token = parseResetTokenFromSearch(rawSearch);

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
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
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
      const data = (error as { response?: { data?: { error?: string; message?: string } } })
        ?.response?.data;
      const message =
        data?.error ?? data?.message ?? "Reset failed. The link may have expired.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      brandTitle="Restore your account access"
      supportingLine="After you reset your password, use it to sign in to SARAS with your student ID or institutional email."
    >
      {!token && (
        <section className="text-center" aria-labelledby="invalid-link-heading">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 shadow-sm">
            <AlertCircle aria-hidden="true" size={28} />
          </div>
          <h2
            id="invalid-link-heading"
            className="mt-4 text-2xl font-extrabold tracking-tight text-[#1D2433]"
          >
            Invalid reset link
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[#667085]">
            This reset link is invalid or has expired. Request a new link to continue.
          </p>
          <div className="mt-6 grid gap-2.5">
            <Link
              href="/forgot-password"
              className="flex h-11 items-center justify-center rounded-xl bg-[#2A4AA8] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576]"
            >
              Request a New Link
            </Link>
            <Link
              href="/"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#2A4AA8] hover:underline"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Back to Sign In
            </Link>
          </div>
        </section>
      )}

      {token && !done && (
        <section aria-labelledby="new-password-heading">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#2A4AA8] shadow-sm">
            <LockKeyhole aria-hidden="true" size={26} />
          </div>
          <h2
            id="new-password-heading"
            className="mt-4 text-2xl font-extrabold tracking-tight text-[#1D2433]"
          >
            Set a new password
          </h2>
          <p className="mt-1.5 text-sm text-[#667085]">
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
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#71809B] transition-colors hover:bg-blue-50 hover:text-[var(--saras-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)]"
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
                  minLength={8}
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
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 aria-hidden="true" size={16} className="animate-spin" />
                  <span>Resetting password...</span>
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
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-[#0A6B0A]">
            <CheckCircle2 aria-hidden="true" size={36} />
          </div>
          <h2
            id="reset-success-heading"
            className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]"
          >
            Password updated
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--saras-muted)]">
            Your password has been changed. Sign in with your new password to continue.
          </p>
          <Link
            href="/"
            className="saras-primary-gradient mt-6 flex min-h-[48px] items-center justify-center rounded-xl px-5 text-sm font-bold text-white shadow-sm transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
          >
            Go to Sign In
          </Link>
        </section>
      )}
    </AuthLayout>
  );
}
