import { apiClient } from '@/lib/api/client';

export interface DispatchReadiness {
  totalRoutes: number;
  assignedRoutes: number;
  unassignedRoutes: number;
  totalDrivers: number;
  availableDrivers: number;
  extras: number;
  rescue: number;
  vansAvailable: number;
  callOffs: number;
  announcements: Array<{ id: number; text: string }>;
  scheduleBreakdown: Array<{ type: string; count: number; percent: number }>;
}

export async function getDispatchReadiness(): Promise<DispatchReadiness> {
  const { data } = await apiClient.get<DispatchReadiness>('/reports/dispatch-readiness');
  return data;
}
