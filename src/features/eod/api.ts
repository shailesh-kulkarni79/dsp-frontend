/**
 * EoD (End-of-Day) closure API client.
 */
import { apiClient } from '@/lib/api/client';

export interface EodPreview {
  stationId: string;
  operationDate: string;
  status: 'NO_CLOSURE' | 'OPEN' | 'CLOSED' | 'REOPENED';
  closureId: string | null;
  counts: {
    assignedDrivers: number;
    verifiedSignouts: number;
    exceptions: number;
    pendingSignouts: number;
    untriagedIncidents: number;
  };
  blockers: {
    missingSignouts: Array<{ driverId: string; driverName: string }>;
    pendingSignouts: Array<{ signoutId: string; driverId: string; status: string }>;
    untriagedIncidents: Array<{ incidentId: string; signoutId: string; incidentType: string }>;
    dispatchExportMissing: boolean;
  };
  ready: boolean;
}

export async function getEodPreview(stationId: string | number, operationDate: string): Promise<EodPreview> {
  const { data } = await apiClient.get(`/eod/${stationId}/${operationDate}/preview`);
  return data;
}

export async function captureException(
  stationId: string | number,
  operationDate: string,
  body: { driverId: string | number; reason: 'NO_SHOW' | 'LEFT_MID_ROUTE' | 'DISPATCHER_OVERRIDE'; notes: string },
): Promise<unknown> {
  const { data } = await apiClient.post(`/eod/${stationId}/${operationDate}/exceptions`, body);
  return data;
}

export async function closeDay(
  stationId: string | number,
  operationDate: string,
  body: { force?: boolean; notes?: string },
): Promise<unknown> {
  const { data } = await apiClient.post(`/eod/${stationId}/${operationDate}/close`, body);
  return data;
}

export async function reopenClosure(closureId: string | number, reason: string): Promise<unknown> {
  const { data } = await apiClient.post(`/eod/closures/${closureId}/reopen`, { reason });
  return data;
}

export interface ListClosuresResp {
  items: Array<{
    closureId: string;
    stationId: string;
    operationDate: string;
    status: string;
    closedAt: string | null;
    reopenedAt: string | null;
    reopenReason: string | null;
    summaryJson: Record<string, unknown> | null;
    station: { stationId: string; stationCode: string; stationName: string | null };
  }>;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listClosures(params: {
  stationId?: string | number;
  from?: string;
  to?: string;
  status?: 'OPEN' | 'CLOSED' | 'REOPENED';
}): Promise<ListClosuresResp> {
  const { data } = await apiClient.get('/eod', { params });
  return data;
}
