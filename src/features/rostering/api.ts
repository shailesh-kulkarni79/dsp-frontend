import { apiClient } from '@/lib/api/client';
import type { AutoAssignSuggestion, Roster, RosterAssignment } from './types';

export interface EnsureRosterBody {
  stationId: number;
  operationDate: string;
  cycleId?: number;
}

export async function ensureRoster(body: EnsureRosterBody): Promise<Roster> {
  const { data } = await apiClient.post<Roster>('/rosters/ensure', body);
  return data;
}

export async function getRoster(id: string): Promise<Roster> {
  const { data } = await apiClient.get<Roster>(`/rosters/${id}`);
  return data;
}

export interface UpdateAssignmentBody {
  driverId?: number | null;
  vehicleId?: number | null;
  status?: 'UNASSIGNED' | 'ASSIGNED' | 'CONFIRMED';
}

export async function updateAssignment(id: string, body: UpdateAssignmentBody): Promise<RosterAssignment> {
  const { data } = await apiClient.patch<RosterAssignment>(`/roster-assignments/${id}`, body);
  return data;
}

export async function autoAssign(rosterId: string, onlyUnassigned = true): Promise<AutoAssignSuggestion[]> {
  const { data } = await apiClient.post<{ items: AutoAssignSuggestion[] }>(
    `/rosters/${rosterId}/auto-assign`,
    { onlyUnassigned },
  );
  return data.items;
}

export interface ApplySuggestionItem {
  rosterAssignmentId: number;
  driverId?: number | null;
  vehicleId?: number | null;
}

export async function applySuggestions(
  rosterId: string,
  suggestions: ApplySuggestionItem[],
): Promise<{ applied: number }> {
  const { data } = await apiClient.post<{ applied: number }>(
    `/rosters/${rosterId}/apply-suggestions`,
    { suggestions },
  );
  return data;
}

export async function approveRoster(rosterId: string): Promise<Roster> {
  const { data } = await apiClient.post<Roster>(`/rosters/${rosterId}/approve`);
  return data;
}

// Driver pool for the picker panel — reuse existing drivers list API
export async function listDriversForPanel(): Promise<Array<{ driverId: string; firstName: string; lastName: string; displayName: string | null }>> {
  const { data } = await apiClient.get<{ items: Array<{ driverId: string; firstName: string; lastName: string; displayName: string | null }> }>(
    '/drivers',
    { params: { pageSize: 200 } },
  );
  return data.items;
}

// Vehicle pool — reuse existing vehicles list API
export async function listVehiclesForPanel(stationCode?: string): Promise<Array<{ vehicleId: string; vehicleCode: string; status: string; vehicleType?: { vehicleTypeCode: string; vehicleTypeName: string } }>> {
  const { data } = await apiClient.get<{ items: Array<{ vehicleId: string; vehicleCode: string; status: string; vehicleType?: { vehicleTypeCode: string; vehicleTypeName: string } }> }>(
    '/vehicles',
    { params: { stationCode, pageSize: 200 } },
  );
  return data.items;
}
