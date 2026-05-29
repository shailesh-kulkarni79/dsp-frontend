/**
 * Lightweight read-only "lookup" fetchers used by dropdown pickers across the app.
 *
 * Why this module exists
 * ----------------------
 * Until this change, several screens (Rostering, Adjustments, Extras, Dispatch)
 * asked the operator to type a numeric primary key (stationId, driverId,
 * dailyRoutePlanId, rosterId). That UX is unworkable in production — no human
 * remembers DB IDs. These fetchers feed dropdowns that show human-readable
 * codes / names and send IDs to the backend transparently.
 *
 * Permission caveat
 * -----------------
 * The stations endpoint lives under the master-data router at
 * `/api/v1/admin/master-data/stations` and currently requires `users.manage`.
 * The seeded ADMIN role has it; non-admin roles will get 403. Follow-up:
 * expose `GET /api/v1/lookups/stations` (auth-only) so any authenticated
 * operator can populate these dropdowns.
 */
import { apiClient } from '@/lib/api/client';

// ---------------------------------------------------------------------------
// Stations
// ---------------------------------------------------------------------------

export interface StationLookup {
  stationId: string;
  stationCode: string;
  stationName: string;
}

interface RawStation {
  stationId: string | number | bigint;
  stationCode: string;
  stationName: string;
}

export async function listStations(): Promise<StationLookup[]> {
  // NOTE: requires `users.manage` permission today — see module header.
  const { data } = await apiClient.get<{ items: RawStation[] }>('/admin/master-data/stations');
  return (data.items ?? []).map((s) => ({
    stationId: String(s.stationId),
    stationCode: s.stationCode,
    stationName: s.stationName,
  }));
}

// ---------------------------------------------------------------------------
// Drivers (lightweight — id + display name only)
// ---------------------------------------------------------------------------

export interface DriverLookup {
  driverId: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  /** Convenience field — what to render in a dropdown row. */
  label: string;
}

interface RawDriver {
  driverId: string | number | bigint;
  firstName: string;
  lastName: string;
  displayName?: string | null;
}

export async function listDriversLookup(): Promise<DriverLookup[]> {
  // Backend caps pageSize at 100 (drivers/schema.ts). Fine for the seeded fleet;
  // for larger fleets, switch to server-side search-as-you-type via the `q` filter.
  const { data } = await apiClient.get<{ items: RawDriver[] }>('/drivers', {
    params: { pageSize: 100 },
  });
  return (data.items ?? []).map((d) => {
    const id = String(d.driverId);
    const fullName = `${d.firstName} ${d.lastName}`.trim();
    return {
      driverId: id,
      firstName: d.firstName,
      lastName: d.lastName,
      displayName: d.displayName ?? null,
      label: d.displayName ? `${d.displayName} (${fullName})` : fullName,
    };
  });
}

// ---------------------------------------------------------------------------
// Daily route plans (for Adjustments dialog)
// ---------------------------------------------------------------------------

export interface RoutePlanLookup {
  dailyRoutePlanId: string;
  routeCode: string;
  serviceTypeCode: string | null;
  waveTime: string | null;
  operationDate: string;
  stationCode: string;
}

interface RawRoutePlan {
  dailyRoutePlanId: string | number | bigint;
  operationDate: string;
  waveTime?: string | null;
  route: { routeCode: string };
  serviceType?: { serviceTypeCode: string } | null;
  station: { stationCode: string };
}

export interface ListRoutePlansParams {
  stationCode?: string;
  operationDate?: string;
}

export async function listRoutePlansLookup(
  params: ListRoutePlansParams,
): Promise<RoutePlanLookup[]> {
  // Backend caps pageSize at 200 (daily-route-plans/schema.ts).
  const { data } = await apiClient.get<{ items: RawRoutePlan[] }>('/daily-route-plans', {
    params: { ...params, pageSize: 200 },
  });
  return (data.items ?? []).map((p) => ({
    dailyRoutePlanId: String(p.dailyRoutePlanId),
    routeCode: p.route.routeCode,
    serviceTypeCode: p.serviceType?.serviceTypeCode ?? null,
    waveTime: p.waveTime ?? null,
    operationDate: p.operationDate,
    stationCode: p.station.stationCode,
  }));
}

// ---------------------------------------------------------------------------
// Rosters (for Dispatch picker)
// ---------------------------------------------------------------------------

export interface RosterLookup {
  rosterId: string;
  operationDate: string;
  stationCode: string;
  status: 'DRAFT' | 'APPROVED' | 'LOCKED';
  assignmentCount: number;
}

interface RawRosterListItem {
  rosterId: string | number | bigint;
  operationDate: string;
  status: 'DRAFT' | 'APPROVED' | 'LOCKED';
  station: { stationCode: string };
  _count?: { assignments: number };
}

export interface ListRostersParams {
  stationCode?: string;
  operationDate?: string;
  status?: 'DRAFT' | 'APPROVED' | 'LOCKED';
}

export async function listRostersLookup(params: ListRostersParams): Promise<RosterLookup[]> {
  const { data } = await apiClient.get<{ items: RawRosterListItem[] }>('/rosters', {
    params: { ...params, pageSize: 100 },
  });
  return (data.items ?? []).map((r) => ({
    rosterId: String(r.rosterId),
    operationDate: r.operationDate,
    stationCode: r.station.stationCode,
    status: r.status,
    assignmentCount: r._count?.assignments ?? 0,
  }));
}
