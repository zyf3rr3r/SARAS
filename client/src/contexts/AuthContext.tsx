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

  // Restore session on mount
  useEffect(() => {
    const restoreSession = async () => {
      const storedToken = getToken();
      if (!storedToken) {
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
          setTokenState(null);
        }
      } finally {
        setIsLoading(false);
      }
    };
    restoreSession();
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const { data } = await authApi.login(email, password);
    setToken(data.access_token);
    setTokenState(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore errors on logout
    } finally {
      removeToken();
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
