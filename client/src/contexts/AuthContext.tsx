/**
 * SARAS Auth Context
 * Manages server-authenticated JWT sessions, canonical role normalization,
 * and server-computed effective capabilities.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authApi, type EffectiveCapabilities, type User } from "../api/services";
import { getToken, setToken, removeToken } from "../api/client";
import { toast } from "sonner";

export type BooleanCapabilityKey = Exclude<keyof EffectiveCapabilities, "canonical_role">;

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  hasRole: (role: string | string[]) => boolean;
  can: (capability: BooleanCapabilityKey) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function normalizeRoleAlias(role: string): string {
  if (role === "faculty") return "proctor";
  if (role === "edp") return "admin";
  return role;
}

export function resolveEffectiveCapability(
  user: User | null,
  capability: BooleanCapabilityKey
): boolean {
  if (!user) return false;
  if (user.capabilities && typeof user.capabilities[capability] === "boolean") {
    return user.capabilities[capability];
  }
  // Fail-closed defaults if capabilities have not yet hydrated
  if (
    capability === "can_manage_users" ||
    capability === "can_manage_exams" ||
    capability === "can_manage_rosters" ||
    capability === "can_manage_proctors" ||
    capability === "can_manage_technical_config"
  ) {
    return user.role === "admin" || user.role === "edp";
  }
  if (
    capability === "can_edit_rubrics" ||
    capability === "can_approve_rubrics" ||
    capability === "can_modify_scores" ||
    capability === "can_validate_scores" ||
    capability === "can_release_results"
  ) {
    return user.role === "proctor" || user.role === "faculty";
  }
  if (capability === "can_view_audit_logs") {
    return ["admin", "edp", "dean", "program_chair"].includes(user.role);
  }
  if (capability === "can_monitor_sessions" || capability === "can_run_pipeline") {
    return ["admin", "edp", "proctor", "faculty"].includes(user.role);
  }
  if (capability === "can_view_analytics" || capability === "can_review_assessments") {
    return ["admin", "edp", "proctor", "faculty", "dean", "program_chair"].includes(user.role);
  }
  return false;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(getToken());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const onSessionReplaced = () => {
      setTokenState(null);
      setUser(null);
      toast.error("This account was signed in elsewhere. Sign in again to continue.");
    };
    window.addEventListener("saras:session-replaced", onSessionReplaced);
    return () => window.removeEventListener("saras:session-replaced", onSessionReplaced);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      const storedToken = getToken();
      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      // Clear any stale legacy demo tokens instead of authenticating locally
      if (storedToken.startsWith("demo-token-")) {
        removeToken();
        localStorage.removeItem("saras_user");
        setTokenState(null);
        setUser(null);
        setIsLoading(false);
        return;
      }

      try {
        const { data } = await authApi.me();
        setUser(data);
        setTokenState(storedToken);
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          removeToken();
          localStorage.removeItem("saras_user");
          setTokenState(null);
          setUser(null);
        }
      } finally {
        setIsLoading(false);
      }
    };
    restoreSession();
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    const normalizedIdentifier = identifier.trim();
    const { data } = await authApi.login(normalizedIdentifier, password);
    setToken(data.access_token);
    setTokenState(data.access_token);
    setUser(data.user);
    localStorage.setItem("saras_user", JSON.stringify(data.user));
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session state even if the remote token already expired
    } finally {
      removeToken();
      localStorage.removeItem("saras_user");
      setTokenState(null);
      setUser(null);
    }
  }, []);

  const hasRole = useCallback(
    (role: string | string[]) => {
      if (!user) return false;
      const roles = Array.isArray(role) ? role : [role];
      const normalizedUserRole = normalizeRoleAlias(user.role);
      const normalizedAllowed = roles.map(normalizeRoleAlias);
      return roles.includes(user.role) || normalizedAllowed.includes(normalizedUserRole);
    },
    [user],
  );

  const can = useCallback(
    (capability: BooleanCapabilityKey): boolean =>
      resolveEffectiveCapability(user, capability),
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        hasRole,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
