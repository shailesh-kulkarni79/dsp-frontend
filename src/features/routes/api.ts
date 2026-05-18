import { apiClient } from '@/lib/api/client';
import type { DailyRoutePlan, ListPlansResponse, Route, RouteImportBatch, RouteServiceType } from './types';

// ----- Service types -----
export async function listServiceTypes(): Promise<RouteServiceType[]> {
  const { data } = await apiClient.get<{ items: RouteServiceType[] }>('/daily-route-plans/service-types');
  return data.items;
}

// ----- Daily route plans -----
export interface ListPlansParams {
  stationCode?: string;
  cycleCode?: string;
  operationDate?: string;
  serviceTypeId?: number;
  q?: string;
  page?: number;
  pageSize?: number;
}

export async function listPlans(params: ListPlansParams = {}): Promise<ListPlansResponse> {
  const { data } = await apiClient.get<ListPlansResponse>('/daily-route-plans', { params });
  return data;
}

export interface UpdatePlanBody {
  serviceTypeId?: number;
  waveTime?: string;
  stagingLocation?: string;
  routeDurationMinutes?: number;
  numZones?: number;
  numPackages?: number;
  numCommercialPackages?: number;
}

export async function updatePlan(id: string, body: UpdatePlanBody): Promise<DailyRoutePlan> {
  const { data } = await apiClient.patch<DailyRoutePlan>(`/daily-route-plans/${id}`, body);
  return data;
}

// ----- Routes master -----
export async function listRoutes(stationCode?: string): Promise<Route[]> {
  const { data } = await apiClient.get<{ items: Route[]; total: number }>('/routes', { params: { stationCode, pageSize: 200 } });
  return data.items;
}

// ----- Route batches -----
export async function listBatches(): Promise<RouteImportBatch[]> {
  const { data } = await apiClient.get<{ items: RouteImportBatch[] }>('/route-batches', { params: { pageSize: 20 } });
  return data.items;
}

export interface UploadParams { stationCode: string; cycleCode?: string; operationDate: string; file: File }

export async function uploadBatch(p: UploadParams): Promise<RouteImportBatch> {
  const fd = new FormData();
  fd.append('file', p.file);
  fd.append('stationCode', p.stationCode);
  fd.append('operationDate', p.operationDate);
  if (p.cycleCode) fd.append('cycleCode', p.cycleCode);
  const { data } = await apiClient.post<RouteImportBatch>('/route-batches/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function commitBatch(id: string, force = false): Promise<RouteImportBatch> {
  const { data } = await apiClient.post<RouteImportBatch>(`/route-batches/${id}/commit`, { force });
  return data;
}
