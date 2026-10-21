import { SARAS_LOGO, SARAS_MARK } from "@/lib/constants";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";

interface AuthLayoutProps {
  supportingLine: string;
  children: ReactNode;
  brandTitle?: string;
  brandTitleClassName?: string;
  formPanelClassName?: string;
  cardClassName?: string;
  kicker?: string;
}

const trustPoints = [
  { icon: ShieldCheck, label: "Official Revalida Portal" },
  { icon: Sparkles, label: "Automated & Proctor Grading" },
  { icon: CheckCircle2, label: "Verified Score Records" },
];

export default function AuthLayout({
  supportingLine,
  children,
  brandTitle,
  brandTitleClassName = "",
  formPanelClassName = "",
  cardClassName = "",
}: AuthLayoutProps) {
  const [location] = useLocation();
  const accountLinks = [
    { label: "Sign in", path: "/" },
    { label: "Register", path: "/register" },
    { label: "Forgot password", path: "/forgot-password" },
  ];
  return (
    <div className="saras-auth-page min-h-[100dvh] w-full bg-[#EBF0FA] px-0 py-0 sm:px-4 sm:py-6 lg:px-6 lg:py-8">
      <div className="saras-auth-shell relative mx-auto grid min-h-[100dvh] w-full max-w-[1540px] overflow-hidden bg-white shadow-[0_28px_90px_rgba(7,24,63,0.18)] sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[28px] sm:border sm:border-white/80 lg:grid-cols-[minmax(360px,0.88fr)_minmax(560px,1.12fr)]">
        <section
          aria-label="SARAS institutional access"
          className="saras-auth-brand relative min-h-[200px] overflow-hidden bg-[#102B68] text-white lg:min-h-full"
        >
          <div className="pointer-events-none absolute inset-0 opacity-15 [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:32px_32px]" />

          <div className="saras-auth-brand-content relative flex h-full min-h-[200px] flex-col p-5 sm:p-8 lg:min-h-full lg:p-12 xl:p-14">
            <div className="flex items-center gap-3 sm:gap-4">
              <img
                src={SARAS_MARK}
                alt="SARAS Brand Mark"
                className="h-11 w-11 shrink-0 object-contain sm:h-14 sm:w-14"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold tracking-wide text-white sm:text-sm">
                  SMCC · CCIS
                </p>
                <p className="mt-0.5 text-xs text-white/75">
                  Practical Revalida System
                </p>
              </div>
            </div>

            <div className="mt-auto max-w-xl pt-6 lg:my-auto lg:pt-16">
              <div className="mb-3 hidden h-1 w-10 rounded-full bg-[#F5D000] lg:block" />
              <h1 className="text-4xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl lg:text-6xl">
                SARAS<span className="text-[#F5D000]">.</span>
              </h1>
              <p
                className={`mt-1 max-w-lg text-sm font-medium leading-snug sm:text-base lg:mt-3 lg:text-lg text-white/90 ${brandTitleClassName}`}
              >
                {brandTitle}
              </p>
              <p className="mt-2 text-xs font-semibold tracking-wide text-[#F5D000] sm:text-sm lg:mt-3">
                {supportingLine}
              </p>

              <div className="mt-8 hidden grid-cols-1 gap-2.5 lg:grid xl:grid-cols-3">
                {trustPoints.map(point => (
                  <div
                    key={point.label}
                    className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-3 text-xs font-medium text-white/90 shadow-sm"
                  >
                    <point.icon
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[#F5D000]"
                    />
                    {point.label}
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-auto hidden text-xs font-medium text-white/50 lg:block">
              For GOD, For MAN &amp; COUNTRY &middot; Est. 1948
            </p>
          </div>
        </section>

        <section
          className={`saras-auth-form-panel relative flex flex-col items-center justify-center bg-[#F6F7FB] px-4 pb-8 pt-0 sm:px-8 sm:pb-10 lg:px-12 lg:py-12 xl:px-16 ${formPanelClassName}`}
        >
          <div
            className={`saras-auth-card relative -mt-5 w-full max-w-[560px] rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-lg sm:-mt-8 sm:rounded-2xl sm:p-8 lg:mt-0 lg:p-10 ${cardClassName}`}
          >
            {children}
          </div>
          <footer className="mt-6 flex w-full flex-col items-center gap-2 text-center text-xs text-[#667085]">
            <nav aria-label="Account links" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              {accountLinks.filter(link => link.path !== location).map(link => <Link key={link.path} href={link.path} className="min-h-11 content-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A4AA8]">{link.label}</Link>)}
            </nav>
            <span>© {new Date().getFullYear()} SARAS · Group 8 · College of Computing and Information Sciences</span>
          </footer>
        </section>
      </div>
    </div>
  );
}
