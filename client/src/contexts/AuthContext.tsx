/**
 * SARAS Auth Context
 *
 * Provides authentication state and actions to the entire React app.
 * Handles JWT token storage, user info, and role-based access.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi, User } from '../api/services';
import { getToken, setToken, removeToken } from '../api/client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  hasRole: (role: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(getToken());
  const [isLoading, setIsLoading] = useState(true);

  // Demo users for panel reviewers and offline prototype testing
  const DEMO_ACCOUNTS: Record<string, { user: User; passwords: string[] }> = {
    "student@smccnasipit.edu.ph": {
      user: { id: 1, name: "Frenzel RG T. Ferrer", email: "student@smccnasipit.edu.ph", role: "student" },
      passwords: ["student123", "Student@123"],
    },
    "proctor@smccnasipit.edu.ph": {
      user: { id: 2, name: "Prof. Rowena Dela Cruz (Proctor)", email: "proctor@smccnasipit.edu.ph", role: "faculty" },
      passwords: ["proctor123", "Proctor@123", "faculty123"],
    },
    "faculty@smccnasipit.edu.ph": {
      user: { id: 2, name: "Prof. Rowena Dela Cruz (Proctor)", email: "faculty@smccnasipit.edu.ph", role: "faculty" },
      passwords: ["faculty123", "Faculty@123", "proctor123"],
    },
    "admin@smccnasipit.edu.ph": {
      user: { id: 3, name: "SARAS Administrator", email: "admin@smccnasipit.edu.ph", role: "admin" },
      passwords: ["admin123", "Admin@123"],
    },
    "fferrer@smccnasipit.edu.ph": {
      user: { id: 1, name: "Frenzel RG T. Ferrer", email: "fferrer@smccnasipit.edu.ph", role: "student" },
      passwords: ["student123", "Student@123"],
    },
    "rdelacruz@smccnasipit.edu.ph": {
      user: { id: 2, name: "Prof. Rowena Dela Cruz", email: "rdelacruz@smccnasipit.edu.ph", role: "faculty" },
      passwords: ["faculty123", "Faculty@123"],
    },
  };

  // Restore session on mount
  useEffect(() => {
    const restoreSession = async () => {
      const storedToken = getToken();
      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      if (storedToken.startsWith("demo-token-")) {
        const cachedUser = localStorage.getItem("saras_user");
        if (cachedUser) {
          try {
            setUser(JSON.parse(cachedUser));
          } catch {
            // ignore JSON parse error
          }
        }
        setIsLoading(false);
        return;
      }

      try {
        const { data } = await authApi.me();
        setUser(data);
        setTokenState(storedToken);
      } catch (err: unknown) {
        // Only clear the token on a definitive 401 Unauthorized.
        // Ignore network errors, timeouts, and 5xx so a slow php artisan serve
        // does not log the user out on every page reload.
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          removeToken();
          localStorage.removeItem("saras_user");
          setTokenState(null);
        }
      } finally {
        setIsLoading(false);
      }
    };
    restoreSession();
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const normalizedEmail = email.trim().toLowerCase();
    const demo = DEMO_ACCOUNTS[normalizedEmail];

    try {
      const { data } = await authApi.login(email, password);
      setToken(data.access_token);
      setTokenState(data.access_token);
      setUser(data.user);
      localStorage.setItem("saras_user", JSON.stringify(data.user));
      return data.user;
    } catch (err: unknown) {
      // If live backend API is unreachable or returns error, check if this is a demo account
      if (demo && demo.passwords.includes(password)) {
        const demoToken = `demo-token-${demo.user.role}-${Date.now()}`;
        setToken(demoToken);
        setTokenState(demoToken);
        setUser(demo.user);
        localStorage.setItem("saras_user", JSON.stringify(demo.user));
        return demo.user;
      }
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore errors on logout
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
      return roles.includes(user.role);
    },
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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
