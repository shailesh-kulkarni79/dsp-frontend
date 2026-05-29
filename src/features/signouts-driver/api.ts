/**
 * Driver-mobile sign-out API client.
 *
 * Two distinct stages:
 *  (1) Exchange the magic-link token from the URL for an access JWT (public, unauthenticated).
 *  (2) Use that JWT (via the shared apiClient interceptor) for all subsequent sign-out calls.
 *
 * We deliberately do NOT use the central apiClient for /exchange — it would
 * try to attach the dispatcher's stale Bearer token from localStorage when the
 * driver opens the link on their own phone. Keep that one call clean.
 *
 * IMPORTANT — single-use token semantics.
 *
 * The backend marks the token `usedAt` on the first successful exchange, so a
 * SECOND exchange of the same raw token returns 401 "already used". Two
 * scenarios where the page would otherwise hit that 401:
 *   (a) React StrictMode in dev double-invokes the mount effect.
 *   (b) The user refreshes the page after a successful exchange.
 *
 * We address (a) with a module-level in-flight + result cache keyed by the
 * raw token, so the second concurrent call returns the same promise / cached
 * response without re-hitting the wire. (b) is genuinely a fresh page load —
 * module cache is empty — and the user must ask the dispatcher for a new
 * link. The page surfaces the backend's detailed reason ("already used", "expired",
 * "revoked") instead of the generic axios message.
 */
import axios, { AxiosError } from 'axios';
import { apiClient } from '@/lib/api/client';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export interface ExchangeResp {
  accessToken: string;
  driver: { id: string; name: string };
  operationDate: string;
}

/** Module-level caches survive React re-renders but NOT page reloads. */
const inflight = new Map<string, Promise<ExchangeResp>>();
const resolved = new Map<string, ExchangeResp>();

/**
 * Persistent cache — survives refresh, back/forward, and navigation away/back
 * within the same incognito session. Tokens are single-use server-side, so we
 * MUST remember the access token we got the first time and reuse it; otherwise
 * any refresh of the driver page burns the magic link into 401-already-used.
 *
 * sessionStorage is scoped to the browser tab + origin and cleared when the
 * tab closes, which matches the magic-link's intended lifetime.
 */
const STORAGE_PREFIX = 'dspops-driver-link-exchanged:';
function sessionRead(token: string): ExchangeResp | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + token);
    if (!raw) return null;
    return JSON.parse(raw) as ExchangeResp;
  } catch {
    return null;
  }
}
function sessionWrite(token: string, value: ExchangeResp): void {
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + token, JSON.stringify(value));
  } catch {
    // sessionStorage can throw in private modes / quota; the in-memory caches
    // still help within the same page load.
  }
}

function extractDetail(err: unknown): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as { detail?: string; title?: string } | undefined;
    if (data?.detail) return data.detail;
    if (data?.title) return data.title;
    if (err.response?.status === 401) {
      return 'This magic link is no longer valid. Ask your dispatcher to issue a new one.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Unknown error.';
}

export async function exchangeToken(token: string): Promise<ExchangeResp> {
  // Fast path 1 — in-memory cache (same page load, React re-render).
  const cached = resolved.get(token);
  if (cached) return cached;

  // Fast path 2 — sessionStorage cache (refresh / back-forward in same tab).
  const persisted = sessionRead(token);
  if (persisted) {
    resolved.set(token, persisted);
    return persisted;
  }

  // Fast path 3 — concurrent in-flight call (StrictMode double-invoke).
  const existing = inflight.get(token);
  if (existing) return existing;

  const p = (async () => {
    try {
      const { data } = await axios.post<ExchangeResp>(`${baseURL}/auth/driver-link/exchange`, { token });
      resolved.set(token, data);
      sessionWrite(token, data);
      return data;
    } catch (err) {
      // Drop the inflight entry so a manual retry could attempt again (the
      // backend will likely still say "used"/"expired", but we won't lie about
      // the cache state).
      inflight.delete(token);
      const e = new Error(extractDetail(err)) as Error & { status?: number };
      if (err instanceof AxiosError && err.response?.status) e.status = err.response.status;
      throw e;
    }
  })();
  inflight.set(token, p);
  return p;
}

// ---------- Sign-out lifecycle (authenticated as the driver) ----------

export interface SignoutDto {
  signoutId: string | number;
  driverId: string | number;
  stationId: string | number;
  operationDate: string;
  primaryVehicleId: string | number | null;
  status: 'DRAFT' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'REOPENED';
  signatureUrl: string | null;
  driverInitials: string | null;
  howWasYourDay: 'GOOD' | 'NEUTRAL' | 'BAD' | null;
  freeNotes: string | null;
  rejectionReason: string | null;
  driver: { driverId: string | number; displayName: string | null; firstName: string; lastName: string };
  station: { stationId: string | number; stationCode: string; stationName: string | null };
  primaryVehicle: { vehicleId: string | number; vehicleCode: string } | null;
  assets: Array<{
    signoutAssetId: string | number;
    assetType: AssetType;
    assetRef: string | null;
    status: AssetStatus;
    quantity: number;
    notes: string | null;
  }>;
  checks: Array<{
    signoutCheckId: string | number;
    checkCode: CheckCode;
    passed: boolean;
    notes: string | null;
    attestedVia: 'DRIVER_SELF' | 'AMAZON_API' | 'DISPATCHER_OVERRIDE';
  }>;
  incidents: Array<{
    signoutIncidentId: string | number;
    incidentType: IncidentType;
    occurred: boolean;
    description: string | null;
    photoUrls: string[];
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | null;
  }>;
}

export type AssetType = 'PHONE' | 'BATTERY_PACK' | 'KEYS' | 'DOLLY' | 'BIN' | 'PACKAGES';
export type AssetStatus = 'RETURNED' | 'MISSING' | 'DAMAGED' | 'NOT_ISSUED';
export type CheckCode =
  | 'DVIC_COMPLETE'
  | 'FLEX_LOGOUT'
  | 'MENTOR_LOGOUT'
  | 'BELONGINGS_CLEARED'
  | 'RESCUE_PERFORMED'
  | 'PACKAGES_RETURNED';
export type IncidentType =
  | 'VAN_DAMAGE_OR_STUCK'
  | 'THIRD_PARTY_PROPERTY'
  | 'DRIVER_INJURY'
  | 'VAN_ISSUE';

export async function getOrCreateDraft(): Promise<SignoutDto> {
  const { data } = await apiClient.post('/signouts/draft', {});
  return data;
}

export async function getSignout(id: string | number): Promise<SignoutDto> {
  const { data } = await apiClient.get(`/signouts/${id}`);
  return data;
}

export async function patchHeader(id: string | number, body: {
  howWasYourDay?: 'GOOD' | 'NEUTRAL' | 'BAD';
  freeNotes?: string;
  signatureUrl?: string;
  driverInitials?: string;
  gpsLat?: number;
  gpsLng?: number;
  deviceMeta?: Record<string, unknown>;
}): Promise<SignoutDto> {
  const { data } = await apiClient.patch(`/signouts/${id}`, body);
  return data;
}

export async function putAssets(id: string | number, rows: Array<{
  assetType: AssetType;
  assetRef?: string;
  status: AssetStatus;
  quantity?: number;
  notes?: string;
}>): Promise<SignoutDto> {
  const { data } = await apiClient.put(`/signouts/${id}/assets`, { rows });
  return data;
}

export async function putChecks(id: string | number, rows: Array<{
  checkCode: CheckCode;
  passed: boolean;
  notes?: string;
  attestedVia?: 'DRIVER_SELF' | 'AMAZON_API' | 'DISPATCHER_OVERRIDE';
}>): Promise<SignoutDto> {
  const { data } = await apiClient.put(`/signouts/${id}/checks`, { rows });
  return data;
}

export async function putIncidents(id: string | number, rows: Array<{
  incidentType: IncidentType;
  occurred: boolean;
  description?: string;
  photoUrls?: string[];
}>): Promise<SignoutDto> {
  const { data } = await apiClient.put(`/signouts/${id}/incidents`, { rows });
  return data;
}

export async function submitSignout(id: string | number): Promise<SignoutDto> {
  const idempotencyKey = `signout-submit-${id}-${Date.now()}`;
  const { data } = await apiClient.post(`/signouts/${id}/submit`, undefined, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return data;
}
