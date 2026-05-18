import { apiClient } from '@/lib/api/client';
import type { AdjustmentType, AssignmentExtra, ExtraType, RouteAdjustment } from './types';

export async function listAdjustmentTypes(): Promise<AdjustmentType[]> {
  const { data } = await apiClient.get<{ items: AdjustmentType[] }>('/route-adjustments/types');
  return data.items;
}

export interface ListAdjustmentsParams {
  rosterId?: string;
  dailyRoutePlanId?: string;
  stationCode?: string;
  operationDate?: string;
  adjustmentCode?: string;
  page?: number;
  pageSize?: number;
}

export async function listAdjustments(params: ListAdjustmentsParams = {}): Promise<{ items: RouteAdjustment[]; total: number; page: number; pageSize: number }> {
  const { data } = await apiClient.get<{ items: RouteAdjustment[]; total: number; page: number; pageSize: number }>(
    '/route-adjustments',
    { params },
  );
  return data;
}

export interface CreateAdjustmentBody {
  dailyRoutePlanId: number;
  adjustmentCode: string;
  reason?: string;
  metadata?: Record<string, unknown>;
}

export async function createAdjustment(body: CreateAdjustmentBody): Promise<RouteAdjustment> {
  const { data } = await apiClient.post<RouteAdjustment>('/route-adjustments', body);
  return data;
}

// ---- Extras ----

export async function listExtraTypes(): Promise<ExtraType[]> {
  const { data } = await apiClient.get<{ items: ExtraType[] }>('/assignment-extras/types');
  return data.items;
}

export interface ListExtrasParams {
  extraCode?: string;
  stationId?: number;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export async function listExtras(params: ListExtrasParams = {}): Promise<{ items: AssignmentExtra[]; total: number }> {
  const { data } = await apiClient.get<{ items: AssignmentExtra[]; total: number; page: number; pageSize: number }>(
    '/assignment-extras',
    { params },
  );
  return data;
}

export interface CreateExtraBody {
  extraCode: string;
  stationId: number;
  operationDate: string;
  driverId?: number;
  rosterAssignmentId?: number;
  notes?: string;
}

export async function createExtra(body: CreateExtraBody): Promise<AssignmentExtra> {
  const { data } = await apiClient.post<AssignmentExtra>('/assignment-extras', body);
  return data;
}

export async function deleteExtra(id: string): Promise<{ ok: boolean }> {
  const { data } = await apiClient.delete<{ ok: boolean }>(`/assignment-extras/${id}`);
  return data;
}
