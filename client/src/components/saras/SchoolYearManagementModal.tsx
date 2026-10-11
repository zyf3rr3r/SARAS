import React, { useState } from "react";
import { useSchoolYear } from "@/contexts/SchoolYearContext";
import { RevalidaCycle } from "@/api/services";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Calendar,
  Plus,
  Check,
  Archive,
  Trash2,
  Loader2,
  Clock,
  Sparkles,
  Layers,
} from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "create" | "list";
}

export default function SchoolYearManagementModal({
  open,
  onOpenChange,
  initialTab = "create",
}: Props) {
  const { cycles, selectedCycle, selectCycle, createCycle, updateCycle, deleteCycle } = useSchoolYear();
  const [activeTab, setActiveTab] = useState<"create" | "list">(initialTab);

  // Compute a default next SY label
  const computeNextLabel = () => {
    const currentYear = new Date().getFullYear();
    return `SY ${currentYear + 1}-${currentYear + 2}`;
  };

  const [form, setForm] = useState({
    school_year_label: computeNextLabel(),
    start_date: `${new Date().getFullYear() + 1}-08-01`,
    end_date: `${new Date().getFullYear() + 2}-05-31`,
    description: "Academic Year Revalida assessment cycle for CCIS students.",
    is_active: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.school_year_label.trim()) {
      toast.error("Please enter a School Year label (e.g. SY 2027-2028).");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCycle({
        school_year_label: form.school_year_label.trim(),
        start_date: form.start_date || undefined,
        end_date: form.end_date || undefined,
        status: form.is_active ? "active" : "inactive",
        is_active: form.is_active,
        description: form.description.trim() || undefined,
      });

      toast.success(`School Year "${created.school_year_label}" created successfully.`);
      setActiveTab("list");
      // Reset form for future additions
      const nextYear = new Date().getFullYear() + 2;
      setForm({
        school_year_label: `SY ${nextYear}-${nextYear + 1}`,
        start_date: `${nextYear}-08-01`,
        end_date: `${nextYear + 1}-05-31`,
        description: "Academic Year Revalida assessment cycle for CCIS students.",
        is_active: false,
      });
    } catch (err: any) {
      const errData = err?.response?.data;
      let msg = errData?.message;
      if (!msg && typeof errData === "object") {
        msg = Object.values(errData).flat().join(" ");
      }
      toast.error(msg || "Failed to create Revalida School Year.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetActive = async (cycle: RevalidaCycle) => {
    setActionLoadingId(cycle.id);
    try {
      await updateCycle(cycle.id, { is_active: true, status: "active" });
      await selectCycle(cycle);
      toast.success(`"${cycle.school_year_label}" is now the active School Year.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update active School Year.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleArchive = async (cycle: RevalidaCycle) => {
    setActionLoadingId(cycle.id);
    try {
      await updateCycle(cycle.id, { is_active: false, status: "archived" });
      toast.success(`"${cycle.school_year_label}" has been archived.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to archive School Year.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (cycle: RevalidaCycle) => {
    if (cycle.is_active) {
      toast.error("Cannot delete the currently active School Year. Set another year as active first.");
      return;
    }

    if (!confirm(`Are you sure you want to delete "${cycle.school_year_label}"? This action cannot be undone.`)) {
      return;
    }

    setActionLoadingId(cycle.id);
    try {
      await deleteCycle(cycle.id);
      toast.success(`"${cycle.school_year_label}" was deleted.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete School Year.");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-2xl border border-[#E4E7EE] bg-white p-6 shadow-2xl">
        <DialogHeader className="space-y-1.5 pb-2 border-b border-[#E4E7EE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2A4AA8]/10 text-[#2A4AA8]">
              <Calendar size={20} />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-[#1D2433]">
                Revalida School Year Cycles
              </DialogTitle>
              <DialogDescription className="text-xs text-[#64748B]">
                Manage institutional academic cohorts and assessment filtering.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Tab Switcher */}
        <div className="mt-3 flex rounded-xl bg-[#F6F7FB] p-1 border border-[#E4E7EE]">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "create"
                ? "bg-white text-[#2A4AA8] shadow-xs"
                : "text-[#64748B] hover:text-[#1D2433]"
            }`}
          >
            <Plus size={14} />
            <span>Create New School Year</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("list")}
            className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === "list"
                ? "bg-white text-[#2A4AA8] shadow-xs"
                : "text-[#64748B] hover:text-[#1D2433]"
            }`}
          >
            <Layers size={14} />
            <span>All Cycles ({cycles.length})</span>
          </button>
        </div>

        {/* Create Tab */}
        {activeTab === "create" && (
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="sy-label"
                className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                School Year Label *
              </label>
              <input
                id="sy-label"
                type="text"
                required
                value={form.school_year_label}
                onChange={(e) => setForm({ ...form, school_year_label: e.target.value })}
                placeholder="e.g. SY 2027-2028"
                className="w-full min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-all"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Official designation displayed on examination rosters, dashboards, and PDF score reports.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sy-start"
                  className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5"
                >
                  Start Date
                </label>
                <div className="relative">
                  <input
                    id="sy-start"
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sy-end"
                  className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5"
                >
                  End Date
                </label>
                <div className="relative">
                  <input
                    id="sy-end"
                    type="date"
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs font-medium text-[#1D2433] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-all"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="sy-desc"
                className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5"
              >
                Description / Notes (Optional)
              </label>
              <textarea
                id="sy-desc"
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Institutional notes regarding this Revalida batch..."
                className="w-full rounded-xl border border-[#E4E7EE] bg-white px-3.5 py-2 text-xs text-[#1D2433] placeholder:text-[#94A3B8] focus:border-[#2A4AA8] focus:outline-none focus:ring-2 focus:ring-[#2A4AA8]/20 transition-all"
              />
            </div>

            {/* Set Active Checkbox */}
            <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#2A4AA8] focus:ring-[#2A4AA8]"
                />
                <div className="text-xs">
                  <span className="font-bold text-[#1D2433]">
                    Set as active Revalida School Year immediately
                  </span>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    When enabled, this becomes the default cohort across all student portals and proctor monitoring dashboards.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4E7EE]">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2A4AA8] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1E3576] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} />
                    <span>Create School Year</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Cycles List Tab */}
        {activeTab === "list" && (
          <div className="mt-4 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {cycles.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748B]">
                No School Year cycles found.
              </div>
            ) : (
              cycles.map((c) => {
                const isSelected = selectedCycle?.id === c.id;
                const isProcessing = actionLoadingId === c.id;

                return (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      c.is_active
                        ? "border-[#10B981]/40 bg-[#F0FDF4]"
                        : "border-[#E4E7EE] bg-white hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#1D2433]">
                          {c.school_year_label}
                        </span>
                        {c.is_active ? (
                          <span className="rounded bg-[#BFF5D9] px-2 py-0.5 text-[10px] font-bold text-[#0A6B0A]">
                            Current Active
                          </span>
                        ) : c.status === "archived" ? (
                          <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#64748B]">
                            Archived
                          </span>
                        ) : (
                          <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                            Inactive
                          </span>
                        )}
                        {isSelected && (
                          <span className="rounded bg-[#2A4AA8]/10 px-2 py-0.5 text-[10px] font-bold text-[#2A4AA8]">
                            Selected View
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#64748B] mt-1 flex-wrap">
                        {c.start_date && (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={11} />
                            {new Date(c.start_date).toLocaleDateString(undefined, {
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            to{" "}
                            {c.end_date
                              ? new Date(c.end_date).toLocaleDateString(undefined, {
                                  month: "short",
                                  year: "numeric",
                                })
                              : "Present"}
                          </span>
                        )}
                        {c.description && <span className="truncate max-w-xs">{c.description}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!c.is_active && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleSetActive(c)}
                          className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#0A6B0A]/30 bg-[#0A6B0A]/10 px-2.5 py-1.5 text-xs font-bold text-[#0A6B0A] hover:bg-[#0A6B0A] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                          title="Set as Current Active Cycle"
                        >
                          {isProcessing ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Check size={13} />
                          )}
                          <span className="hidden sm:inline">Set Active</span>
                        </button>
                      )}

                      {c.is_active ? null : c.status !== "archived" ? (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleArchive(c)}
                          className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#E4E7EE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer disabled:opacity-50"
                          title="Archive this School Year"
                        >
                          <Archive size={13} />
                          <span className="hidden sm:inline">Archive</span>
                        </button>
                      ) : null}

                      {!c.is_active && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleDelete(c)}
                          aria-label={`Delete ${c.school_year_label}`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer disabled:opacity-50"
                          title="Delete School Year"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
