import { useAuth } from "@/contexts/AuthContext";
import { SARAS_MARK } from "@/lib/constants";
import { ArrowLeft, Home } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  const { user, isAuthenticated } = useAuth();
  const home = isAuthenticated
    ? ["admin", "edp"].includes(user?.role ?? "")
      ? "/admin"
      : ["proctor", "faculty", "dean", "program_chair"].includes(user?.role ?? "")
        ? "/proctor"
        : "/student"
    : "/";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F6F7FB] px-4 py-10 text-[#1D2433]">
      <div className="w-full max-w-xl rounded-2xl border border-[#E4E7EE] bg-white px-6 py-10 shadow-sm sm:px-10">
        <img src={SARAS_MARK} alt="" className="mb-8 h-12 w-12 object-contain" />
        <p className="font-mono text-sm font-bold text-[#2A4AA8]">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Page not found</h1>
        <p className="mt-4 max-w-prose text-sm leading-6 text-[#475467]">
          This address does not lead to a SARAS page. Check the link, or return to your home page.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={home} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#2A4AA8] px-5 text-sm font-semibold text-white hover:bg-[#1E3576] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3576]">
            <Home size={17} aria-hidden="true" /> {isAuthenticated ? "Go to dashboard" : "Go to sign in"}
          </Link>
          {typeof window !== "undefined" && window.history.length > 1 && (
            <button type="button" onClick={() => window.history.back()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#2A4AA8] px-5 text-sm font-semibold text-[#1E3576] hover:bg-[#F6F7FB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3576]">
              <ArrowLeft size={17} aria-hidden="true" /> Previous page
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
