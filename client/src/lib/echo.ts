import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { getToken } from "@/api/client";

declare global {
  interface Window {
    Pusher?: typeof Pusher;
  }
}

let echo: Echo<"reverb"> | null = null;

/**
 * Lazily create the shared Laravel Reverb (WebSocket) connection.
 *
 * Returns null when Reverb is not configured (no VITE_REVERB_KEY) or the user
 * is not authenticated — callers must fall back to HTTP polling in that case,
 * which keeps the app fully functional when the WebSocket server is offline.
 */
export function getEcho(): Echo<"reverb"> | null {
  if (echo) return echo;

  const key = import.meta.env.VITE_REVERB_KEY as string | undefined;
  const token = getToken();
  if (!key || !token) return null;

  window.Pusher = Pusher;

  echo = new Echo<"reverb">({
    broadcaster: "reverb",
    key,
    wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) ?? "localhost",
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 8080),
    forceTLS: ((import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? "http") === "https",
    enabledTransports: ["ws", "wss"],
    disableStats: true,
    authEndpoint: "/api/broadcasting/auth",
    auth: {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    },
  });

  return echo;
}

/** Underlying pusher-js connection state, or null when Echo is not active. */
export function connectionState(): string | null {
  if (!echo) return null;
  return (echo.connector as { pusher?: { connection: { state: string } } }).pusher?.connection.state ?? null;
}
