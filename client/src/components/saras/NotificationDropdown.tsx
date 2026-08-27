/** Notification dropdown — bell icon opens a grading-event panel (Radix Popover).
 * Role-specific notifications with unread count badge, mark-all-as-read, and
 * click-to-navigate. Types: submitted / processing / ai_assessment /
 * faculty_review / final_score / flagged. */
import type { Role } from "@/components/saras/AppShell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  studentNotifications,
  facultyNotifications,
  adminNotifications,
  type Notification,
} from "@/lib/mockData";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCheck,
  CheckCircle2,
  FileCheck,
  Loader2,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

const typeMeta: Record<
  Notification["type"],
  { icon: any; color: string; bg: string; label: string; spin?: boolean }
> = {
  submitted: { icon: FileCheck, color: "#0A6B0A", bg: "#0A6B0A1A", label: "Submitted" },
  processing: { icon: Loader2, color: "#2A4AA8", bg: "#2A4AA81A", label: "Processing", spin: true },
  ai_assessment: { icon: Bot, color: "#7C3AED", bg: "#7C3AED1A", label: "AI Assessment" },
  faculty_review: { icon: UserRound, color: "#B45309", bg: "#B453091A", label: "Faculty Review" },
  final_score: { icon: CheckCircle2, color: "#0A6B0A", bg: "#0A6B0A1A", label: "Final Score" },
  flagged: { icon: AlertTriangle, color: "#D92D20", bg: "#D92D201A", label: "Flagged" },
};

const roleNotifications: Record<Role, Notification[]> = {
  student: studentNotifications,
  faculty: facultyNotifications,
  admin: adminNotifications,
};

export default function NotificationDropdown({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>(() =>
    roleNotifications[role].map(n => ({ ...n })),
  );
  const [, navigate] = useLocation();
  const unread = items.filter(n => !n.read).length;

  const markAllRead = () => setItems(prev => prev.map(n => ({ ...n, read: true })));

  const handleClick = (n: Notification) => {
    setItems(prev => prev.map(x => (x.id === n.id ? { ...x, read: true } : x)));
    setOpen(false);
    if (n.actionUrl) navigate(n.actionUrl);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E7EE] bg-white text-[#667085] shadow-sm transition-transform hover:bg-[#F6F7FB] active:scale-95">
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
              {unread}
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
            <h3 className="text-sm font-semibold text-[#1D2433]">Notifications</h3>
            {unread > 0 && (
              <span className="rounded-full bg-[#D92D20]/10 px-2 py-0.5 text-[10px] font-bold text-[#D92D20]">
                {unread} new
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#2A4AA8] hover:bg-[#2A4AA8]/5">
                <CheckCheck size={12} /> Mark all as read
              </button>
            )}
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
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#667085]">No notifications yet.</div>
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
                            className="text-[10px] font-bold uppercase tracking-wide"
                            style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                          <span className="ml-auto shrink-0 text-[10px] text-[#98A2B3]">{n.timestamp}</span>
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
        <div className="border-t border-[#E4E7EE] px-4 py-2.5 text-center text-[10px] text-[#98A2B3]">
          Grading events from the SARAS assessment pipeline
        </div>
      </PopoverContent>
    </Popover>
  );
}
