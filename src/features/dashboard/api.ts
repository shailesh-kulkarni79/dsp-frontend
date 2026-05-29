import { apiClient } from '@/lib/api/client';

/**
 * Dashboard consumes /reports/dispatch-readiness. The shape was rewritten in
 * Sprint 9 (the Stage-1 stub's `extras`/`rescue`/`callOffs`/`announcements`/
 * `scheduleBreakdown` keys are gone; the real implementation returns the
 * operation-day snapshot plus a 14-day assignment series).
 */
export interface DispatchReadinessSeriesPoint {
  date: string;
  total: number;
  assigned: number;
  unassigned: number;
}

export interface DispatchReadiness {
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

export async function getDispatchReadiness(): Promise<DispatchReadiness> {
  const { data } = await apiClient.get<DispatchReadiness>('/reports/dispatch-readiness');
  return data;
}
