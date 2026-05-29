import { apiClient } from '@/lib/api/client';

// ---------- Dispatch readiness ----------

export interface DispatchReadinessSeriesPoint {
  date: string;
  total: number;
  assigned: number;
  unassigned: number;
}

export interface DispatchReadinessDto {
  operationDate: string;
  totalRoutes: number;
  assignedRoutes: number;
  unassignedRoutes: number;
  totalDrivers: number;
  availableDrivers: number;
  vansAvailable: number;
  signoutSummary: {
    draft: number;
    submitted: number;
    verified: number;
    rejected: number;
    reopened: number;
  };
  closureStatus: string;
  series: DispatchReadinessSeriesPoint[];
}

// ---------- Fleet utilization ----------

export interface FleetUtilizationPoint {
  date: string;
  used: number;
  available: number;
  utilizationPct: number;
}

export interface FleetUtilizationDto {
  summary: { totalActiveOrSpare: number; avgUtilizationPct: number; days: number };
  series: FleetUtilizationPoint[];
}

// ---------- Attendance trend ----------

export interface AttendancePoint {
  date: string;
  CALL_OFF: number;
  NO_SHOW: number;
  STANDBY: number;
  RESCUE: number;
  EXTRA: number;
  REPLACEMENT: number;
  other: number;
}

export interface AttendanceTrendDto {
  summary: {
    callOff: number;
    noShow: number;
    standby: number;
    rescue: number;
    extra: number;
    replacement: number;
    other: number;
    days: number;
  };
  series: AttendancePoint[];
}

// ---------- Adjustment trend ----------

export interface AdjustmentPoint {
  date: string;
  CANCELLED: number;
  REDUCED: number;
  ADDITIONAL: number;
  DROPPED: number;
  VEHICLE_SWAP: number;
  DRIVER_REPLACEMENT: number;
  CALL_OFF: number;
  other: number;
}

export interface AdjustmentTrendDto {
  summary: {
    cancelled: number;
    reduced: number;
    additional: number;
    dropped: number;
    vehicleSwap: number;
    driverReplacement: number;
    callOff: number;
    other: number;
    days: number;
  };
  series: AdjustmentPoint[];
}

// ---------- Calls ----------

export interface RollingWindowParams {
  stationId?: string;
  days?: number;
  endDate?: string;
}

export async function getDispatchReadiness(stationId?: string, operationDate?: string) {
  const { data } = await apiClient.get<DispatchReadinessDto>('/reports/dispatch-readiness', {
    params: { stationId, operationDate },
  });
  return data;
}

export async function getFleetUtilization(p: RollingWindowParams = {}) {
  const { data } = await apiClient.get<FleetUtilizationDto>('/reports/fleet-utilization', { params: p });
  return data;
}

export async function getAttendanceTrend(p: RollingWindowParams = {}) {
  const { data } = await apiClient.get<AttendanceTrendDto>('/reports/attendance-trend', { params: p });
  return data;
}

export async function getAdjustmentTrend(p: RollingWindowParams = {}) {
  const { data } = await apiClient.get<AdjustmentTrendDto>('/reports/adjustment-trend', { params: p });
  return data;
}
