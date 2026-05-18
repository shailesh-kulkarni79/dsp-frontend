import { apiClient } from '@/lib/api/client';
import type {
  Vehicle, VehiclesListResponse, VehicleStatusHistoryRow,
  MaintenanceRow, PaveScore, GasCardWithExtras, GasCardBalance,
} from './types';

export interface ListVehiclesParams {
  q?: string;
  status?: Vehicle['status'];
  vehicleTypeCode?: string;
  page?: number;
  pageSize?: number;
}

export async function listVehicles(params: ListVehiclesParams = {}): Promise<VehiclesListResponse> {
  const { data } = await apiClient.get<VehiclesListResponse>('/vehicles', { params });
  return data;
}

export async function getVehicle(id: string): Promise<Vehicle> {
  const { data } = await apiClient.get<Vehicle>(`/vehicles/${id}`);
  return data;
}

export interface CreateVehicleBody {
  vehicleCode: string;
  vehicleTypeCode: string;
  stationCode?: string;
  registration?: string;
  vin?: string;
  status?: Vehicle['status'];
}

export async function createVehicle(body: CreateVehicleBody): Promise<Vehicle> {
  const { data } = await apiClient.post<Vehicle>('/vehicles', body);
  return data;
}

export async function changeStatus(id: string, status: Vehicle['status'], reason?: string): Promise<Vehicle> {
  const { data } = await apiClient.post<Vehicle>(`/vehicles/${id}/status`, { status, reason });
  return data;
}

export async function listStatusHistory(id: string): Promise<VehicleStatusHistoryRow[]> {
  const { data } = await apiClient.get<{ items: VehicleStatusHistoryRow[] }>(`/vehicles/${id}/status-history`);
  return data.items;
}

// Maintenance
export async function listMaintenance(vehicleId: string): Promise<MaintenanceRow[]> {
  const { data } = await apiClient.get<{ items: MaintenanceRow[] }>(`/vehicles/${vehicleId}/maintenance`);
  return data.items;
}

export interface UpsertMaintenanceBody {
  maintenanceType: MaintenanceRow['maintenanceType'];
  status: MaintenanceRow['status'];
  startDate?: string;
  endDate?: string;
  vendor?: string;
  cost?: number;
  notes?: string;
}

export async function createMaintenance(vehicleId: string, body: UpsertMaintenanceBody): Promise<MaintenanceRow> {
  const { data } = await apiClient.post<MaintenanceRow>(`/vehicles/${vehicleId}/maintenance`, body);
  return data;
}

export async function deleteMaintenance(vehicleId: string, id: string): Promise<void> {
  await apiClient.delete(`/vehicles/${vehicleId}/maintenance/${id}`);
}

// PAVE
export async function listPaveForVehicle(vehicleId: string): Promise<PaveScore[]> {
  const { data } = await apiClient.get<{ items: PaveScore[] }>(`/vehicles/${vehicleId}/pave`);
  return data.items;
}

export interface PaveTrendPoint { recordedAt: string; paveRating: number; driveScore: number }
export async function paveTrend(vehicleId: string, days = 90): Promise<PaveTrendPoint[]> {
  const { data } = await apiClient.get<{ items: PaveTrendPoint[] }>(`/vehicles/${vehicleId}/pave/trend`, { params: { days } });
  return data.items;
}

export interface RecordPaveBody {
  paveRating: number;
  driveScore: number;
  vehicleCondition: PaveScore['vehicleCondition'];
  notes?: string;
}
export async function recordPave(vehicleId: string, body: RecordPaveBody): Promise<PaveScore> {
  const { data } = await apiClient.post<PaveScore>(`/vehicles/${vehicleId}/pave`, body);
  return data;
}

// PAVE fleet
export interface FleetPaveRow {
  vehicleId: string;
  vehicleCode: string;
  vehicleType: string;
  status: string;
  latest: PaveScore | null;
}
export async function listFleetPave(): Promise<FleetPaveRow[]> {
  const { data } = await apiClient.get<{ items: FleetPaveRow[] }>('/pave');
  return data.items;
}

// Gas Cards
export async function listGasCards(): Promise<GasCardWithExtras[]> {
  const { data } = await apiClient.get<{ items: GasCardWithExtras[] }>('/gas-cards');
  return data.items;
}

export async function listGasCardBalances(id: string): Promise<GasCardBalance[]> {
  const { data } = await apiClient.get<{ items: GasCardBalance[] }>(`/gas-cards/${id}/balances`);
  return data.items;
}

export async function recordGasCardBalance(id: string, balance: number): Promise<GasCardBalance> {
  const { data } = await apiClient.post<GasCardBalance>(`/gas-cards/${id}/balances`, { balance });
  return data;
}

export async function assignGasCard(id: string, vehicleCode: string): Promise<void> {
  await apiClient.post(`/gas-cards/${id}/assignments`, { vehicleCode });
}

export async function unassignGasCard(id: string): Promise<void> {
  await apiClient.delete(`/gas-cards/${id}/assignments`);
}
