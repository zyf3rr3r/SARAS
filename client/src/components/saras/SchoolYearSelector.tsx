import React, { useState } from "react";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import { useAuth } from "@/contexts/AuthContext";
import { Calendar, ChevronDown, Check, Shield, Plus, SlidersHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SchoolYearManagementModal from "./SchoolYearManagementModal";

interface Props {
  className?: string;
  variant?: "header" | "card";
}

export default function SchoolYearSelector({ className = "", variant = "header" }: Props) {
  const { cycles, selectedCycle, selectCycle, isLoading } = useSchoolYear();
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"create" | "list">("create");

  const isStudent = user?.role === "student";
  const isAdmin = user?.role === "admin";

  if (variant === "card") {
    return (
      <>
        <div className={`rounded-xl border border-[#E4E7EE] bg-white p-3.5 shadow-xs ${className}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2A4AA8]/10 text-[#2A4AA8]">
                <Calendar size={16} />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Revalida School Year
                </div>
                <div className="font-bold text-sm text-[#1D2433]">
                  {selectedCycle?.school_year_label ?? "SY 2026-2027"}
                </div>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  disabled={isLoading}
                  aria-label="Select Revalida School Year"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E4E7EE] bg-[#F6F7FB] px-3 py-1.5 text-xs font-bold text-[#1D2433] hover:bg-[#EEF2F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] cursor-pointer"
                >
                  <span>Change SY</span>
                  <ChevronDown size={14} className="text-[#667085]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-xl border border-[#E4E7EE] bg-white p-1 shadow-lg z-50">
                <DropdownMenuLabel className="px-2 py-1.5 text-xs font-bold text-[#1D2433]">
                  {isStudent ? "Your Assigned School Years" : "Filter by School Year"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-[#E4E7EE]" />
                {cycles.map((c) => {
                  const isSelected = selectedCycle?.id === c.id;
                  return (
                    <DropdownMenuItem
                      key={c.id}
                      onClick={() => selectCycle(c)}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer hover:bg-[#F6F7FB]"
                    >
                      <div className="flex items-center gap-2">
                        <span className={isSelected ? "font-bold text-[#2A4AA8]" : "text-[#1D2433]"}>
                          {c.school_year_label}
                        </span>
                        {c.is_active && (
                          <span className="rounded bg-[#BFF5D9] px-1.5 py-0.2 text-[10px] font-bold text-[#0A6B0A]">
                            Current
                          </span>
                        )}
                      </div>
                      {isSelected && <Check size={14} className="text-[#2A4AA8]" />}
                    </DropdownMenuItem>
                  );
                })}

                {isAdmin && (
                  <>
                    <DropdownMenuSeparator className="bg-[#E4E7EE]" />
                    <DropdownMenuItem
                      onClick={() => {
                        setModalTab("create");
                        setModalOpen(true);
                      }}
                      className="flex min-h-[44px] items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold text-[#2A4AA8] cursor-pointer hover:bg-[#2A4AA8]/10"
                    >
                      <Plus size={14} />
                      <span>Add New School Year</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setModalTab("list");
                        setModalOpen(true);
                      }}
                      className="flex min-h-[44px] items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#64748B] cursor-pointer hover:bg-[#F6F7FB]"
                    >
                      <SlidersHorizontal size={14} />
                      <span>Manage All School Years</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <SchoolYearManagementModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          initialTab={modalTab}
        />
      </>
    );
  }

  // Header compact variant
  return (
    <>
      <div className={`relative inline-block min-w-0 ${className}`}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              disabled={isLoading}
              aria-label="Select Revalida School Year"
              title={selectedCycle?.school_year_label}
              className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-[#E4E7EE] bg-white px-2 py-1.5 text-xs font-bold text-[#1D2433] shadow-2xs hover:bg-[#F8FAFC] hover:border-[#2A4AA8]/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A4AA8] cursor-pointer sm:gap-2 sm:px-3"
            >
              <Calendar size={14} className="text-[#2A4AA8] shrink-0" />
              <span className="max-w-[110px] truncate max-[370px]:sr-only xl:max-w-none">
                {selectedCycle?.school_year_label ?? "SY 2026-2027"}
              </span>
              {selectedCycle?.is_active && (
                <span className="hidden lg:inline-block rounded bg-[#BFF5D9] px-1.5 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                  Active
                </span>
              )}
              <ChevronDown size={13} className="text-[#667085] shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={6} className="w-60 rounded-xl border border-[#E4E7EE] bg-white p-1.5 shadow-xl z-50">
            <DropdownMenuLabel className="px-2 py-1 text-xs font-bold text-[#1D2433]">
              School Year
            </DropdownMenuLabel>
            <div className="px-2 pb-1.5 text-[11px] text-[#667085]">
              {isStudent
                ? "Switch between your assigned school years."
                : "Filter records by school year."}
            </div>
            <DropdownMenuSeparator className="bg-[#E4E7EE]" />
            {cycles.map((c) => {
              const isSelected = selectedCycle?.id === c.id;
              return (
                <DropdownMenuItem
                  key={c.id}
                  onClick={() => selectCycle(c)}
                  className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                    isSelected ? "bg-[#2A4AA8]/10 text-[#2A4AA8] font-bold" : "text-[#1D2433] hover:bg-[#F6F7FB]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span>{c.school_year_label}</span>
                    {c.is_active ? (
                      <span className="rounded bg-[#BFF5D9] px-1.5 py-0.2 text-[10px] font-bold text-[#0A6B0A]">
                        Active
                      </span>
                    ) : (
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.2 text-[10px] font-bold text-[#64748B]">
                        Archived
                      </span>
                    )}
                  </div>
                  {isSelected && <Check size={14} className="text-[#2A4AA8]" />}
                </DropdownMenuItem>
              );
            })}

            {isAdmin && (
              <>
                <DropdownMenuSeparator className="bg-[#E4E7EE]" />
                <DropdownMenuItem
                  onClick={() => {
                    setModalTab("create");
                    setModalOpen(true);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold text-[#2A4AA8] cursor-pointer hover:bg-[#2A4AA8]/10"
                >
                  <Plus size={14} />
                  <span>Add New School Year</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setModalTab("list");
                    setModalOpen(true);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#64748B] cursor-pointer hover:bg-[#F6F7FB]"
                >
                  <SlidersHorizontal size={14} />
                  <span>Manage All School Years</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <SchoolYearManagementModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        initialTab={modalTab}
      />
    </>
  );
}
