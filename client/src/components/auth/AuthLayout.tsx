import { SMCC_LOGO } from "@/lib/constants";
import type { CSSProperties, ReactNode } from "react";

interface AuthLayoutProps {
  backgroundImage: string;
  backgroundPosition?: string;
  supportingLine: string;
  children: ReactNode;
  brandTitle?: string;
  brandTitleClassName?: string;
  formPanelClassName?: string;
  cardClassName?: string;
}

export default function AuthLayout({
  backgroundImage,
  backgroundPosition = "center",
  supportingLine,
  children,
  brandTitle = "Skill-Based Automated Revalida Assessment System",
  brandTitleClassName = "text-white/92",
  formPanelClassName = "bg-[linear-gradient(135deg,rgba(8,26,70,0.25),rgba(36,72,168,0.72))]",
  cardClassName = "",
}: AuthLayoutProps) {
  const photoStyle: CSSProperties = {
    backgroundImage: `url("${backgroundImage}")`,
    backgroundPosition,
  };

  return (
    <div className="saras-auth-page relative min-h-screen min-h-[100dvh] overflow-x-hidden bg-[var(--saras-page-gradient)] p-px">
      <div className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full bg-blue-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-[#F4D000]/8 blur-3xl" />

      <div className="saras-auth-shell relative mx-auto grid min-h-[calc(100vh-2px)] min-h-[calc(100dvh-2px)] w-full max-w-[1920px] overflow-hidden rounded-[18px] border border-white/20 bg-[var(--saras-page-gradient)] shadow-[0_28px_90px_rgba(3,15,45,0.32)] md:grid-cols-[minmax(0,1fr)_minmax(390px,1fr)] lg:grid-cols-2 lg:rounded-[28px]">
        <section
          aria-label="Saint Michael College of Caraga campus"
          className="relative min-h-[240px] overflow-hidden bg-cover bg-no-repeat sm:min-h-[280px] md:min-h-full"
          style={photoStyle}
        >
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,22,61,0.9)_0%,rgba(10,42,105,0.66)_62%,rgba(15,55,132,0.42)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,17,49,0.08)_20%,rgba(3,17,49,0.7)_100%)]" />

          <div className="saras-auth-photo-content relative flex h-full min-h-[240px] flex-col justify-between p-5 text-white sm:min-h-[280px] sm:p-7 md:min-h-full md:p-8 lg:p-12 xl:p-14">
            <div className="flex items-center gap-3 sm:gap-4">
              <img
                src={SMCC_LOGO}
                alt="SMCC Seal"
                className="h-12 w-12 shrink-0 object-contain sm:h-14 sm:w-14"
              />
              <div>
                <p className="text-xs font-semibold tracking-[0.01em] text-white sm:text-sm">
                  Saint Michael College of Caraga &middot; CCIS
                </p>
                <p className="mt-0.5 text-[11px] text-white/70 sm:text-xs">
                  Nasipit, Agusan del Norte
                </p>
              </div>
            </div>

            <div className="max-w-xl pb-1 sm:pb-2 md:pb-8">
              <h1 className="text-4xl font-black tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl xl:text-7xl">
                SARAS<span className="text-[var(--saras-yellow)]">.</span>
              </h1>
              <p
                className={`mt-1 max-w-lg text-sm font-semibold leading-snug sm:mt-2 sm:text-base lg:text-xl ${brandTitleClassName}`}
              >
                {brandTitle}
              </p>
              <p className="mt-2 text-xs font-medium tracking-[0.08em] text-white/70 sm:text-sm lg:mt-4">
                {supportingLine}
              </p>
            </div>
            <div className="mt-4 h-[3px] w-14 rounded-full bg-[var(--saras-yellow)] sm:mt-5" />
          </div>
        </section>

        <section
          className={`saras-auth-form-panel relative flex items-center justify-center px-4 pb-8 pt-0 sm:px-6 md:px-7 md:py-7 lg:px-8 lg:py-8 xl:px-11 ${formPanelClassName}`}
        >
          <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-blue-300/15 blur-3xl" />
          <div
            className={`saras-auth-card relative -mt-5 w-full max-w-[650px] rounded-[26px] border border-white/90 bg-white p-6 shadow-[0_24px_70px_rgba(5,20,55,0.24)] sm:p-8 md:mt-0 lg:rounded-[30px] lg:p-10 xl:p-12 ${cardClassName}`}
          >
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
