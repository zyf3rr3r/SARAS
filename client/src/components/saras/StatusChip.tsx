/** Canonical SARAS Status Chip conforming to DESIGN.md and WCAG AA contrast */
import { cn } from "@/lib/utils";

export type StatusType =
  | "graded"
  | "passed"
  | "confirmed"
  | "provisional"
  | "faculty_review"
  | "reviewing"
  | "ai_grading"
  | "checking"
  | "submitted"
  | "queued"
  | "pending"
  | "failed"
  | "flagged"
  | "active"
  | "closed"
  | "draft"
  | string;

const statusConfigs: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
  graded: { label: "Graded", bg: "bg-[#BFF5D9]/50", text: "text-[#0A6B0A]", border: "border-[#0A6B0A]/25", dot: "bg-[#0A6B0A]" },
  passed: { label: "Passed", bg: "bg-[#BFF5D9]/50", text: "text-[#0A6B0A]", border: "border-[#0A6B0A]/25", dot: "bg-[#0A6B0A]" },
  confirmed: { label: "Confirmed", bg: "bg-[#BFF5D9]/50", text: "text-[#0A6B0A]", border: "border-[#0A6B0A]/25", dot: "bg-[#0A6B0A]" },
  provisional: { label: "Provisional", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", border: "border-[#B45309]/30", dot: "bg-[#B45309]" },
  "faculty review": { label: "Proctor Review", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", border: "border-[#B45309]/30", dot: "bg-[#B45309]" },
  faculty_review: { label: "Proctor Review", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", border: "border-[#B45309]/30", dot: "bg-[#B45309]" },
  "proctor review": { label: "Proctor Review", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", border: "border-[#B45309]/30", dot: "bg-[#B45309]" },
  proctor_review: { label: "Proctor Review", bg: "bg-[#FEF3C7]", text: "text-[#B45309]", border: "border-[#B45309]/30", dot: "bg-[#B45309]" },
  reviewing: { label: "In Review", bg: "bg-[#DBEAFE]", text: "text-[#1E3576]", border: "border-[#2A4AA8]/25", dot: "bg-[#2A4AA8]" },
  ai_grading: { label: "AI Grading", bg: "bg-[#DBEAFE]", text: "text-[#1E3576]", border: "border-[#2A4AA8]/25", dot: "bg-[#2A4AA8]" },
  processing: { label: "Processing", bg: "bg-[#DBEAFE]", text: "text-[#1E3576]", border: "border-[#2A4AA8]/25", dot: "bg-[#2A4AA8]" },
  checking: { label: "Verifying", bg: "bg-[#F1F5F9]", text: "text-[#475569]", border: "border-[#CBD5E1]", dot: "bg-[#64748B]" },
  submitted: { label: "Submitted", bg: "bg-[#EDE9FE]", text: "text-[#6D28D9]", border: "border-[#C4B5FD]", dot: "bg-[#7C3AED]" },
  queued: { label: "Queued", bg: "bg-[#F1F5F9]", text: "text-[#475569]", border: "border-[#CBD5E1]", dot: "bg-[#94A3B8]" },
  pending: { label: "Pending", bg: "bg-[#F1F5F9]", text: "text-[#475569]", border: "border-[#CBD5E1]", dot: "bg-[#94A3B8]" },
  failed: { label: "Failed", bg: "bg-[#FEE2E2]", text: "text-[#D92D20]", border: "border-[#D92D20]/30", dot: "bg-[#D92D20]" },
  flagged: { label: "Flagged", bg: "bg-white", text: "text-[#D92D20]", border: "border-[#D92D20]", dot: "bg-[#D92D20]" },
  active: { label: "Active", bg: "bg-[#BFF5D9]/50", text: "text-[#0A6B0A]", border: "border-[#0A6B0A]/25", dot: "bg-[#0A6B0A]" },
  draft: { label: "Draft", bg: "bg-[#F1F5F9]", text: "text-[#475569]", border: "border-[#CBD5E1]", dot: "bg-[#94A3B8]" },
  closed: { label: "Closed", bg: "bg-[#F1F5F9]", text: "text-[#64748B]", border: "border-[#CBD5E1]", dot: "bg-[#94A3B8]" },
};

export default function StatusChip({
  status,
  label,
  className,
  showDot = true,
}: {
  status?: StatusType;
  label?: string;
  className?: string;
  showDot?: boolean;
}) {
  const normalizedKey = (status ?? "pending").toLowerCase().trim();
  const conf = statusConfigs[normalizedKey] ?? {
    label: (status ?? "Unknown").replace(/_/g, " "),
    bg: "bg-[#F1F5F9]",
    text: "text-[#475569]",
    border: "border-[#CBD5E1]",
    dot: "bg-[#94A3B8]",
  };

  const displayText = label ?? conf.label;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-colors",
        conf.bg,
        conf.text,
        conf.border,
        className,
      )}
    >
      {showDot && <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", conf.dot)} aria-hidden="true" />}
      {displayText}
    </span>
  );
}
