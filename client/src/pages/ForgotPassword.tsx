/** Forgot Password page — enter institutional email to receive reset link */
import { SMCC_LOGO } from "@/lib/constants";
import { authApi } from "@/api/services";
import { useState } from "react";
import { Link } from "wouter";
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch {
      // Always show success to prevent email enumeration (backend does the same)
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left brand panel */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-[#1E3576] p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#2A4AA8]/40" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-[#F5D000]/10" />
        <div className="relative flex items-center gap-4">
          <img src={SMCC_LOGO} alt="SMCC Seal" className="h-16 w-16 rounded-full bg-white object-contain p-1" />
          <div>
            <div className="text-sm font-medium text-white/70">Saint Michael College of Caraga · CCIS</div>
            <div className="text-xs text-white/50">Nasipit, Agusan del Norte</div>
          </div>
        </div>
        <div className="relative">
          <h1 className="text-5xl font-extrabold tracking-tight">
            SARAS<span className="text-[#F5D000]">.</span>
          </h1>
          <p className="mt-3 max-w-md text-lg font-medium text-white/85">
            Skill-Based Automated Revalida Assessment System
          </p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/60">
            Unified, transparent, and AI-assisted evaluation of practical IT competencies.
          </p>
        </div>
        <div className="relative text-xs text-white/30">
          Lux Mundi · Sal Terrae — For GOD, For MAN & COUNTRY · Est. 1948
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />

          {!sent ? (
            <>
              <h2 className="mt-4 text-2xl font-bold text-[#1D2433]">Forgot your password?</h2>
              <p className="mt-2 text-sm text-[#667085]">
                Enter your institutional email address and we'll send you a link to reset your password.
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">Institutional Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      placeholder="yourname@smccnasipit.edu.ph"
                      className="h-11 w-full rounded-lg border border-[#E4E7EE] pl-9 pr-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="h-11 w-full rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576] disabled:opacity-60">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin" /> Sending...
                    </span>
                  ) : "Send Reset Link"}
                </button>
              </form>
            </>
          ) : (
            <div className="mt-4 text-center">
              <div className="flex justify-center mb-4">
                <CheckCircle2 size={48} className="text-[#0A6B0A]" />
              </div>
              <h2 className="text-2xl font-bold text-[#1D2433]">Check your email</h2>
              <p className="mt-3 text-sm text-[#667085]">
                If <span className="font-medium text-[#1D2433]">{email}</span> is registered in SARAS,
                you will receive a password reset link shortly.
              </p>
              <p className="mt-2 text-xs text-[#667085]">
                During development, the reset token is printed in the Laravel server log.
                Check your terminal running <span className="font-mono">php artisan serve</span>.
              </p>
            </div>
          )}

          <div className="mt-8 flex items-center justify-center gap-2 text-sm text-[#667085]">
            <ArrowLeft size={14} />
            <Link href="/" className="font-medium text-[#2A4AA8] hover:underline">Back to Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
