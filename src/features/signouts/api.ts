/**
 * Dispatcher-side sign-outs API client. All calls run as the dispatcher's
 * authenticated session via the shared apiClient (Bearer header attached).
 */
import { apiClient } from '@/lib/api/client';
import type { SignoutDto } from '@/features/signouts-driver/api';

export interface ListSignoutsResp {
  items: SignoutDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListSignoutsQuery {
  stationId?: string | number;
  driverId?: string | number;
  operationDate?: string;
  status?: 'DRAFT' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'REOPENED';
  hasIncident?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listSignouts(q: ListSignoutsQuery): Promise<ListSignoutsResp> {
  const { data } = await apiClient.get('/signouts', { params: q });
  return data;
}

export async function getSignoutById(id: string | number): Promise<SignoutDto> {
  const { data } = await apiClient.get(`/signouts/${id}`);
  return data;
}

export async function verifySignout(id: string | number): Promise<SignoutDto> {
  const { data } = await apiClient.post(`/signouts/${id}/verify`);
  return data;
}

export async function rejectSignout(id: string | number, reason: string): Promise<SignoutDto> {
  const { data } = await apiClient.post(`/signouts/${id}/reject`, { reason });
  return data;
}

export async function bulkVerify(signoutIds: Array<string | number>): Promise<{
  verified: string[];
  skipped: Array<{ id: string; reason: string }>;
}> {
  const { data } = await apiClient.post('/signouts/bulk-verify', { signoutIds });
  return data;
}

export async function reopenSignout(id: string | number, reason: string): Promise<SignoutDto> {
  const { data } = await apiClient.post(`/signouts/${id}/reopen`, { reason });
  return data;
}

export async function triageIncident(
  incidentId: string | number,
  body: { severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'; notes?: string },
): Promise<unknown> {
  const { data } = await apiClient.post(`/signout-incidents/${incidentId}/triage`, body);
  return data;
}

// ---------- Magic-link issuance ----------

export interface IssuedLink {
  tokenId: string;
  url: string;
  rawToken: string;
  driverId: string;
  driverName: string;
  operationDate: string;
  expiresAt: string;
}

export async function issueDriverLink(body: {
  driverId: string | number;
  operationDate?: string;
  ttlMinutes?: number;
}): Promise<IssuedLink> {
  const { data } = await apiClient.post('/auth/driver-link/issue', body);
  return data;
}

export async function revokeDriverLink(tokenId: string | number): Promise<void> {
  await apiClient.delete(`/auth/driver-link/tokens/${tokenId}`);
}
