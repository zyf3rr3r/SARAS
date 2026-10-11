import { SARAS_MARK } from "@/lib/constants";
import SkillIcon from "@/components/saras/SkillIcon";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

const roles = [
  { key: "student", label: "Student", identifier: "2022-01438", to: "/student" },
  { key: "proctor", label: "Proctor", identifier: "proctor@smccnasipit.edu.ph", to: "/proctor" },
  { key: "admin", label: "Admin", identifier: "admin@smccnasipit.edu.ph", to: "/admin" },
];

export default function Login() {
  const [, navigate] = useLocation();
  const { login } = useAuth();
  const [role, setRole] = useState(roles[0]);
  const [identifier, setIdentifier] = useState(roles[0].identifier);
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const skillAreas = [
    { key: "word", label: "Word Processing" },
    { key: "spreadsheet", label: "Spreadsheets" },
    { key: "programming", label: "Programming" },
    { key: "database", label: "Databases" },
  ];

  return (
    <div className="flex min-h-screen">
      {/* Left brand panel */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-[#1E3576] p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#2A4AA8]/40" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-[#F5D000]/10" />
        <div className="relative flex items-center gap-4">
          <img src={SARAS_MARK} alt="SARAS Brand Mark" className="h-14 w-14 object-contain" />
          <div>
            <div className="text-base font-bold text-white tracking-wide">SARAS</div>
            <div className="text-xs text-white/70">Skill-Based Automated Revalida Assessment System</div>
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
            Unified, transparent, and AI-assisted evaluation of practical IT competencies — with every final score
            confirmed by faculty.
          </p>
          <div className="mt-8 grid max-w-md grid-cols-2 gap-3">
            {skillAreas.map(s => (
              <div key={s.label} className="flex items-center gap-3 rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5 backdrop-blur">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white p-1 shrink-0 shadow-xs">
                  <SkillIcon skill={s.key} className="h-6 w-6 object-contain" />
                </div>
                <span className="text-sm font-semibold text-white/90">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-xs text-white/40">
          Lux Mundi · Sal Terrae — For GOD, For MAN &amp; COUNTRY · Est. 1948
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center bg-white px-6">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <img src={SARAS_MARK} alt="SARAS Brand Mark" className="mx-auto h-16 w-16 object-contain" />
          </div>
          <div className="mb-1 h-1 w-12 rounded-full bg-[#F5D000]" />
          <h2 className="text-3xl font-semibold text-[#1E3576]">Sign in to SARAS</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Students use their student number. Proctors and administrators use institutional email.
          </p>

          {/* Role quick-fill */}
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-lg bg-[#F6F7FB] p-1">
            {roles.map(r => (
              <button
                key={r.key}
                type="button"
                onClick={() => { setRole(r); setIdentifier(r.identifier); }}
                className={
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors " +
                  (role.key === r.key ? "bg-[#2A4AA8] text-white shadow-sm" : "text-[#667085] hover:text-[#1D2433]")
                }>
                {r.label}
              </button>
            ))}
          </div>

          <form
            className="mt-6 space-y-4"
            onSubmit={async e => {
              e.preventDefault();
              setIsSubmitting(true);
              try {
                const loggedInUser = await login(identifier, password);
                // Redirect based on the REAL role from the JWT token, not the tab clicked
                const roleRoutes: Record<string, string> = {
                  student: "/student",
                  proctor: "/proctor",
                  admin: "/admin",
                };
                const dest = loggedInUser?.role ? roleRoutes[loggedInUser.role] ?? "/student" : role.to;
                navigate(dest);
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Invalid credentials. Please try again.";
                toast.error(msg);
              } finally {
                setIsSubmitting(false);
              }
            }}>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">Student number or institutional email</label>
              <input
                type="text"
                name="identifier"
                autoComplete="username"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1D2433]">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="h-11 w-full rounded-lg border border-[#E4E7EE] px-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-[#667085]">
                <input type="checkbox" className="h-4 w-4 rounded border-[#E4E7EE] accent-[#2A4AA8]" /> Remember me
              </label>
              <a className="font-medium text-[#2A4AA8] hover:underline cursor-pointer" onClick={() => navigate("/forgot-password")}>
                Forgot password?
              </a>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg bg-[#2A4AA8] text-sm font-semibold text-white transition-colors hover:bg-[#1E3576] disabled:opacity-60">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-[#667085]">
            Don't have an account?{" "}
            <a
              href="/register"
              onClick={e => {
                e.preventDefault();
                navigate("/register");
              }}
              className="font-medium text-[#2A4AA8] hover:underline">
              Register here
            </a>
          </p>
          <p className="mt-4 text-center text-xs text-[#667085]">
            Demo: student123 / faculty123 / admin123
          </p>
        </div>
      </div>
    </div>
  );
}
