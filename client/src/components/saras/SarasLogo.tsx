/**
 * SarasLogo.tsx — Official Project Brandmark & Wordmark for SARAS
 * (Skill-Based Automated Revalida Assessment System).
 *
 * Supports both crisp SVG vector mode and high-resolution brand asset render mode.
 */
import React from "react";
import { SARAS_LOGO, SARAS_MARK } from "@/lib/constants";

interface SarasLogoProps {
  /** Display size in pixels (controls width and height of the icon/emblem). Default 40. */
  size?: number;
  /** Whether to show the text wordmark "SARAS" and system subtitle alongside the logo. */
  showWordmark?: boolean;
  /** Custom subtitle text below SARAS. Defaults to "Skill-Based Automated Revalida". */
  subtitle?: string;
  /** Rendering mode: "image" uses the high-res graphic; "vector" uses clean inline SVG. Default "image". */
  mode?: "image" | "vector";
  /** Which image asset to display: "mark" (isometric S + evaluation badge) or "full" (emblem + typography). Default "mark". */
  variant?: "mark" | "full";
  /** Optional custom class names applied to the container. */
  className?: string;
  /** Text color variant: "dark" for light backgrounds, "light" for dark/navy panels. Default "dark". */
  theme?: "dark" | "light";
}

export default function SarasLogo({
  size = 40,
  showWordmark = false,
  subtitle = "Skill-Based Automated Revalida",
  mode = "image",
  variant = "mark",
  className = "",
  theme = "dark",
}: SarasLogoProps) {
  const isLight = theme === "light";
  const imgSrc = variant === "full" ? SARAS_LOGO : SARAS_MARK;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {mode === "image" ? (
        <img
          src={imgSrc}
          alt="SARAS Brand Mark"
          style={{ width: size, height: size }}
          className="shrink-0 object-contain rounded-xl bg-white p-0.5 shadow-xs"
        />
      ) : (
        /* Vector SVG Isometric Ribbon S with Evaluation Document */
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 drop-shadow-xs"
          aria-label="SARAS Brand Mark"
        >
          <defs>
            <linearGradient id="sarasGrad1" x1="16" y1="12" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="50%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
            <linearGradient id="sarasGrad2" x1="20" y1="36" x2="44" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
          </defs>

          {/* Top Loop of S */}
          <path
            d="M32 10L46 18V28L34 21L26 26V35L20 31V21L32 10Z"
            fill="url(#sarasGrad1)"
          />

          {/* Bottom Loop of S */}
          <path
            d="M32 54L18 46V36L30 43L38 38V29L44 33V43L32 54Z"
            fill="url(#sarasGrad2)"
          />

          {/* Center Document Icon */}
          <rect x="25" y="22" width="14" height="18" rx="2" fill="#FFFFFF" stroke="#0F2B70" strokeWidth="1.5" />
          <path d="M35 22L39 26H35V22Z" fill="#0F2B70" />
          <line x1="28" y1="27" x2="33" y2="27" stroke="#0F2B70" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="28" y1="30" x2="35" y2="30" stroke="#0F2B70" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="28" y1="33" x2="33" y2="33" stroke="#0F2B70" strokeWidth="1.2" strokeLinecap="round" />

          {/* Assessment Checkmark Badge */}
          <path
            d="M34 35L37 38L44 31"
            stroke="#1D4ED8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {showWordmark && (
        <div className="flex flex-col">
          <span
            className={`font-black tracking-wider leading-none text-base ${
              isLight ? "text-white" : "text-[#102B68]"
            }`}
          >
            SARAS
          </span>
          <span
            className={`text-[11px] uppercase font-bold tracking-tight mt-0.5 ${
              isLight ? "text-white/70" : "text-[#64748B]"
            }`}
          >
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
}
