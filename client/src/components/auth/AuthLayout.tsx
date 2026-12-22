import SarasLogo from "@/components/saras/SarasLogo";
import { SARAS_TITLE, SMCC_LOGO } from "@/lib/constants";
import type { ReactNode } from "react";

interface AuthLayoutProps {
  supportingLine: string;
  children: ReactNode;
  brandTitle?: string;
  brandTitleClassName?: string;
  formPanelClassName?: string;
  cardClassName?: string;
  kicker?: string;
}

export default function AuthLayout({
  supportingLine,
  children,
  brandTitle,
  brandTitleClassName = "",
  formPanelClassName = "",
  cardClassName = "",
}: AuthLayoutProps) {
  return (
    <div className="saras-auth-page min-h-[100dvh] bg-white text-[#1D2433] lg:grid lg:grid-cols-[minmax(360px,44%)_minmax(0,1fr)]">
      <section
        aria-label="SARAS institutional access"
        className="saras-auth-brand flex min-h-[188px] flex-col bg-[#1E3576] px-6 py-6 text-white sm:px-10 sm:py-8 lg:min-h-[100dvh] lg:px-[clamp(2.5rem,5vw,6rem)] lg:py-12"
      >
        <div className="flex items-center gap-3.5">
          <img
            src={SMCC_LOGO}
            alt="SMCC seal"
            className="h-14 w-14 shrink-0 object-contain"
          />
          <div className="min-w-0 border-l border-white/30 pl-3.5">
            <p className="text-sm font-bold leading-tight">
              Saint Michael College of Caraga
            </p>
            <p className="mt-0.5 text-xs leading-tight text-white/75">
              College of Computing and Information Sciences
            </p>
          </div>
        </div>

        <div className="mt-7 max-w-xl lg:my-auto lg:py-16">
          <div className="mb-5 h-1 w-12 bg-[#F5D000]" aria-hidden="true" />
          <h1 className="text-[3.25rem] leading-none sm:text-[4rem] lg:text-[clamp(4.5rem,7vw,7rem)]">
            <SarasLogo variant="wordmark" theme="light" size={112} className="-ml-[0.16em] flex w-[4em]" />
          </h1>
          <p className="mt-2 max-w-[29rem] text-sm font-medium leading-relaxed text-white/90 sm:text-base lg:mt-5 lg:text-xl lg:leading-snug">
            {SARAS_TITLE}
          </p>
          {brandTitle && (
            <p
              className={`mt-3 text-sm text-white/75 lg:text-base ${brandTitleClassName}`}
            >
              {brandTitle}
            </p>
          )}
        </div>

        <div className="hidden border-t border-white/25 pt-6 lg:block">
          <p className="max-w-sm text-sm leading-relaxed text-white/85">
            {supportingLine}
          </p>
          <p className="mt-4 text-xs text-white/60">
            For GOD, For MAN &amp; COUNTRY · Est. 1948
          </p>
        </div>
      </section>

      <section
        className={`saras-auth-form-panel flex min-w-0 flex-col items-center justify-center px-6 py-10 sm:px-10 sm:py-14 lg:min-h-[100dvh] lg:px-16 ${formPanelClassName}`}
      >
        <main
          className={`saras-auth-card w-full max-w-[440px] ${cardClassName}`}
        >
          {children}
        </main>
        <footer className="mt-10 w-full max-w-[440px] border-t border-[#E4E7EE] pt-5 text-xs text-[#667085]">
          <p>© {new Date().getFullYear()} SARAS · Group 8 · CCIS</p>
        </footer>
      </section>
    </div>
  );
}
