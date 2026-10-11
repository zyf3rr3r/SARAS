import React, { useId } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

interface SkillIconProps {
  skill?: string | null;
  className?: string;
  size?: number | string;
  alt?: string;
}

/** 1. Word Processing SVG */
export function WordSvg({
  id,
  className,
  style,
}: {
  id: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const paperId = `paper-${id}`;
  const blueId = `blue-${id}`;
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={paperId} x1="28" y1="20" x2="91" y2="106" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F7FBFF" />
          <stop offset="1" stopColor="#D9ECFF" />
        </linearGradient>
        <linearGradient id={blueId} x1="38" y1="38" x2="92" y2="98" gradientUnits="userSpaceOnUse">
          <stop stopColor="#41A4FF" />
          <stop offset="1" stopColor="#185ABD" />
        </linearGradient>
      </defs>
      <path
        d="M30 14h48l24 24v72c0 6-5 10-10 10H30c-6 0-10-4-10-10V24c0-6 4-10 10-10Z"
        fill={`url(#${paperId})`}
        stroke="#0B2F6B"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M78 14v18c0 5 4 9 9 9h15"
        fill="#42A5FF"
        stroke="#0B2F6B"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M37 52h48M37 67h41M37 82h32M37 97h22"
        stroke="#185ABD"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g transform="translate(67 69) rotate(-40)">
        <rect
          x="0"
          y="0"
          width="18"
          height="49"
          rx="7"
          fill={`url(#${blueId})`}
          stroke="#0B2F6B"
          strokeWidth="5"
        />
        <path
          d="M3 41h12l-6 14-6-14Z"
          fill="#F1F5F9"
          stroke="#0B2F6B"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M5 7h8" stroke="#BDE8FF" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 2. Spreadsheet / Excel SVG */
export function SpreadsheetSvg({
  id,
  className,
  style,
}: {
  id: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const sheetId = `sheet-${id}`;
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={sheetId} x1="22" y1="16" x2="101" y2="111" gradientUnits="userSpaceOnUse">
          <stop stopColor="#43B77C" />
          <stop offset="1" stopColor="#107C41" />
        </linearGradient>
      </defs>
      <path
        d="M26 14h52l24 24v72c0 6-5 10-10 10H26c-6 0-10-4-10-10V24c0-6 4-10 10-10Z"
        fill={`url(#${sheetId})`}
        stroke="#0D5B33"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M78 14v18c0 5 4 9 9 9h15"
        fill="#6ED69E"
        stroke="#0D5B33"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <rect x="31" y="48" width="58" height="48" rx="5" fill="#F7FFF9" stroke="#0D5B33" strokeWidth="4" />
      <path d="M50 48v48M69 48v48M31 64h58M31 80h58" stroke="#60B98A" strokeWidth="3" />
      <rect x="34" y="51" width="13" height="10" rx="2" fill="#C9F3DC" />
      <rect x="53" y="67" width="13" height="10" rx="2" fill="#A9E9C7" />
      <rect x="72" y="83" width="14" height="10" rx="2" fill="#7FE3AF" />
      <path d="M67 105V91M82 105V80M97 105V67" stroke="#0D5B33" strokeWidth="12" strokeLinecap="round" />
      <path d="M62 109h42" stroke="#0B3E26" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** 3. Database / SQL SVG */
export function DatabaseSvg({
  id,
  className,
  style,
}: {
  id: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const dbId = `db-${id}`;
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={dbId} x1="24" y1="18" x2="86" y2="109" gradientUnits="userSpaceOnUse">
          <stop stopColor="#84D8FF" />
          <stop offset="0.5" stopColor="#2F9DDE" />
          <stop offset="1" stopColor="#0078D4" />
        </linearGradient>
      </defs>
      <ellipse cx="57" cy="28" rx="36" ry="14" fill="#C9F1FF" stroke="#0B2F6B" strokeWidth="6" />
      <path
        d="M21 28v25c0 8 16 14 36 14s36-6 36-14V28"
        fill={`url(#${dbId})`}
        stroke="#0B2F6B"
        strokeWidth="6"
      />
      <path
        d="M21 53v25c0 8 16 14 36 14s36-6 36-14V53"
        fill={`url(#${dbId})`}
        stroke="#0B2F6B"
        strokeWidth="6"
      />
      <path
        d="M21 78v21c0 8 16 14 36 14 12 0 22-2 29-5"
        fill={`url(#${dbId})`}
        stroke="#0B2F6B"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="72" y="64" width="42" height="28" rx="7" fill="#EAF8FF" stroke="#0B2F6B" strokeWidth="6" />
      <path d="M81 74h24M81 83h18" stroke="#0078D4" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M93 92v10M93 102H80M93 102h13"
        stroke="#0B2F6B"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="72" y="101" width="16" height="13" rx="4" fill="#7ED8FF" stroke="#0B2F6B" strokeWidth="5" />
      <rect x="99" y="101" width="16" height="13" rx="4" fill="#7ED8FF" stroke="#0B2F6B" strokeWidth="5" />
    </svg>
  );
}

/** 4. Programming & Logic SVG */
export function ProgrammingSvg({
  id,
  className,
  style,
}: {
  id: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const screenId = `screen-${id}`;
  const frameId = `frame-${id}`;
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={screenId} x1="18" y1="20" x2="108" y2="105" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1D5B70" />
          <stop offset="1" stopColor="#103B49" />
        </linearGradient>
        <linearGradient id={frameId} x1="18" y1="18" x2="111" y2="103" gradientUnits="userSpaceOnUse">
          <stop stopColor="#45C6E8" />
          <stop offset="1" stopColor="#187C9C" />
        </linearGradient>
      </defs>
      <rect
        x="12"
        y="18"
        width="104"
        height="78"
        rx="12"
        fill={`url(#${frameId})`}
        stroke="#082F49"
        strokeWidth="6"
      />
      <rect
        x="20"
        y="33"
        width="88"
        height="55"
        rx="7"
        fill={`url(#${screenId})`}
        stroke="#082F49"
        strokeWidth="5"
      />
      <circle cx="28" cy="26" r="4" fill="#FF5F57" />
      <circle cx="40" cy="26" r="4" fill="#FEBB2E" />
      <circle cx="52" cy="26" r="4" fill="#28C840" />
      <path
        d="M42 50 31 60l11 10M86 50l11 10-11 10M71 44 56 76"
        stroke="#F8FAFC"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M29 101h70" stroke="#082F49" strokeWidth="7" strokeLinecap="round" />
      <path d="M48 96v7M80 96v7" stroke="#187C9C" strokeWidth="7" strokeLinecap="round" />
      <path d="M29 78h12" stroke="#F6C431" strokeWidth="5" strokeLinecap="round" />
      <path d="M47 78h18" stroke="#F15B73" strokeWidth="5" strokeLinecap="round" />
      <path d="M72 78h14" stroke="#6EE7F9" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * SkillIcon — Instant, lightweight, zero-latency vector SVG icons for SARAS competencies.
 * Renders inline SVG with zero network delay and crisp fidelity at all sizes.
 */
export default function SkillIcon({
  skill,
  className,
  size,
  alt,
}: SkillIconProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const normalized = (skill || "").toLowerCase().trim();
  if (normalized.includes("web")) {
    return (
      <span
        aria-label={alt || "Web Development icon"}
        className={cn(
          "inline-flex items-center justify-center shrink-0 rounded-md bg-[#0284C7]/15 text-[#0284C7] select-none",
          className || "h-6 w-6"
        )}
        style={size ? { width: size, height: size } : undefined}
      >
        <Globe className="h-[80%] w-[80%]" />
      </span>
    );
  }

  const commonProps = {
    id,
    className: cn("shrink-0 select-none", className || "h-6 w-6"),
    style: size ? { width: size, height: size } : undefined,
  };

  if (normalized.includes("word") || normalized.includes("doc")) {
    return <WordSvg {...commonProps} />;
  }
  if (normalized.includes("spread") || normalized.includes("excel") || normalized.includes("xls")) {
    return <SpreadsheetSvg {...commonProps} />;
  }
  if (normalized.includes("data") || normalized.includes("sql") || normalized.includes("db")) {
    return <DatabaseSvg {...commonProps} />;
  }
  if (
    normalized.includes("prog") ||
    normalized.includes("code") ||
    normalized.includes("py") ||
    normalized.includes("logic")
  ) {
    return <ProgrammingSvg {...commonProps} />;
  }

  return <WordSvg {...commonProps} />;
}
