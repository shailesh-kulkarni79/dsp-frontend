/**
 * Driver-portal API client (Sprint A).
 *
 * Uses a dedicated axios instance (NOT the shared apiClient) so the driver flow
 * never picks up a dispatcher's stale Bearer token and never triggers the
 * global silent-refresh interceptor (which would bypass the PIN gate). Auth is
 * attached explicitly from the in-memory driver access token where needed.
 */
import axios from 'axios';
import { toAppError } from '@/lib/api/errors';
import type { DriverInfo } from './session';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const http = axios.create({ baseURL, withCredentials: false });

export interface ExchangeResp {
  accessToken: string;
  driver: { id: string; name: string };
  operationDate: string;
}

export interface SessionResp {
  accessToken: string;
  refreshToken: string;
  driver: DriverInfo;
}

export interface TodayAssignment {
  routeCode: string;
  serviceType: string | null;
  waveTime: string | null;
  stagingLocation: string | null;
  vehicle: { vehicleId: string; vehicleCode: string } | null;
  phone: string | null;
}

export interface ClaimDTO {
  driverDayAssetId: string;
  assetType: string;
  assetRef: string | null;
  notes: string | null;
  claimedAt: string;
}

export interface TodayResp {
  operationDate: string;
  driver: DriverInfo;
  assignment: TodayAssignment | null;
  claims: ClaimDTO[];
  status: string | null;
}

/** Normalised error surface for the driver screens. */
export interface DriverApiError {
  status: number;
  message: string;
  detail?: string;
  reason?: string;
  attemptsRemaining?: number;
}

export function asDriverError(err: unknown): DriverApiError {
  const e = err as { status?: number; message?: string; detail?: string; errors?: unknown };
  const meta = (e?.errors ?? {}) as { reason?: string; attemptsRemaining?: number };
  return {
    status: e?.status ?? 0,
    message: e?.message ?? 'Something went wrong. Please try again.',
    detail: e?.detail,
    reason: meta?.reason,
    attemptsRemaining: meta?.attemptsRemaining,
  };
}

/**
 * Magic-link exchange is single-use server-side. Cache the in-flight/result
 * promise per token so React StrictMode's double-mount (dev) doesn't burn the
 * token into a 401. On failure we drop the cache entry so a real retry works.
 */
const exchangeCache = new Map<string, Promise<ExchangeResp>>();

export function exchangeToken(token: string): Promise<ExchangeResp> {
  const cached = exchangeCache.get(token);
  if (cached) return cached;
  const p = (async () => {
    try {
      const { data } = await http.post<ExchangeResp>('/auth/driver-link/exchange', { token });
      return data;
    } catch (err) {
      exchangeCache.delete(token);
      throw toAppError(err);
    }
  })();
  exchangeCache.set(token, p);
  return p;
}

export async function enrollDevice(
  accessToken: string,
  body: { pin: string; deviceId: string },
): Promise<SessionResp> {
  try {
    const { data } = await http.post<SessionResp>('/driver/device/enroll', body, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

export async function unlockSession(body: {
  pin: string;
  deviceId: string;
  refreshToken: string;
}): Promise<SessionResp> {
  try {
    const { data } = await http.post<SessionResp>('/driver/session/unlock', body);
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

export async function logoutSession(refreshToken: string): Promise<void> {
  try {
    await http.post('/driver/session/logout', { refreshToken });
  } catch {
    // Best-effort; local state is cleared regardless.
  }
}

export async function getToday(accessToken: string, operationDate?: string): Promise<TodayResp> {
  try {
    const { data } = await http.get<TodayResp>('/driver/me/today', {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: operationDate ? { operationDate } : undefined,
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Escalations (Sprint D) ----------

export type EscalationCategory = 'VEHICLE' | 'SCHEDULE' | 'OTHER';

export type VehicleSubType =
  | 'BRAKES'
  | 'STEERING'
  | 'TYRES'
  | 'COLLISION'
  | 'FIRE_SMOKE'
  | 'STUCK_IN_TRAFFIC'
  | 'WARNING_LIGHT'
  | 'MECHANICAL'
  | 'COSMETIC'
  | 'OTHER';

export interface RaiseEscalationInput {
  category: EscalationCategory;
  title: string;
  description?: string;
  vehicleId?: number;
  // Structured signals — the server derives severity from these. The driver
  // classifies the problem; they never choose a severity.
  vehicleSubType?: VehicleSubType;
  injuryReported?: boolean;
}

export interface RaisedEscalation {
  escalationId: string;
  category: string;
  title: string;
  status: string;
}

export async function raiseEscalation(
  accessToken: string,
  input: RaiseEscalationInput,
): Promise<RaisedEscalation> {
  try {
    const { data } = await http.post<RaisedEscalation>('/escalations', input, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Sprint B — Equipment claims ----------

export type ClaimableAssetType = 'PHONE' | 'DOLLY' | 'BATTERY_PACK' | 'KEYS' | 'BIN';

export const ASSET_TYPE_LABELS: Record<ClaimableAssetType, string> = {
  PHONE: 'Phone',
  DOLLY: 'Dolly',
  BATTERY_PACK: 'Battery Pack',
  KEYS: 'Keys',
  BIN: 'Bin',
};

export interface ClaimAssetInput {
  assetType: ClaimableAssetType;
  assetRef?: string;
  operationDate?: string;
  notes?: string;
}

export async function claimAsset(accessToken: string, input: ClaimAssetInput): Promise<ClaimDTO> {
  try {
    const { data } = await http.post<ClaimDTO>('/driver/me/assets', input, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

export async function removeAsset(accessToken: string, driverDayAssetId: string): Promise<void> {
  try {
    await http.delete(`/driver/me/assets/${driverDayAssetId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Dispatcher view ----------

export interface DriverClaimGroup {
  driverId: string;
  displayName: string;
  claims: ClaimDTO[];
}

export interface DayAssetsResp {
  operationDate: string;
  drivers: DriverClaimGroup[];
}

export async function getDayAssets(
  accessToken: string,
  params: { operationDate?: string; stationId?: string },
): Promise<DayAssetsResp> {
  try {
    const { data } = await http.get<DayAssetsResp>('/driver/day-assets', {
      headers: { Authorization: `Bearer ${accessToken}` },
      params,
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Sprint E — EoD sign-out status + in-app EoD flow ----------

export type EodAssetStatus = 'RETURNED' | 'MISSING' | 'DAMAGED' | 'NOT_ISSUED';
export type EodCheckCode = 'DVIC_COMPLETE' | 'FLEX_LOGOUT' | 'MENTOR_LOGOUT' | 'BELONGINGS_CLEARED';
export type HowWasYourDay = 'GOOD' | 'NEUTRAL' | 'BAD';

export interface ReconciliationItem {
  assetType: string;
  assetRef: string | null;
  /** null = not yet in the signout's asset list. */
  returnStatus: EodAssetStatus | null;
}

export interface SignoutSummary {
  signoutId: string;
  status: string;
  submittedAt: string | null;
  verifiedAt: string | null;
  assets: Array<{ assetType: string; assetRef: string | null; status: string }>;
}

export interface SignoutStatusResp {
  operationDate: string;
  signout: SignoutSummary | null;
  claims: ClaimDTO[];
  reconciliation: ReconciliationItem[];
}

export async function getSignoutStatus(
  accessToken: string,
  operationDate?: string,
): Promise<SignoutStatusResp> {
  try {
    const { data } = await http.get<SignoutStatusResp>('/driver/me/signout-status', {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: operationDate ? { operationDate } : undefined,
    });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

/** POST /signouts/draft — get or create today's DRAFT signout via driver Bearer. */
export async function driverDraftSignout(accessToken: string): Promise<{ signoutId: string }> {
  try {
    const { data } = await http.post<{ signoutId: number; status: string }>(
      '/signouts/draft',
      {},
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return { signoutId: String(data.signoutId) };
  } catch (err) {
    throw toAppError(err);
  }
}

/** PATCH /signouts/:id — update header fields (howWasYourDay, freeNotes, driverInitials). */
export async function driverPatchHeader(
  accessToken: string,
  id: string,
  body: { howWasYourDay?: HowWasYourDay; freeNotes?: string; driverInitials?: string },
): Promise<void> {
  try {
    await http.patch(`/signouts/${id}`, body, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (err) {
    throw toAppError(err);
  }
}

/** PUT /signouts/:id/assets — replace the returned-asset list. */
export async function driverPutAssets(
  accessToken: string,
  id: string,
  rows: Array<{ assetType: string; assetRef?: string; status: EodAssetStatus }>,
): Promise<void> {
  try {
    await http.put(`/signouts/${id}/assets`, { rows }, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (err) {
    throw toAppError(err);
  }
}

/** PUT /signouts/:id/checks — replace the required-check list. */
export async function driverPutChecks(
  accessToken: string,
  id: string,
  rows: Array<{ checkCode: EodCheckCode; passed: boolean }>,
): Promise<void> {
  try {
    await http.put(`/signouts/${id}/checks`, { rows }, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (err) {
    throw toAppError(err);
  }
}

/** POST /signouts/:id/submit — submit the completed sign-out. */
export async function driverSubmitSignout(accessToken: string, id: string): Promise<void> {
  try {
    const key = `eod-submit-${id}-${Date.now()}`;
    await http.post(`/signouts/${id}/submit`, undefined, {
      headers: { Authorization: `Bearer ${accessToken}`, 'Idempotency-Key': key },
    });
  } catch (err) {
    throw toAppError(err);
  }
}
