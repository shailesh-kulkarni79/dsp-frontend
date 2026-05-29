import { apiClient } from '@/lib/api/client';

export interface DriverDayRow {
  driverId: string;
  driverName: string;
  driverDayId: string | null;
  clockInTime: string | null;
  clockOutTime: string | null;
  unpaidBreakMinutes: number;
  hoursWorked: number;
  notes: string | null;
  status: 'OPEN' | 'LOCKED';
  lastUpdatedAt: string | null;
}

export interface DriverDaysGrid {
  stationId: number;
  operationDate: string;
  closureStatus: string;
  rows: DriverDayRow[];
}

export async function listDriverDays(stationId: number, operationDate: string): Promise<DriverDaysGrid> {
  const { data } = await apiClient.get<DriverDaysGrid>('/driver-days', { params: { stationId, operationDate } });
  return data;
}

export interface UpsertDriverDayInput {
  driverId: number;
  stationId: number;
  operationDate: string;
  clockInLocal?: string | null;
  clockOutLocal?: string | null;
  unpaidBreakMinutes?: number;
  notes?: string | null;
}

export async function upsertDriverDay(body: UpsertDriverDayInput) {
  const { data } = await apiClient.put('/driver-days', body);
  return data as { driverDayId: string; hoursWorked: number; status: string };
}

export interface BulkFillInput {
  stationId: number;
  operationDate: string;
  driverIds: number[];
  clockInLocal: string;
  clockOutLocal: string;
  unpaidBreakMinutes?: number;
}

export async function bulkFillDriverDays(body: BulkFillInput) {
  const { data } = await apiClient.post('/driver-days/bulk-fill', body);
  return data as { updated: number };
}
