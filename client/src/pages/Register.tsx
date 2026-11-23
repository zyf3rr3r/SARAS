/** 2-step student registration: Step 1 = Student ID lookup, Step 2 = set password */
import { SARAS_MARK } from "@/lib/constants";
import { authApi } from "@/api/services";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2, CheckCircle2, ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

interface StudentInfo {
  student_id: string;
  student_name: string;
  section: string;
  room: string;
  time_slot: string;
  instructor: string;
}

export default function Register() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<1 | 2>(1);
  const [studentId, setStudentId] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId.trim() || !fullName.trim()) return;
    setLoading(true);
    try {
      const { data } = await authApi.lookupStudent(studentId.trim(), fullName.trim());
      setStudentInfo(data as StudentInfo);
      setStep(2);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? "Student ID or Full Name did not match our roster. Please contact your administrator.";
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { toast.error("Passwords do not match."); return; }
    if (password.length < 8) { toast.error("Password must be at least 8 characters."); return; }
    setLoading(true);
    try {
      await authApi.register({
        student_id: studentInfo!.student_id,
        name: studentInfo!.student_name,
        email: `${studentInfo!.student_id}@smccnasipit.edu.ph`,
        password,
        password_confirmation: confirm,
      });
      toast.success("Account created successfully! Please sign in.");
      navigate("/");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? "Registration failed. Please try again.";
      toast.error(msg);
    } finally { setLoading(false); }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F7FB]">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-[#1E3576] p-12 text-white">
        <div className="flex items-center gap-3">
          <img src={SARAS_MARK} alt="SARAS" className="h-12 w-12 object-contain" />
          <div>
            <div className="text-sm font-semibold">SARAS Assessment Portal</div>
            <div className="text-xs text-white/60">Skill-Based Automated Revalida System</div>
          </div>
        </div>
        <div>
          <h1 className="text-5xl font-black tracking-tight">SARAS<span className="text-[#F5D000]">.</span></h1>
          <p className="mt-2 text-lg font-medium text-white/80">Skill-Based Automated Revalida Assessment System for Practical IT Competency Evaluation</p>
          <p className="mt-4 text-sm leading-relaxed text-white/60">Create your account using your official Student ID. Your room assignment and schedule will be pre-filled automatically.</p>
        </div>
        <div className="text-xs text-white/40">Lux Mundi · Sal Terrae · For GOD, For MAN & COUNTRY · Est. 1948</div>
      </div>

      {/* Right panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Step indicator */}
          <div className="mb-8 flex items-center gap-3">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${step >= 1 ? "bg-[#2A4AA8] text-white" : "bg-[#E4E7EE] text-[#667085]"}`}>
              {step > 1 ? <CheckCircle2 size={16} /> : "1"}
            </div>
            <div className={`h-0.5 flex-1 ${step >= 2 ? "bg-[#2A4AA8]" : "bg-[#E4E7EE]"}`} />
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${step >= 2 ? "bg-[#2A4AA8] text-white" : "bg-[#E4E7EE] text-[#667085]"}`}>2</div>
          </div>

          {step === 1 ? (
            <>
              <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
              <h2 className="text-2xl font-bold text-[#1D2433]">Verify your roster record</h2>
              <p className="mt-1 text-sm text-[#667085]">Enter your Student ID and official full name to verify your room assignment.</p>
              <form onSubmit={handleLookup} className="mt-8 space-y-4">
                <div>
                  <label className="text-sm font-medium text-[#1D2433]" htmlFor="register-student-id">Student ID</label>
                  <input
                    id="register-student-id"
                    value={studentId}
                    onChange={e => setStudentId(e.target.value)}
                    placeholder="e.g. 2022-01438"
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-4 py-3 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-[#1D2433]" htmlFor="register-full-name">Official Full Name</label>
                  <input
                    id="register-full-name"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="First and Last Name on SMCC Roster"
                    className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-4 py-3 text-sm focus:border-[#2A4AA8] focus:outline-none"
                    required
                  />
                </div>
                <button type="submit" disabled={loading || !studentId.trim() || !fullName.trim()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1E3576] transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : <><span>Verify Student Identity</span><ArrowRight size={16} /></>}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-1 h-1 w-10 rounded-full bg-[#F5D000]" />
              <h2 className="text-2xl font-bold text-[#1D2433]">Set your password</h2>
              <p className="mt-1 text-sm text-[#667085]">Your details were found. Create a password to complete registration.</p>

              {/* Student info card */}
              <div className="mt-6 rounded-lg border border-[#2A4AA8]/20 bg-[#2A4AA8]/5 p-4">
                <div className="flex items-center gap-2 mb-3"><CheckCircle2 size={16} className="text-[#0A6B0A]" /><span className="text-sm font-semibold text-[#1D2433]">Student Found</span></div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-[#667085]">Name</span><div className="font-semibold text-[#1D2433]">{studentInfo?.student_name}</div></div>
                  <div><span className="text-[#667085]">Student ID</span><div className="font-mono font-semibold text-[#1D2433]">{studentInfo?.student_id}</div></div>
                  <div><span className="text-[#667085]">Section</span><div className="font-semibold text-[#1D2433]">{studentInfo?.section}</div></div>
                  <div><span className="text-[#667085]">Room</span><div className="font-semibold text-[#1D2433]">{studentInfo?.room}</div></div>
                  <div><span className="text-[#667085]">Time Slot</span><div className="font-semibold text-[#1D2433]">{studentInfo?.time_slot}</div></div>
                  <div><span className="text-[#667085]">Instructor</span><div className="font-semibold text-[#1D2433]">{studentInfo?.instructor}</div></div>
                </div>
                <div className="mt-2 text-xs text-[#667085]">Email: <span className="font-mono">{studentInfo?.student_id}@smccnasipit.edu.ph</span></div>
              </div>

              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-[#1D2433]">Password</label>
                  <div className="relative mt-1">
                    <input type={showPwd ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters" className="w-full rounded-lg border border-[#E4E7EE] px-4 py-3 pr-10 text-sm focus:border-[#2A4AA8] focus:outline-none" required minLength={6} />
                    <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]">
                      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-[#1D2433]">Confirm Password</label>
                  <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                    placeholder="Re-enter your password" className="mt-1 w-full rounded-lg border border-[#E4E7EE] px-4 py-3 text-sm focus:border-[#2A4AA8] focus:outline-none" required />
                </div>
                <button type="submit" disabled={loading || !password || !confirm}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1E3576] transition-colors disabled:opacity-50">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : "Create Account"}
                </button>
                <button type="button" onClick={() => { setStep(1); setStudentInfo(null); }} className="w-full text-center text-xs text-[#667085] hover:text-[#2A4AA8]">← Back to Student ID lookup</button>
              </form>
            </>
          )}

          <p className="mt-6 text-center text-sm text-[#667085]">
            Already have an account? <Link href="/" className="font-medium text-[#2A4AA8] hover:underline">Sign in</Link>
          </p>
          <footer className="mt-8 pt-4 border-t border-[#E4E7EE] text-center text-[11px] text-[#667085]">
            SARAS · Developed by Group 8 · College of Computing and Information Sciences
          </footer>
        </div>
      </div>
    </div>
  );
}
