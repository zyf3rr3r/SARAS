/** SARAS app shell — 260px sidebar in Primary Dark #1E3576, topbar with search/bell/avatar.
 * Active nav = yellow accent per spec. Mobile: hamburger menu opens a slide-in drawer.
 * User info and role are read from AuthContext — role/title props are optional. */
import NotificationDropdown from "@/components/saras/NotificationDropdown";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SMCC_LOGO } from "@/lib/mockData";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Upload, ListChecks, Award, ClipboardCheck,
  SlidersHorizontal, BarChart3, DoorOpen, FolderCog, ScrollText,
  Search, LogOut, FileText, Menu, X, Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";

export type Role = "student" | "faculty" | "admin";

const nav: Record<Role, { label: string; path: string; icon: any }[]> = {
  student: [
    { label: "Dashboard",         path: "/student",          icon: LayoutDashboard },
    { label: "Submit Output",     path: "/student/submit",   icon: Upload },
    { label: "Track Submission",  path: "/student/tracking", icon: ListChecks },
    { label: "Results & Feedback",path: "/student/results",  icon: Award },
  ],
  faculty: [
    { label: "Overview",           path: "/faculty",           icon: LayoutDashboard },
    { label: "Review Queue",       path: "/faculty/review",    icon: ClipboardCheck },
    { label: "Rubric Configuration",path: "/faculty/rubrics",  icon: SlidersHorizontal },
    { label: "Analytics",          path: "/faculty/analytics", icon: BarChart3 },
  ],
  admin: [
    { label: "Exam Management",   path: "/admin",                    icon: FolderCog },
    { label: "Room Assignments",  path: "/admin/room-assignments",   icon: DoorOpen },
    { label: "Audit Log",         path: "/admin/audit",              icon: ScrollText },
    { label: "User Management",    path: "/admin/users",              icon: Users },
  ],
};

function SidebarContent({
  role, userName, userSub, location, onNavigate, onSignOut,
}: {
  role: Role; userName: string; userSub: string;
  location: string; onNavigate?: () => void; onSignOut: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <img src={SMCC_LOGO} alt="SMCC Seal" className="h-11 w-11 object-contain" />
        <div>
          <div className="text-lg font-extrabold tracking-wide">
            SARAS<span className="text-[#F5D000]">.</span>
          </div>
          <div className="text-[10px] leading-tight text-white/60">
            Skill-Based Automated Revalida Assessment System
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {(nav[role] ?? []).map(item => {
          const isRootRolePath = item.path === "/faculty" || item.path === "/student" || item.path === "/admin";
          const active = isRootRolePath
            ? location === item.path
            : (location === item.path || location.startsWith(item.path + "/") || location.startsWith(item.path + "?"));
          return (
            <Link
              key={item.path}
              href={item.path}
              onClick={onNavigate}
              className={cn(
                "flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-white/10 text-[#F5D000] border-l-[3px] border-[#F5D000] pl-[9px]"
                  : "text-white/75 hover:bg-white/5 hover:text-white",
              )}>
              <item.icon className="h-4.5 w-4.5 shrink-0" size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Profile + sign out */}
      <div className="border-t border-white/10 px-4 py-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5D000] text-sm font-bold text-[#1D2433]">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{userName}</div>
            <div className="truncate text-[11px] text-white/60">{userSub}</div>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-white/60 hover:bg-white/5 hover:text-white">
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </div>
  );
}

export default function AppShell({
  role: roleProp,
  title,
  children,
}: {
  role?: Role;
  title?: string;
  children: React.ReactNode;
}) {
  const [location] = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();

  // Derive role from prop → auth context → fallback
  const role: Role = roleProp ?? (user?.role as Role) ?? "student";
  const userName = user?.name ?? "User";
  const userSub  = user?.email ?? role;

  const handleSignOut = () => {
    logout();
    window.location.href = "/";
  };

  const sidebarProps = { role, userName, userSub, location, onSignOut: handleSignOut };

  return (
    <div className="flex min-h-screen bg-[#F6F7FB]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col bg-[#1E3576] text-white lg:flex">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          className="w-[280px] max-w-[85vw] border-r-0 bg-[#1E3576] p-0 text-white [&>button]:hidden">
          <SheetTitle className="sr-only">SARAS Navigation</SheetTitle>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white active:scale-95">
            <X size={20} />
          </button>
          <SidebarContent {...sidebarProps} onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[#E4E7EE] bg-white px-4 md:gap-4 md:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[#1E3576] transition-transform hover:bg-[#F6F7FB] active:scale-95">
              <Menu size={20} color="#1E3576" />
            </button>
            <img src={SMCC_LOGO} alt="SMCC" className="h-8 w-8 rounded-full" />
            <span className="font-bold text-[#1E3576]">SARAS</span>
          </div>
          {title && <h1 className="hidden text-lg font-semibold text-[#1D2433] lg:block">{title}</h1>}
          <div className="ml-auto flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                placeholder="Search submissions, students…"
                className="h-9 w-64 rounded-lg border border-[#E4E7EE] bg-[#F6F7FB] pl-9 pr-3 text-sm outline-none focus:border-[#2A4AA8] focus:ring-2 focus:ring-[#2A4AA8]/20"
              />
            </div>
            <NotificationDropdown role={role} />
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2A4AA8] text-sm font-bold text-white">
              {userName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 md:p-6">{children}</main>

        <footer className="border-t border-[#E4E7EE] bg-white px-4 py-3 text-center text-xs text-[#667085] md:px-6">
          SARAS · Saint Michael College of Caraga — College of Computing and Information Sciences
        </footer>
      </div>
    </div>
  );
}

/** Small reusable skill-area icon chip */
export function SkillIcon({ area, size = 16 }: { area: string; size?: number }) {
  const map: Record<string, { icon: any; color: string }> = {
    "Word Processing": { icon: FileText,    color: "#2A4AA8" },
    Spreadsheet:       { icon: BarChart3,   color: "#0A6B0A" },
    Programming:       { icon: ListChecks,  color: "#B45309" },
    Database:          { icon: FolderCog,   color: "#A8A00A" },
  };
  const it = map[area] ?? map["Word Processing"];
  return <it.icon size={size} style={{ color: it.color }} />;
}
