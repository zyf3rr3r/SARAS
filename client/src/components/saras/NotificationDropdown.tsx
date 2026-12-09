/** Shows live Proctor review items, Admin audit events, or Student submission updates. */
import type { Role } from "@/components/saras/AppShell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Notification } from "@/lib/mockData";
import { adminApi, proctorApi, submissionsApi, type Submission } from "@/api/services";
import { maxPointsOf } from "@/lib/scoreFormat";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  FileCheck,
  Loader2,
  UserRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";

const typeMeta: Record<
  Notification["type"],
  { icon: any; color: string; bg: string; label: string; spin?: boolean }
> = {
  submitted: { icon: FileCheck, color: "#0A6B0A", bg: "#0A6B0A1A", label: "Submitted" },
  processing: { icon: Loader2, color: "#2A4AA8", bg: "#2A4AA81A", label: "Processing", spin: true },
  ai_assessment: { icon: Bot, color: "#6D28D9", bg: "#6D28D91A", label: "AI Assessment" },
  faculty_review: { icon: UserRound, color: "#B45309", bg: "#B453091A", label: "Proctor Review" },
  final_score: { icon: CheckCircle2, color: "#0A6B0A", bg: "#0A6B0A1A", label: "Final Score" },
  flagged: { icon: AlertTriangle, color: "#D92D20", bg: "#D92D201A", label: "Flagged" },
};

export function buildStudentSubmissionNotification(submission: Submission): Notification {
  const status = submission.status;
  const isReleased = Boolean(
    submission.is_officially_released ?? submission.final_score?.is_released
  );
  const finalScore = isReleased
    ? (submission.final_score?.awarded_points ?? submission.final_score?.final_score ?? null)
    : null;
  const maxPoints = isReleased ? maxPointsOf(submission.final_score) : null;
  const isFlagged = status === "flagged" || status === "grading_failed";
  const isFinal = isReleased && finalScore != null;
  const isReview = !isReleased && ["provisional", "graded", "confirmed"].includes(status);
  const type: Notification["type"] = isFlagged
    ? "flagged"
    : isFinal
      ? "final_score"
      : isReview
        ? "faculty_review"
        : ["queued", "checking", "checked", "ai_grading"].includes(status)
          ? "processing"
          : "submitted";
  const skillArea = submission.skill_area.replace(/\b\w/g, letter => letter.toUpperCase());
  const title = isFlagged
    ? `Attention needed: ${skillArea}`
    : isFinal
      ? `Official result released: ${skillArea}`
      : isReview
        ? `Awaiting official release: ${skillArea}`
        : `Submission update: ${skillArea}`;
  const scoreText = isFinal
    ? maxPoints != null
      ? `Official score ${finalScore}/${maxPoints}`
      : `Official score ${finalScore}`
    : null;
  const statusLabel = isReleased
    ? "officially released"
    : isReview
      ? "under academic review"
      : status.replace(/_/g, " ");
  const message = [submission.exam?.name, scoreText, `Status: ${statusLabel}`].filter(Boolean).join(" · ");
  const eventAt = isFinal
    ? submission.final_score?.released_at ?? submission.final_score?.confirmed_at
    : submission.updated_at ?? submission.submitted_at;
  const timestamp = eventAt ? new Date(eventAt).toLocaleString() : "Date unavailable";
  return {
    id: `student-submission-${submission.id}`,
    type,
    title,
    message,
    timestamp,
    read: true,
    skillArea,
    score: isFinal ? finalScore : undefined,
    actionUrl: isFinal ? `/student/results` : `/student/tracking?id=${submission.id}`,
  };
}

export default function NotificationDropdown({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const itemCount = items.length;

  const loadItems = useCallback(async () => {
    setFeedLoading(true);
    setFeedError(null);
    try {
      const isTechnicalAdmin = role === "admin" || role === "edp";
      if (isTechnicalAdmin) {
        const { data } = await adminApi.getAuditLog();
        const rows = Array.isArray(data) ? data : Array.isArray((data as any)?.data) ? (data as any).data : [];
        setItems(rows.slice(0, 12).map((event: any) => {
          const action = String(event.action || "activity");
          const actionLabel = action.replace(/_/g, " ");
          const type: Notification["type"] = action.includes("submission")
            ? "submitted"
            : ["faculty_review", "confirm_score", "release_results"].includes(action)
              ? "final_score"
              : ["bulk_assign_proctor", "link_student_account", "permission_scope_updated"].includes(action)
                ? "faculty_review"
                : "processing";
          const resource = event.resource_type ? `${event.resource_type}${event.resource_id ? ` #${event.resource_id}` : ""}` : "record";
          const timestamp = event.created_at ? new Date(event.created_at).toLocaleString() : "Date unavailable";
          return {
            id: `audit-${event.id}`,
            type,
            title: actionLabel.charAt(0).toUpperCase() + actionLabel.slice(1),
            message: `${event.user?.name || "System user"} · ${resource}`,
            timestamp,
            read: true,
            actionUrl: "/admin/audit",
          };
        }));
      } else if (role === "student") {
        const { data } = await submissionsApi.list();
        const rows: Submission[] = Array.isArray(data)
          ? data
          : Array.isArray((data as any)?.data)
            ? (data as any).data
            : [];
        setItems(rows.map(buildStudentSubmissionNotification));
      } else {
        const { data } = await proctorApi.getReviewQueue();
        const rows: Submission[] = Array.isArray(data)
          ? data
          : Array.isArray((data as any)?.data)
            ? (data as any).data
            : [];
        setItems(rows.map(submission => {
          const isFlagged = submission.status === "flagged";
          const studentName = submission.student?.name || `Student ${submission.student_id}`;
          const examName = submission.exam?.name || "Assigned exam";
          const skillArea = submission.skill_area.replace(/\b\w/g, letter => letter.toUpperCase());
          const score = submission.ai_assessment?.score;
          const eventAt = submission.status === "provisional"
            ? submission.ai_assessment?.assessed_at ?? submission.updated_at ?? submission.submitted_at
            : submission.updated_at ?? submission.submitted_at;
          const timestamp = eventAt ? new Date(eventAt).toLocaleString() : "Date unavailable";
          return {
            id: `submission-${submission.id}`,
            type: isFlagged ? "flagged" : "faculty_review",
            title: isFlagged ? `Flagged: ${studentName}` : `Review needed: ${studentName}`,
            message: `${examName} · ${skillArea}${score == null ? "" : ` · AI recommendation ${score}`}`,
            timestamp,
            read: true,
            skillArea,
            score,
            actionUrl: `/proctor/review?id=${submission.id}`,
          };
        }));
      }
    } catch {
      setItems([]);
      const isTechnicalAdmin = role === "admin" || role === "edp";
      setFeedError(isTechnicalAdmin
        ? "Recent audit events could not be loaded. Check your connection and try again."
        : role === "student"
          ? "Your assessment updates could not be loaded. Check your connection and try again."
          : "The Proctor review queue could not be loaded. Check your connection and try again.");
    } finally {
      setFeedLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleClick = (n: Notification) => {
    setOpen(false);
    if (n.actionUrl) navigate(n.actionUrl);
  };

  const isTechnicalAdmin = role === "admin" || role === "edp";
  const feedTitle = isTechnicalAdmin ? "Recent audit events" : role === "student" ? "Assessment updates" : "Review queue";
  const countLabel = isTechnicalAdmin ? "latest events" : role === "student" ? "submissions" : "awaiting review";

  return (
    <Popover open={open} onOpenChange={nextOpen => {
      setOpen(nextOpen);
      if (nextOpen) void loadItems();
    }}>
      <PopoverTrigger asChild>
        <button
          aria-label={`${feedTitle} (${itemCount} ${countLabel})`}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E7EE] bg-white text-[#667085] shadow-sm transition-transform hover:bg-[#F6F7FB] active:scale-95">
          <Bell size={18} />
          {itemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[11px] font-bold text-white shadow-sm ring-2 ring-white">
              {itemCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-[calc(100vw-1.5rem)] max-w-[360px] rounded-2xl border border-[#E4E7EE] bg-white p-0 shadow-2xl z-50">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4E7EE] px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#1D2433]">{feedTitle}</h3>
            {itemCount > 0 && (
              <span className="rounded-full bg-[#D92D20]/10 px-2 py-0.5 text-[11px] font-bold text-[#D92D20]">
                {itemCount} {countLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close notifications"
              className="rounded-md p-1 text-[#667085] hover:bg-[#F6F7FB]">
              <X size={14} />
            </button>
          </div>
        </div>

        {/* List */}
        <div className="max-h-[400px] overflow-y-auto">
          {feedLoading ? (
            <div role="status" className="px-4 py-10 text-center text-sm text-[#667085]">
              {isTechnicalAdmin ? "Loading recent audit events…" : role === "student" ? "Loading your assessment updates…" : "Loading assigned review items…"}
            </div>
          ) : feedError ? (
            <div className="space-y-3 px-4 py-8 text-center">
              <p role="alert" className="text-sm text-[#667085]">{feedError}</p>
              <button onClick={() => void loadItems()} className="rounded-lg border border-[#E4E7EE] px-3 py-2 text-xs font-semibold text-[#2A4AA8] hover:bg-[#F6F7FB]">Try again</button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#667085]">
              {isTechnicalAdmin
                ? "No audit events have been recorded yet. System activity will appear here."
                : role === "student"
                  ? "You have no assessment submissions yet. Submit an assessment to see its status and score updates here."
                  : "No submissions are waiting for review. Provisional and flagged assessments assigned to you will appear here."}
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E7EE]">
              {items.map(n => {
                const meta = typeMeta[n.type];
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => handleClick(n)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F7FB]",
                        !n.read && "bg-[#2A4AA8]/[0.04]",
                      )}>
                      <span
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: meta.bg }}>
                        <meta.icon
                          size={15}
                          style={{ color: meta.color }}
                          className={meta.spin ? "animate-spin [animation-duration:2.5s]" : undefined}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span
                            className="text-[11px] font-bold uppercase tracking-wide"
                            style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                          <span className="ml-auto shrink-0 text-[11px] text-[#98A2B3]">{n.timestamp}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs font-semibold text-[#1D2433]">{n.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-[#667085]">{n.message}</span>
                      </span>
                      {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#2A4AA8]" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#E4E7EE] px-4 py-2.5 text-center text-[11px] text-[#98A2B3]">
          {isTechnicalAdmin ? "Latest entries from the audit log" : role === "student" ? "Your own submission statuses and scores" : "Assigned provisional and flagged submissions"}
        </div>
      </PopoverContent>
    </Popover>
  );
}
