import AuthLayout from "@/components/auth/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";
import {
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

const inputClass =
  "saras-auth-input h-[52px] w-full rounded-xl border border-[var(--saras-input-border)] bg-white pl-11 pr-4 text-sm text-[var(--saras-text)] outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-[var(--saras-primary-bright)] focus:ring-4 focus:ring-blue-100";

export default function LoginRedesign() {
  const [, navigate] = useLocation();
  const { login, logout } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const performLogin = async (loginEmail: string, loginPass: string) => {
    if (isSubmitting) return;
    setEmail(loginEmail);
    setPassword(loginPass);
    setIsSubmitting(true);

    try {
      const loggedInUser = await login(loginEmail, loginPass);
      const roleRoutes: Record<string, string> = {
        student: "/student",
        faculty: "/faculty",
        admin: "/admin",
      };
      const destination = roleRoutes[loggedInUser?.role];
      if (!destination) {
        await logout();
        toast.error("Your account does not have an authorized SARAS role.");
        return;
      }
      toast.success(`Welcome to SARAS, ${loggedInUser.name}!`);
      navigate(destination);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "Invalid credentials. Please try again.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await performLogin(email, password);
  };

  return (
    <AuthLayout
      supportingLine="Secure access for every assigned role."
    >
      <header className="saras-signin-header">
        <h2 className="text-2xl font-extrabold tracking-tight text-[#1D2433] sm:text-3xl">
          Sign in to SARAS
        </h2>
        <p className="mt-1.5 text-sm text-[#667085]">
          Enter your institutional credentials to access your assessment dashboard.
        </p>
      </header>

      <form
        className="saras-signin-form mt-6 grid gap-4"
        onSubmit={handleSubmit}
      >
        <div>
          <label
            htmlFor="institutional-email"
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
              id="institutional-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="yourname@smccnasipit.edu.ph"
              className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-10 pr-4 text-sm text-[#1D2433] outline-none transition-all placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="account-password"
              className="block text-xs font-semibold uppercase tracking-wider text-[#475569]"
            >
              Password
            </label>
            <a
              href="/forgot-password"
              onClick={event => {
                event.preventDefault();
                navigate("/forgot-password");
              }}
              className="text-xs font-semibold text-[#2A4AA8] hover:underline"
            >
              Forgot password?
            </a>
          </div>
          <div className="relative">
            <LockKeyhole
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#94A3B8]"
            />
            <input
              id="account-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="h-11 w-full rounded-xl border border-[#E4E7EE] bg-white pl-10 pr-11 text-sm text-[#1D2433] outline-none transition-all placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(value => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#1D2433] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-6 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3576] active:scale-[0.99] disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden="true" size={16} className="animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <LogIn aria-hidden="true" size={16} />
            </>
          )}
        </button>
      </form>

      {/* Institutional Demo Role Presets */}
      <div className="mt-5 rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3">
        <p className="text-xs font-semibold text-[#667085] uppercase tracking-wider text-center mb-2">
          Demo Quick Access
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => performLogin("student@smccnasipit.edu.ph", "student123")}
            className="rounded-lg border border-[#E4E7EE] bg-white px-2 py-1.5 text-center text-xs font-semibold text-[#1D2433] shadow-xs hover:border-[#2A4AA8] hover:text-[#2A4AA8] transition-colors"
          >
            Student
          </button>
          <button
            type="button"
            onClick={() => performLogin("proctor@smccnasipit.edu.ph", "proctor123")}
            className="rounded-lg border border-[#E4E7EE] bg-white px-2 py-1.5 text-center text-xs font-semibold text-[#1D2433] shadow-xs hover:border-[#2A4AA8] hover:text-[#2A4AA8] transition-colors"
          >
            Proctor
          </button>
          <button
            type="button"
            onClick={() => performLogin("admin@smccnasipit.edu.ph", "admin123")}
            className="rounded-lg border border-[#E4E7EE] bg-white px-2 py-1.5 text-center text-xs font-semibold text-[#1D2433] shadow-xs hover:border-[#2A4AA8] hover:text-[#2A4AA8] transition-colors"
          >
            Admin
          </button>
        </div>
      </div>

      <p className="mt-5 border-t border-[#E8EDF5] pt-4 text-center text-xs text-[#667085]">
        Need to register your student account?{" "}
        <a
          href="/register"
          onClick={event => {
            event.preventDefault();
            navigate("/register");
          }}
          className="font-bold text-[#2A4AA8] hover:underline"
        >
          Register here
        </a>
      </p>
    </AuthLayout>
  );
}
