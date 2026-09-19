import { authApi } from "@/api/services";
import AuthLayout from "@/components/auth/AuthLayout";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  Mail,
  Send,
} from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);

    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch {
      // Keep the response identical for registered and unregistered addresses.
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      supportingLine="Secure account recovery for institutional users."
      cardClassName="saras-forgot-card"
    >
      <div className="saras-forgot-content text-center">
        {!sent ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#2A4AA8] shadow-sm">
              <Mail aria-hidden="true" size={26} />
            </div>

            <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-[#1D2433] sm:text-3xl">
              Forgot your password?
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[#667085]">
              Enter your institutional email and we will send you a password reset link.
            </p>

            <form
              onSubmit={handleSubmit}
              className="saras-forgot-form mt-6 grid gap-4 text-left"
            >
              <div>
                <label
                  htmlFor="recovery-email"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#475569]"
                >
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    id="recovery-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    required
                    placeholder="yourname@smccnasipit.edu.ph"
                    className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-10 pr-4 text-sm text-[#1D2433] outline-none transition-all placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-6 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2
                      aria-hidden="true"
                      size={16}
                      className="animate-spin"
                    />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <Send aria-hidden="true" size={16} />
                  </>
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="saras-forgot-success py-4">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-[#0A6B0A] shadow-[0_9px_24px_rgba(10,107,10,0.12)]">
              <CheckCircle2 aria-hidden="true" size={42} />
            </div>
            <p className="mt-5 text-sm font-bold text-[#0A6B0A] sm:text-base">
              Reset link requested
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)]">
              Check your email
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--saras-muted)]">
              If{" "}
              <span className="font-semibold text-[var(--saras-text)]">
                {email}
              </span>{" "}
              is registered in SARAS, you will receive a password reset link
              shortly.
            </p>
          </div>
        )}

        <div className="saras-forgot-footer mt-7 border-t border-[#E8EDF5] pt-6">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold text-[var(--saras-primary-bright)] transition-colors hover:bg-blue-50 hover:text-[var(--saras-dark-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
          >
            <ArrowLeft aria-hidden="true" size={17} />
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
