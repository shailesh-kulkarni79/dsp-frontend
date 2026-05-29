import { apiClient } from '@/lib/api/client';

export type PeriodType = 'WEEKLY_SUN_SAT' | 'BIWEEKLY_SUN_SAT' | 'SEMI_MONTHLY' | 'CALENDAR_MONTH';
export type OvertimeRule = 'FLSA_FEDERAL' | 'CALIFORNIA';

export interface DriverPeriodRow {
  driverId: string;
  driverName: string;
  availableDays: number;
  workedDays: number;
  regularHours: number;
  overtimeHours: number;
  doubletimeHours: number;
  totalHours: number;
  utilizationPct: number | null;
}

export interface PeriodReport {
  periodStart: string;
  periodEnd: string;
  rows: DriverPeriodRow[];
}

export interface MonthlyDriverHoursResponse {
  ok: true;
  query: { year: number; month: number; stationId: number | null };
  config: { periodType: PeriodType; overtimeRule: OvertimeRule; anchorDate: string };
  isProvisional: boolean;
  periods: PeriodReport[];
  monthTotals: {
    drivers: number;
    regularHours: number;
    overtimeHours: number;
    doubletimeHours: number;
    totalHours: number;
  };
}

export async function getMonthlyDriverHours(params: { year: number; month: number; stationId?: number }) {
  const { data } = await apiClient.get<MonthlyDriverHoursResponse>('/reports/driver-hours/monthly', { params });
  return data;
}

export function monthlyDriverHoursXlsxUrl(params: { year: number; month: number; stationId?: number }) {
  const q = new URLSearchParams();
  q.set('year', String(params.year));
  q.set('month', String(params.month));
  if (params.stationId) q.set('stationId', String(params.stationId));
  return `/reports/driver-hours/monthly.xlsx?${q.toString()}`;
}

export function monthlyDriverHoursPdfUrl(params: { year: number; month: number; stationId?: number }) {
  const q = new URLSearchParams();
  q.set('year', String(params.year));
  q.set('month', String(params.month));
  if (params.stationId) q.set('stationId', String(params.stationId));
  return `/reports/driver-hours/monthly.pdf?${q.toString()}`;
}

export interface PayPeriodConfigDto {
  periodType: PeriodType;
  anchorDate: string;
  overtimeRule: OvertimeRule;
  updatedAt: string;
}

export async function getPayPeriodConfig(): Promise<PayPeriodConfigDto | null> {
  const { data } = await apiClient.get<PayPeriodConfigDto | null>('/admin/pay-period-config');
  return data;
}

export async function putPayPeriodConfig(body: { periodType: PeriodType; anchorDate: string; overtimeRule: OvertimeRule }) {
  const { data } = await apiClient.put<PayPeriodConfigDto>('/admin/pay-period-config', body);
  return data;
}
