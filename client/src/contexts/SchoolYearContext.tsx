import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { revalidaApi, RevalidaCycle } from "@/api/services";
import { useAuth } from "./AuthContext";
import { toast } from "sonner";

interface SchoolYearContextType {
  cycles: RevalidaCycle[];
  selectedCycle: RevalidaCycle | null;
  isLoading: boolean;
  selectCycle: (cycle: RevalidaCycle) => Promise<boolean>;
  refreshCycles: () => Promise<void>;
  createCycle: (data: Partial<RevalidaCycle>) => Promise<RevalidaCycle>;
  updateCycle: (id: number, data: Partial<RevalidaCycle>) => Promise<RevalidaCycle>;
  deleteCycle: (id: number) => Promise<void>;
}

const SchoolYearContext = createContext<SchoolYearContextType | undefined>(undefined);

const STORAGE_KEY = "saras_selected_sy_id";

// Fallback cycles for offline demo and initial hydration
const DEFAULT_CYCLES: RevalidaCycle[] = [
  {
    id: 3,
    school_year_label: "SY 2026-2027",
    start_date: "2026-08-01",
    end_date: "2027-05-31",
    status: "active",
    is_active: true,
    description: "Current Active Academic Year 2026-2027 Revalida assessment cycle.",
  },
  {
    id: 2,
    school_year_label: "SY 2025-2026",
    start_date: "2025-08-01",
    end_date: "2026-05-31",
    status: "archived",
    is_active: false,
    description: "Historical Academic Year 2025-2026 Revalida assessment cycle.",
  },
  {
    id: 1,
    school_year_label: "SY 2024-2025",
    start_date: "2024-08-01",
    end_date: "2025-05-31",
    status: "archived",
    is_active: false,
    description: "Historical Academic Year 2024-2025 Revalida assessment cycle.",
  },
];

export const SchoolYearProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [cycles, setCycles] = useState<RevalidaCycle[]>(DEFAULT_CYCLES);
  const [selectedCycle, setSelectedCycleState] = useState<RevalidaCycle | null>(DEFAULT_CYCLES[0]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchCycles = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const res = await (user?.role === "student" ? revalidaApi.myCycles() : revalidaApi.list());
      const cycleList = Array.isArray(res.data) && res.data.length > 0 ? res.data : DEFAULT_CYCLES;
      setCycles(cycleList);

      const savedId = localStorage.getItem(STORAGE_KEY);
      let matched = savedId ? cycleList.find((c) => String(c.id) === String(savedId)) : null;

      if (!matched) {
        matched = cycleList.find((c) => c.is_active) ?? cycleList[0];
      }

      setSelectedCycleState(matched);
      if (matched) {
        localStorage.setItem(STORAGE_KEY, String(matched.id));
      }
    } catch {
      toast.error("School years could not be refreshed. Showing the saved cycles; try again when connected.");
      setCycles(DEFAULT_CYCLES);
      setSelectedCycleState(DEFAULT_CYCLES[0]);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    fetchCycles();
  }, [fetchCycles]);

  const selectCycle = useCallback(
    async (cycle: RevalidaCycle): Promise<boolean> => {
      // If student, validate authorization on the backend
      if (user?.role === "student") {
        try {
          const res = await revalidaApi.checkAccess({ cycle_id: cycle.id });
          if (!res.data.authorized) {
            toast.error(
              res.data.message ||
                "You are not assigned to the selected Revalida School Year. Please choose your assigned School Year or contact your Proctor/Administrator."
            );
            return false;
          }
        } catch (err: any) {
          const errMsg =
            err?.response?.data?.message ||
            "You are not assigned to the selected Revalida School Year. Please choose your assigned School Year or contact your Proctor/Administrator.";
          toast.error(errMsg);
          return false;
        }
      }

      setSelectedCycleState(cycle);
      localStorage.setItem(STORAGE_KEY, String(cycle.id));
      toast.success(`Active Revalida cycle: ${cycle.school_year_label}`);
      return true;
    },
    [user?.role]
  );

  const createCycle = useCallback(
    async (data: Partial<RevalidaCycle>): Promise<RevalidaCycle> => {
      const res = await revalidaApi.create(data);
      const newCycle = res.data;
      await fetchCycles();
      if (newCycle.is_active || data.is_active) {
        setSelectedCycleState(newCycle);
        localStorage.setItem(STORAGE_KEY, String(newCycle.id));
      }
      return newCycle;
    },
    [fetchCycles]
  );

  const updateCycle = useCallback(
    async (id: number, data: Partial<RevalidaCycle>): Promise<RevalidaCycle> => {
      const res = await revalidaApi.update(id, data);
      const updatedCycle = res.data;
      await fetchCycles();
      if (selectedCycle?.id === id) {
        setSelectedCycleState(updatedCycle);
      }
      return updatedCycle;
    },
    [fetchCycles, selectedCycle]
  );

  const deleteCycle = useCallback(
    async (id: number): Promise<void> => {
      await revalidaApi.delete(id);
      await fetchCycles();
    },
    [fetchCycles]
  );

  return (
    <SchoolYearContext.Provider
      value={{
        cycles,
        selectedCycle,
        isLoading,
        selectCycle,
        refreshCycles: fetchCycles,
        createCycle,
        updateCycle,
        deleteCycle,
      }}
    >
      {children}
    </SchoolYearContext.Provider>
  );
};

export const useSchoolYear = (): SchoolYearContextType => {
  const context = useContext(SchoolYearContext);
  if (!context) {
    throw new Error("useSchoolYear must be used within a SchoolYearProvider");
  }
  return context;
};
