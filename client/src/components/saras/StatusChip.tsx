/** SARAS status chip — spec: Queued=gray, Processing=blue, Provisional=amber,
 * Faculty Review=amber outline, Graded/Passed=green on mint, Failed=red, Flagged=red outline */
import type { SubmissionStatus } from "@/lib/mockData";
import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  Queued: "bg-gray-100 text-gray-600 border border-gray-200",
  Processing: "bg-[#2A4AA8]/10 text-[#2A4AA8] border border-[#2A4AA8]/20",
  Provisional: "bg-amber-50 text-[#B45309] border border-amber-200",
  "Faculty Review": "bg-white text-[#B45309] border border-[#B45309]",
  Graded: "bg-[#BFF5D9] text-[#0A6B0A] border border-[#0A6B0A]/20",
  Passed: "bg-[#BFF5D9] text-[#0A6B0A] border border-[#0A6B0A]/20",
  Failed: "bg-red-50 text-[#D92D20] border border-red-200",
  Flagged: "bg-white text-[#D92D20] border border-[#D92D20]",
};

export default function StatusChip({ status, className }: { status: SubmissionStatus | "Passed"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        styles[status] ?? styles.Queued,
        className,
      )}>
      {status}
    </span>
  );
}
