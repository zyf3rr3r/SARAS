import NotificationDropdown from "@/components/saras/NotificationDropdown";
import SchoolYearSelector from "@/components/saras/SchoolYearSelector";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SARAS_LOGO, SARAS_MARK } from "@/lib/constants";
import { useAuth } from "@/contexts/AuthContext";
import { systemApi, type SystemHealthResponse } from "@/api/services";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Upload,
  ListChecks,
  Award,
  ClipboardCheck,
  SlidersHorizontal,
  BarChart3,
  DoorOpen,
  FolderCog,
  ScrollText,
  Search,
  LogOut,
  FileText,
  Menu,
  X,
  Users,
  ChevronDown,
  User,
  ShieldCheck,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";

export type Role =
  | "student"
  | "proctor"
  | "edp"
  | "admin"
  | "dean"
  | "program_chair";

const ADMIN_NAV = [
  {
    label: "Exam Management",
    path: "/admin",
    icon: FolderCog,
    section: "Platform Operations",
  },
  {
    label: "Room Assignments",
    path: "/admin/room-assignments",
    icon: DoorOpen,
    section: "Platform Operations",
  },
  {
    label: "User Management",
    path: "/admin/users",
    icon: Users,
    section: "Technical Administration",
  },
  {
    label: "Audit Log",
    path: "/admin/audit",
    icon: ScrollText,
    section: "Technical Administration",
  },
  {
    label: "Analytics",
    path: "/admin/analytics",
    icon: BarChart3,
    section: "Technical Administration",
  },
];

const OVERSIGHT_NAV = [
  {
    label: "Program Analytics",
    path: "/proctor/analytics",
    icon: BarChart3,
    section: "Program Oversight",
  },
  {
    label: "Oversight Overview",
    path: "/proctor",
    icon: LayoutDashboard,
    section: "Program Oversight",
  },
  {
    label: "Submissions & History",
    path: "/proctor/review",
    icon: ClipboardCheck,
    section: "Program Oversight",
  },
  {
    label: "Approved Rubrics",
    path: "/proctor/rubrics",
    icon: SlidersHorizontal,
    section: "Program Oversight",
  },
  {
    label: "Audit Log",
    path: "/admin/audit",
    icon: ScrollText,
    section: "Program Oversight",
  },
];

const nav: Record<
  Role,
  { label: string; path: string; icon: any; section?: string }[]
> = {
  student: [
    { label: "Dashboard", path: "/student", icon: LayoutDashboard },
    { label: "Submit Output", path: "/student/submit", icon: Upload },
    { label: "Track Submission", path: "/student/tracking", icon: ListChecks },
    { label: "Results & Feedback", path: "/student/results", icon: Award },
  ],
  proctor: [
    { label: "Overview", path: "/proctor", icon: LayoutDashboard },
    { label: "My Roster", path: "/proctor/roster", icon: Users },
    { label: "Review Queue", path: "/proctor/review", icon: ClipboardCheck },
    {
      label: "Rubric Configuration",
      path: "/proctor/rubrics",
      icon: SlidersHorizontal,
    },
    { label: "Analytics", path: "/proctor/analytics", icon: BarChart3 },
  ],
  admin: ADMIN_NAV,
  edp: ADMIN_NAV,
  dean: OVERSIGHT_NAV,
  program_chair: OVERSIGHT_NAV,
};

const ROLE_LABELS: Record<Role, string> = {
  student: "Student Examinee",
  proctor: "Proctor Evaluator",
  edp: "EDP System Administrator",
  admin: "EDP System Administrator",
  dean: "Dean / Program Chair",
  program_chair: "Dean / Program Chair",
};

function SidebarContent({
  role,
  userName,
  userSub,
  departmentCode,
  location,
  onNavigate,
  onSignOut,
  onCollapse,
}: {
  role: Role;
  userName: string;
  userSub: string;
  departmentCode: string;
  location: string;
  onNavigate?: () => void;
  onSignOut: () => void;
  onCollapse?: () => void;
}) {
  const programSub = userSub;
  const items = nav[role] ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={SARAS_MARK}
            alt="SARAS Brand Mark"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <div className="text-lg font-black tracking-wide text-white leading-none">
              SARAS<span className="text-[#F5D000]">.</span>
            </div>
            <div className="mt-1 text-xs font-medium leading-tight text-white/75">
              Practical Revalida System
            </div>
          </div>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D000]"
          >
            <PanelLeftClose size={18} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto space-y-1 px-3 py-4">
        {items.map((item, idx) => {
          const isRootRolePath =
            item.path === "/proctor" ||
            item.path === "/student" ||
            item.path === "/admin";
          const active = isRootRolePath
            ? location === item.path
            : location === item.path ||
              location.startsWith(item.path + "/") ||
              location.startsWith(item.path + "?");
          const showSectionHeader =
            item.section && item.section !== items[idx - 1]?.section;

          return (
            <div key={item.path}>
              {showSectionHeader && (
                <div
                  className={cn(
                    "px-3.5 pb-1.5 text-xs font-bold uppercase tracking-wider text-white/50",
                    idx === 0 ? "pt-0" : "pt-3.5"
                  )}
                >
                  {item.section}
                </div>
              )}
              <Link
                href={item.path}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-[44px] items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D000]",
                  active
                    ? "bg-white/14 text-white font-semibold"
                    : "text-white/75 hover:bg-white/8 hover:text-white"
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <item.icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 transition-colors",
                      active
                        ? "text-[#F5D000]"
                        : "text-white/70 group-hover:text-white"
                    )}
                    size={18}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F5D000] shrink-0" />
                )}
              </Link>
            </div>
          );
        })}
      </nav>

      {/* User Profile + Menu at Bottom */}
      <div className="border-t border-white/10 px-3.5 py-4 mt-auto">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="User profile menu"
              className="flex min-h-[44px] w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5D000]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5D000] text-sm font-extrabold text-[#1D2433]">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-xs font-bold text-white"
                  title={userName}
                >
                  {userName}
                </div>
                <div className="truncate text-xs text-white/60">
                  {programSub}
                </div>
              </div>
              <ChevronDown size={14} className="text-white/50 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={8}
            className="z-50 w-60 rounded-xl border border-[#E4E7EE] bg-white p-1.5 text-[#1D2433] shadow-xl"
          >
            <DropdownMenuLabel className="px-2 py-1.5">
              <div className="text-xs font-bold text-[#1D2433] truncate">
                {userName}
              </div>
              <div className="truncate text-xs font-normal text-[#667085]">
                {programSub}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-[#E4E7EE]" />
            {role === "student" && (
              <>
                <DropdownMenuItem asChild>
                  <Link
                    href="/student"
                    onClick={onNavigate}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D2433] hover:bg-[#F6F7FB]"
                  >
                    <LayoutDashboard size={14} className="text-[#2A4AA8]" />
                    <span>Dashboard</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/student/results"
                    onClick={onNavigate}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D2433] hover:bg-[#F6F7FB]"
                  >
                    <Award size={14} className="text-[#2A4AA8]" />
                    <span>Results &amp; Feedback</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/student/tracking"
                    onClick={onNavigate}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D2433] hover:bg-[#F6F7FB]"
                  >
                    <ListChecks size={14} className="text-[#2A4AA8]" />
                    <span>Track Submission</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-[#E4E7EE]" />
              </>
            )}
            <DropdownMenuItem
              onClick={onSignOut}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#D92D20] hover:bg-[#FEE2E2] focus:bg-[#FEE2E2] cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Subtle Institutional Element */}
        <div className="mt-3 flex items-center justify-between border-t border-white/10 px-1 pt-2.5 text-xs text-white/50">
          <span className="font-semibold tracking-wide text-white/60">
            SMCC · {departmentCode}
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white/75">
            Practical Revalida
          </span>
        </div>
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("saras_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });
  const { user, logout } = useAuth();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location]);

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setDrawerOpen(prev => !prev);
    } else {
      setSidebarCollapsed(prev => {
        const next = !prev;
        try {
          localStorage.setItem("saras_sidebar_collapsed", String(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "b" || e.key === "B")) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        handleToggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Derive role from auth context first when specialized (edp, dean, program_chair), else prop -> auth context -> fallback
  const authRole = user?.role === "faculty" ? ("proctor" as Role) : (user?.role as Role | undefined);
  const role: Role =
    authRole && ["edp", "dean", "program_chair"].includes(authRole)
      ? authRole
      : roleProp ?? authRole ?? "student";
  const userName = user?.name ?? "User";
  const userSub = user?.email ?? role;
  const programSub = userSub;
  const departmentCode = user?.department?.code || "Academic";
  const departmentName =
    user?.department?.name || "Academic Assessment Platform";

  const handleSignOut = () => {
    logout();
    window.location.href = "/";
  };

  const [systemHealth, setSystemHealth] = useState<SystemHealthResponse | null>(null);
  useEffect(() => {
    if (role === "student") return;
    let mounted = true;
    systemApi
      .getHealth()
      .then((res) => {
        if (mounted) setSystemHealth(res.data);
      })
      .catch(() => {
        // Ignore offline/demo errors in header probe
      });
    return () => {
      mounted = false;
    };
  }, [role]);

  const sidebarProps = {
    role,
    userName,
    userSub,
    departmentCode,
    location,
    onSignOut: handleSignOut,
  };
  return (
    <div className="flex min-h-screen w-full max-w-full bg-[#F6F7FB]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-[#1E3576] focus:outline-2 focus:outline-[#2A4AA8]"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col bg-[#1E3576] text-white lg:flex transition-transform duration-200 ease-out",
          sidebarCollapsed ? "-translate-x-full" : "translate-x-0"
        )}
      >
        <SidebarContent
          {...sidebarProps}
          onCollapse={() => {
            setSidebarCollapsed(true);
            try {
              localStorage.setItem("saras_sidebar_collapsed", "true");
            } catch {
              // ignore
            }
          }}
        />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          id="mobile-navigation"
          side="left"
          className="w-[280px] max-w-[85vw] border-r-0 bg-[#1E3576] p-0 text-white [&>button]:hidden"
        >
          <SheetTitle className="sr-only">SARAS Navigation</SheetTitle>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white active:scale-95 cursor-pointer"
          >
            <X size={20} />
          </button>
          <SidebarContent
            {...sidebarProps}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col max-w-full w-full transition-[padding] duration-200 ease-out",
          sidebarCollapsed ? "lg:pl-0" : "lg:pl-[260px]"
        )}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 w-full max-w-full items-center gap-2 border-b border-[#D9DEE8] bg-white px-3 sm:gap-3 sm:px-4 md:gap-4 md:px-6">
          {/* Universal Hamburger Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-controls="mobile-navigation"
              aria-expanded={drawerOpen}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[#1E3576] hover:bg-[#F6F7FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] lg:hidden"
            >
              <Menu size={20} color="#1E3576" />
            </button>
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              aria-expanded={!sidebarCollapsed}
              className="hidden h-11 w-11 items-center justify-center rounded-lg text-[#1E3576] hover:bg-[#F6F7FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] lg:flex"
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            {/* Brand Mark: visible on mobile or when desktop sidebar is collapsed */}
            <div
              className={cn(
                "flex items-center gap-2",
                !sidebarCollapsed && "lg:hidden"
              )}
            >
              <img
                src={SARAS_MARK}
                alt="SARAS"
                className="h-8 w-8 shrink-0 object-contain"
              />
              <span className="font-bold text-[#1E3576] tracking-tight">
                SARAS
              </span>
            </div>
          </div>

          {title && (
            <div className="ml-1 hidden truncate text-base font-bold text-[#1D2433] sm:block">
              {title}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
            {role !== "student" && systemHealth && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Inspect evaluation engine readiness"
                    className={cn(
                      "hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]",
                      systemHealth.status === "ready"
                        ? "border-[#0A6B0A]/30 bg-[#BFF5D9]/40 text-[#0A6B0A]"
                        : "border-[#B45309]/30 bg-[#FEF3C7]/60 text-[#B45309]"
                    )}
                  >
                    <ShieldCheck size={14} />
                    <span>
                      {systemHealth.status === "ready" ? "Engines Ready" : "Engine Notice"}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="w-64 rounded-xl border border-[#E4E7EE] bg-white p-2.5 shadow-lg z-50 text-xs"
                >
                  <div className="font-bold text-[#1D2433] pb-1.5 border-b border-[#E4E7EE]">
                    Pre-Flight Engine Readiness
                  </div>
                  <dl className="mt-2 space-y-1.5 text-[#344054]">
                    <div className="flex items-center justify-between">
                      <dt>Database Store</dt>
                      <dd className="font-mono font-semibold text-[#0A6B0A]">
                        {systemHealth.engines.database}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>DOCX / XLSX Parser</dt>
                      <dd className="font-mono font-semibold text-[#0A6B0A]">
                        {systemHealth.engines.docx_xlsx_parser}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>Code Runner</dt>
                      <dd className="font-mono font-semibold text-[#1D2433]">
                        {systemHealth.engines.programming_sandbox}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt>SQL Evaluator</dt>
                      <dd className="font-mono font-semibold text-[#1D2433]">
                        {systemHealth.engines.database_sandbox}
                      </dd>
                    </div>
                    {systemHealth.features?.web_development && (
                      <div className="flex items-center justify-between">
                        <dt>Web PHP Runner</dt>
                        <dd className="font-mono font-semibold text-[#1D2433]">
                          {systemHealth.engines.web_runner}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <dt>Local LLM (Ollama)</dt>
                      <dd className="font-mono font-semibold text-[#1D2433]">
                        {systemHealth.engines.ollama_ai}
                      </dd>
                    </div>
                  </dl>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <SchoolYearSelector variant="header" />
            <NotificationDropdown role={role} />

            {/* Profile Dropdown */}
            <div className="border-l border-[#E4E7EE] pl-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Open user profile menu"
                    className="flex min-h-[44px] items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8]"
                  >
                    <div className="hidden text-right sm:block">
                      <div className="truncate text-xs font-bold text-[#1D2433] max-w-[130px]">
                        {userName}
                      </div>
                      <div className="max-w-[130px] truncate text-xs font-medium text-[#667085]">
                        {ROLE_LABELS[role] ?? "User"}
                      </div>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3576] text-xs font-extrabold text-white">
                      {userName.charAt(0).toUpperCase()}
                    </div>
                    <ChevronDown
                      size={14}
                      className="text-[#667085] hidden sm:block"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="w-56 rounded-xl border border-[#E4E7EE] bg-white p-1.5 shadow-lg z-50"
                >
                  <DropdownMenuLabel className="px-2 py-1.5">
                    <div className="text-xs font-bold text-[#1D2433] truncate">
                      {userName}
                    </div>
                    <div className="truncate text-xs font-normal text-[#667085]">
                      {programSub}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-[#E4E7EE]" />
                  {role === "student" && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link
                          href="/student"
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#1D2433] hover:bg-[#F6F7FB]"
                        >
                          <LayoutDashboard
                            size={14}
                            className="text-[#2A4AA8]"
                          />
                          <span>Student Dashboard</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link
                          href="/student/results"
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#1D2433] hover:bg-[#F6F7FB]"
                        >
                          <Award size={14} className="text-[#2A4AA8]" />
                          <span>Official Results</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link
                          href="/student/tracking"
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#1D2433] hover:bg-[#F6F7FB]"
                        >
                          <ListChecks size={14} className="text-[#2A4AA8]" />
                          <span>Tracking Pipeline</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="bg-[#E4E7EE]" />
                    </>
                  )}
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#D92D20] hover:bg-[#FEE2E2] focus:bg-[#FEE2E2] cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:p-8"
        >
          {children}
        </main>

        <footer className="w-full max-w-full border-t border-[#E4E7EE] bg-white px-4 py-4 text-center text-xs text-[#667085] md:px-6">
          <span>
            © {new Date().getFullYear()} SARAS · {departmentName}
          </span>
        </footer>
      </div>
    </div>
  );
}

import DefaultSkillIcon from "@/components/saras/SkillIcon";

/** Small reusable skill-area icon chip */
export function SkillIcon({
  area,
  size = 16,
}: {
  area: string;
  size?: number;
}) {
  return <DefaultSkillIcon skill={area} size={size} />;
}
