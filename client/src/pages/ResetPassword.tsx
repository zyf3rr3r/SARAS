/** Reset Password page — accepts token from URL query param, sets new password */
import { SMCC_LOGO } from "@/lib/constants";
import { authApi } from "@/api/services";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2, Eye, EyeOff, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export default function ResetPassword() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split("?")[1] ?? "");
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { toast.error("Passwords do not match."); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    if (!token) { toast.error("Invalid or missing reset token."); return; }
    setLoading(true);
    try {
      await authApi.resetPassword(token, password, confirm);
      setDone(true);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? "Reset failed. The link may have expired.";
      toast.error(msg);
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
        </div>
        <div className="relative text-xs text-white/30">
          Lux Mundi · Sal Terrae — For GOD, For MAN & COUNTRY · Est. 1948
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />

          {!token && (
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
              <AlertCircle size={18} className="shrink-0 text-red-500 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-700">Invalid reset link</p>
                <p className="text-xs text-red-600 mt-1">This link is missing a reset token. Please request a new one.</p>
              </div>
            </div>
          )}

          {token && !done && (
            <>
              <h2 className="mt-4 text-2xl font-bold text-[#1D2433]">Set new password</h2>
              <p className="mt-2 text-sm text-[#667085]">
                Choose a strong password for your SARAS account.
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">New Password</label>
                  <div className="relative">
                    <input
                      type={showPwd ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      className="h-11 w-full rounded-lg border border-[#E4E7EE] px-3 pr-10 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                    />
                    <button type="button" onClick={() => setShowPwd(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#1D2433]">
                      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">Confirm Password</label>
                  <input
                    type={showPwd ? "text" : "password"}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    required
                    placeholder="Repeat your password"
                    className="h-11 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
                  />
                  {confirm && password !== confirm && (
                    <p className="mt-1 text-xs text-red-500">Passwords do not match</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || (!!confirm && password !== confirm)}
                  className="h-11 w-full rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576] disabled:opacity-60">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin" /> Resetting...
                    </span>
                  ) : "Reset Password"}
                </button>
              </form>
            </>
          )}

          {done && (
            <div className="mt-4 text-center">
              <div className="flex justify-center mb-4">
                <CheckCircle2 size={48} className="text-[#0A6B0A]" />
              </div>
              <h2 className="text-2xl font-bold text-[#1D2433]">Password reset!</h2>
              <p className="mt-3 text-sm text-[#667085]">
                Your password has been updated successfully. You can now sign in with your new password.
              </p>
              <Link href="/"
                className="mt-6 inline-block w-full rounded-lg bg-[#2A4AA8] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#1E3576]">
                Go to Sign In
              </Link>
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
