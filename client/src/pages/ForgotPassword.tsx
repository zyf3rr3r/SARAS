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
      backgroundImage="/images/smcc-signin-campus.jpg"
      backgroundPosition="center center"
      supportingLine="Unified. Transparent. AI-assisted."
      formPanelClassName="bg-[linear-gradient(135deg,#f8faff_0%,#eef3ff_100%)]"
      cardClassName="saras-forgot-card"
    >
      <div className="saras-forgot-content text-center">
        {!sent ? (
          <>
            <div className="saras-forgot-icon relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#EDF3FF] text-[var(--saras-primary-bright)] shadow-[0_9px_24px_rgba(35,79,213,0.12)]">
              <Mail aria-hidden="true" size={34} strokeWidth={2} />
              <span className="absolute bottom-[21px] right-[19px] flex h-5 w-5 items-center justify-center rounded-md bg-[#EDF3FF]">
                <LockKeyhole aria-hidden="true" size={15} strokeWidth={2.5} />
              </span>
            </div>

            <p className="mt-5 text-sm font-bold text-[var(--saras-primary-bright)] sm:text-base">
              Account recovery
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)] sm:text-4xl">
              Forgot your password?
            </h2>
            <div className="mx-auto mt-5 h-1 w-10 rounded-full bg-[var(--saras-yellow)]" />
            <p className="saras-forgot-description mx-auto mt-5 max-w-md text-sm leading-relaxed text-[var(--saras-muted)] sm:text-base">
              Enter your institutional email and we&apos;ll send you a reset
              link.
            </p>

            <form
              onSubmit={handleSubmit}
              className="saras-forgot-form mt-8 grid gap-5 text-left"
            >
              <div>
                <label
                  htmlFor="recovery-email"
                  className="mb-2 block text-sm font-semibold text-[var(--saras-text)]"
                >
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7C8AA5]"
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
                    className="saras-auth-input h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-4 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="saras-primary-gradient group relative flex min-h-[54px] w-full items-center justify-center rounded-xl px-12 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.25)] transition-[transform,filter,box-shadow] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_18px_34px_rgba(36,72,168,0.30)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <Loader2
                      aria-hidden="true"
                      size={18}
                      className="animate-spin"
                    />
                    <span className="ml-2">Sending...</span>
                  </>
                ) : (
                  <>
                    Send Reset Link
                    <Send
                      aria-hidden="true"
                      size={18}
                      className="absolute right-5 transition-transform group-hover:translate-x-0.5"
                    />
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
