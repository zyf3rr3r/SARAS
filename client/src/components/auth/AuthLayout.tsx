import { SMCC_LOGO } from "@/lib/constants";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

interface AuthLayoutProps {
  supportingLine: string;
  children: ReactNode;
  brandTitle?: string;
  brandTitleClassName?: string;
  formPanelClassName?: string;
  cardClassName?: string;
}

const trustPoints = [
  { icon: ShieldCheck, label: "Role-aware access" },
  { icon: CheckCircle2, label: "Transparent assessment records" },
  { icon: Sparkles, label: "AI-assisted evaluation" },
];

export default function AuthLayout({
  supportingLine,
  children,
  brandTitle = "Skill-Based Automated Revalida Assessment System",
  brandTitleClassName = "text-white/85",
  formPanelClassName = "",
  cardClassName = "",
}: AuthLayoutProps) {
  return (
    <div className="saras-auth-page min-h-screen min-h-[100dvh] bg-[#EEF3FF] p-0 sm:p-3 lg:p-5">
      <div className="saras-auth-shell relative mx-auto grid min-h-[100dvh] w-full max-w-[1540px] overflow-hidden bg-white shadow-[0_28px_90px_rgba(7,24,63,0.18)] sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[28px] sm:border sm:border-white/80 lg:grid-cols-[minmax(360px,0.88fr)_minmax(560px,1.12fr)]">
        <section
          aria-label="SARAS institutional access"
          className="saras-auth-brand relative min-h-[205px] overflow-hidden bg-[linear-gradient(145deg,#06183f_0%,#102d70_52%,#2855c7_100%)] text-white sm:min-h-[225px] lg:min-h-full"
        >
          <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:46px_46px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-white/15 bg-blue-300/10 blur-[1px] sm:h-96 sm:w-96" />
          <div className="pointer-events-none absolute -bottom-36 -left-28 h-80 w-80 rounded-full bg-[#F4D000]/12 blur-3xl" />
          <div className="pointer-events-none absolute right-[12%] top-[38%] h-32 w-32 rounded-full bg-blue-300/15 blur-3xl lg:h-56 lg:w-56" />

          <div className="saras-auth-brand-content relative flex h-full min-h-[205px] flex-col p-5 sm:min-h-[225px] sm:p-7 lg:min-h-full lg:p-10 xl:p-14">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 p-1.5 shadow-lg backdrop-blur-sm sm:h-14 sm:w-14">
                <img
                  src={SMCC_LOGO}
                  alt="SMCC Seal"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white sm:text-sm">
                  Saint Michael College of Caraga &middot; CCIS
                </p>
                <p className="mt-0.5 text-[11px] text-white/60 sm:text-xs">
                  Nasipit, Agusan del Norte
                </p>
              </div>
            </div>

            <div className="mt-auto max-w-xl pt-7 lg:my-auto lg:pt-16">
              <div className="mb-4 hidden h-1 w-12 rounded-full bg-[var(--saras-yellow)] lg:block" />
              <h1 className="text-4xl font-black tracking-[-0.045em] text-white sm:text-5xl lg:text-6xl xl:text-7xl">
                SARAS<span className="text-[var(--saras-yellow)]">.</span>
              </h1>
              <p
                className={`mt-1 max-w-lg text-sm font-semibold leading-snug sm:text-base lg:mt-3 lg:text-xl ${brandTitleClassName}`}
              >
                {brandTitle}
              </p>
              <p className="mt-2 text-xs font-semibold tracking-[0.08em] text-blue-100/75 sm:text-sm lg:mt-4">
                {supportingLine}
              </p>

              <div className="mt-10 hidden grid-cols-1 gap-3 lg:grid xl:grid-cols-3">
                {trustPoints.map(point => (
                  <div
                    key={point.label}
                    className="flex items-center gap-2.5 rounded-2xl border border-white/12 bg-white/[0.07] px-3 py-3 text-xs font-semibold text-white/80 backdrop-blur-sm"
                  >
                    <point.icon
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--saras-yellow)]"
                    />
                    {point.label}
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-auto hidden text-xs text-white/40 lg:block">
              For GOD, For MAN &amp; COUNTRY &middot; Est. 1948
            </p>
          </div>
        </section>

        <section
          className={`saras-auth-form-panel relative flex items-center justify-center bg-[linear-gradient(145deg,#F9FBFF_0%,#EEF3FF_100%)] px-4 pb-8 pt-0 sm:px-7 sm:pb-9 lg:px-10 lg:py-10 xl:px-14 ${formPanelClassName}`}
        >
          <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" />
          <div
            className={`saras-auth-card relative -mt-5 w-full max-w-[610px] rounded-[24px] border border-white/90 bg-white p-6 shadow-[0_24px_70px_rgba(15,42,98,0.16)] sm:-mt-7 sm:rounded-[28px] sm:p-8 lg:mt-0 lg:p-10 xl:p-12 ${cardClassName}`}
          >
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
