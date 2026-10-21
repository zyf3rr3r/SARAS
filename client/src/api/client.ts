/**
 * SARAS API Client
 *
 * Axios instance configured with:
 *  - Base URL from environment variable
 *  - JWT token injection via request interceptor
 *  - Automatic token refresh on 401 responses
 *  - Error normalization
 */

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

// Use relative /api in development so Vite proxy forwards to Laravel (avoids CORS).
// In production, VITE_API_URL should be set to the full backend URL.
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'saras_token';
const REFRESH_TOKEN_KEY = 'saras_refresh_token';
const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
];

// ── Token helpers ─────────────────────────────────────────────────────────
export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token);
export const removeToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

const endReplacedSession = (): void => {
  removeToken();
  removeAssessmentSessionToken();
  localStorage.removeItem('saras_user');
  window.dispatchEvent(new Event('saras:session-replaced'));
};

// ── Axios instance ─────────────────────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 10000,
});

const ASSESSMENT_SESSION_KEY = 'saras_assessment_session_token';
export const getAssessmentSessionToken = (): string | null =>
  sessionStorage.getItem(ASSESSMENT_SESSION_KEY) || localStorage.getItem(ASSESSMENT_SESSION_KEY);
export const setAssessmentSessionToken = (token: string): void => {
  sessionStorage.setItem(ASSESSMENT_SESSION_KEY, token);
};
export const removeAssessmentSessionToken = (): void => {
  sessionStorage.removeItem(ASSESSMENT_SESSION_KEY);
  localStorage.removeItem(ASSESSMENT_SESSION_KEY);
};

// ── Request interceptor: inject JWT & Assessment Session Token ───────────────
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getToken();
    if (token && !token.startsWith('demo-token-')) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const sessionToken = getAssessmentSessionToken();
    if (sessionToken) {
      config.headers['X-Assessment-Session-Token'] = sessionToken;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response interceptor: handle 401 ─────────────────────────────────────
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: unknown) => void; reject: (e: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const requestUrl = originalRequest?.url ?? '';
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some(
      (path) => requestUrl === path || requestUrl.startsWith(`${path}/`),
    );
    const storedToken = getToken();
    const sessionReplaced = (error.response?.data as { code?: string } | undefined)?.code === 'SESSION_REPLACED';

    if (sessionReplaced) {
      if (storedToken && originalRequest?.headers?.Authorization === `Bearer ${storedToken}`) {
        endReplacedSession();
      }
      return Promise.reject(error);
    }

    // Never refresh public auth calls or the refresh call itself. Intercepting
    // /auth/refresh's own 401 would queue it behind itself and deadlock every
    // subsequent request (including login) at "Signing in...".
    if (
      error.response?.status === 401 &&
      storedToken &&
      !storedToken.startsWith('demo-token-') &&
      !originalRequest._retry &&
      !isPublicAuthRequest &&
      requestUrl !== '/auth/refresh'
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Use bare axios so a failed refresh is not processed by this
        // interceptor again.
        const { data } = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${storedToken}`,
            },
            timeout: 10000,
          },
        );
        if (getToken() !== storedToken) {
          throw new Error('The active login changed while the token was refreshing.');
        }
        setToken(data.access_token);
        processQueue(null, data.access_token);
        originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (getToken() !== storedToken) {
          return Promise.reject(refreshError);
        }
        if ((refreshError as AxiosError<{ code?: string }>).response?.data?.code === 'SESSION_REPLACED') {
          endReplacedSession();
        } else {
          removeToken();
          if (window.location.pathname !== '/') {
            window.location.href = '/';
          }
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;
