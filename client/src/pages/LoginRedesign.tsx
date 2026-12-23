import AuthLayout from "@/components/auth/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

const inputClass =
  "h-12 w-full rounded-lg border border-[#8A95A6] bg-white px-3.5 text-[15px] text-[#1D2433] outline-none transition-colors placeholder:text-[#667085] focus:border-[#2A4AA8] focus-visible:ring-2 focus-visible:ring-[#2A4AA8]/20";

export default function LoginRedesign() {
  const [, navigate] = useLocation();
  const { login, logout } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const loggedInUser = await login(identifier, password);
      const roleRoutes: Record<string, string> = {
        student: "/student",
        proctor: "/proctor",
        faculty: "/proctor",
        edp: "/admin",
        admin: "/admin",
        dean: "/proctor/analytics",
        program_chair: "/proctor/analytics",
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
      const data = (error as { response?: { data?: { error?: string; message?: string } } })
        ?.response?.data;
      const message =
        data?.error || data?.message || "Invalid credentials. Please try again.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout supportingLine="Faculty review the evidence for each score before releasing Revalida results to students.">
      <header>
        <h2 className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em] text-[#1D2433] sm:text-[2rem]">
          Sign in to SARAS
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#667085]">
          We’re preparing SARAS for institutional use. Sign in with your student ID or institutional email.
        </p>
      </header>

      <form className="mt-8 grid gap-5" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="account-identifier"
            className="mb-2 block text-sm font-semibold text-[#1D2433]"
          >
            Student ID or email
          </label>
          <input
            id="account-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={event => setIdentifier(event.target.value)}
            placeholder="Student ID or institutional email"
            className={inputClass}
            required
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label
              htmlFor="account-password"
              className="text-sm font-semibold text-[#1D2433]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="rounded-sm text-sm font-semibold text-[#2A4AA8] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="account-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              className={`${inputClass} pr-12`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(value => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[#475569] hover:text-[#1D2433] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1E3576] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8] disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden="true" size={17} className="animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <p className="mt-7 text-sm text-[#667085]">
        New student?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#2A4AA8] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]"
        >
          Register your account
        </Link>
      </p>
    </AuthLayout>
  );
}
