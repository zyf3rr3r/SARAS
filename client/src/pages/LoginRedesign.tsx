import AuthLayout from "@/components/auth/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";
import {
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  LockKeyhole,
  Mail,
  ShieldCheck,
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const loggedInUser = await login(email, password);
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

  return (
    <AuthLayout
      supportingLine="Secure access for every assigned role."
    >
      <header className="saras-signin-header">
        <p className="text-sm font-bold text-[var(--saras-primary)]">
          Welcome back
        </p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-[var(--saras-text)] sm:text-4xl">
          Sign in to{" "}
          <span className="text-[var(--saras-primary-bright)]">SARAS</span>
        </h2>
        <p className="mt-2 text-sm text-[var(--saras-muted)] sm:text-base">
          Use your institutional account to continue.
        </p>
      </header>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-blue-100 bg-[#F5F8FF] px-4 py-3.5 text-sm text-[#526079]">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--saras-primary)]"
        />
        <p className="leading-relaxed">
          Your dashboard is selected automatically from the role assigned to
          your account.
        </p>
      </div>

      <form
        className="saras-signin-form mt-6 grid gap-5"
        onSubmit={handleSubmit}
      >
        <div>
          <label
            htmlFor="institutional-email"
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
              id="institutional-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="yourname@smccnasipit.edu.ph"
              className={inputClass}
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="account-password"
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
              id="account-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Enter your password"
              className={`${inputClass} pr-12`}
              required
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

        <div className="flex min-h-11 items-center justify-end text-sm">
          <a
            href="/forgot-password"
            onClick={event => {
              event.preventDefault();
              navigate("/forgot-password");
            }}
            className="rounded font-semibold text-[var(--saras-primary)] hover:text-[var(--saras-dark-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
          >
            Forgot password?
          </a>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="group relative flex min-h-[54px] w-full items-center justify-center rounded-xl saras-primary-gradient px-12 text-sm font-bold text-white shadow-[0_14px_28px_rgba(36,72,168,0.25)] transition-[transform,filter,box-shadow] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_18px_34px_rgba(36,72,168,0.30)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none"
        >
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden="true" size={18} className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <LogIn
                aria-hidden="true"
                size={18}
                className="absolute right-5 transition-transform group-hover:translate-x-0.5"
              />
            </>
          )}
        </button>
      </form>

      <p className="saras-signin-footer mt-7 border-t border-[#E8EDF5] pt-6 text-center text-sm text-[var(--saras-muted)]">
        Don&apos;t have an account?{" "}
        <a
          href="/register"
          onClick={event => {
            event.preventDefault();
            navigate("/register");
          }}
          className="rounded font-bold text-[var(--saras-primary)] hover:text-[var(--saras-dark-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--saras-primary-bright)] focus-visible:ring-offset-2"
        >
          Register here
        </a>
      </p>
    </AuthLayout>
  );
}
