/**
 * Driver PWA session store (Sprint A).
 *
 * Why a store separate from the dispatcher `useAuthStore`:
 *   - The dispatcher store persists the ACCESS token to localStorage. If the
 *     driver flow reused it, a cold app reopen would rehydrate a token and skip
 *     the PIN — defeating the whole point. Here we persist ONLY the refresh
 *     token + deviceId + driver identity. The access token lives in memory and
 *     is lost on reload, so every cold open must PIN-unlock to mint a fresh one.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface DriverInfo {
  driverId: string;
  displayName: string;
}

interface DriverSessionState {
  /** Stable per-installed-PWA id (persisted). */
  deviceId: string;
  /** Persisted: lets us offer PIN-unlock on cold open. */
  refreshToken: string | null;
  /** Persisted: who this device belongs to. */
  driver: DriverInfo | null;
  /** In-memory ONLY (never persisted) — forces PIN-unlock each cold open. */
  accessToken: string | null;

  /** Magic-link exchanged, before a PIN exists yet. */
  setBootstrap: (p: { accessToken: string; driver: DriverInfo }) => void;
  /** PIN set → full persistent session. */
  setEnrolled: (p: { accessToken: string; refreshToken: string; driver: DriverInfo }) => void;
  /** PIN-unlock on a later open → new tokens, same device. */
  setUnlocked: (p: { accessToken: string; refreshToken: string }) => void;
  /** Drop the in-memory access token (e.g. on a 401), keep enrolment. */
  lock: () => void;
  /** Full sign-out — keeps deviceId so re-enrol maps to the same device row. */
  clearAll: () => void;
}

function newDeviceId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

export const useDriverSession = create<DriverSessionState>()(
  persist(
    (set) => ({
      deviceId: newDeviceId(),
      refreshToken: null,
      driver: null,
      accessToken: null,
      setBootstrap: ({ accessToken, driver }) => set({ accessToken, driver }),
      setEnrolled: ({ accessToken, refreshToken, driver }) =>
        set({ accessToken, refreshToken, driver }),
      setUnlocked: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      lock: () => set({ accessToken: null }),
      clearAll: () => set({ accessToken: null, refreshToken: null, driver: null }),
    }),
    {
      name: 'dspops-driver-session',
      // Deliberately NOT persisting accessToken.
      partialize: (s) => ({ deviceId: s.deviceId, refreshToken: s.refreshToken, driver: s.driver }),
    },
  ),
);
