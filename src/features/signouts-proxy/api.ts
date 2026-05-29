/**
 * Proxy-fill API client — Sprint 13.
 *
 * Reuses the dispatcher's existing apiClient JWT (no magic link). All endpoints
 * gate on `signout.proxy-fill` server-side.
 */
import { apiClient } from '@/lib/api/client';
import type { SignoutDto } from '@/features/signouts-driver/api';

export async function createProxyDraft(driverId: string | number, operationDate: string): Promise<SignoutDto> {
  const { data } = await apiClient.post<SignoutDto>('/signouts/draft', {
    driverId: Number(driverId),
    operationDate,
  });
  return data;
}

export async function proxySubmit(signoutId: string | number, attestationText: string): Promise<SignoutDto> {
  const idempotencyKey = `proxy-submit-${signoutId}-${Date.now()}`;
  const { data } = await apiClient.post<SignoutDto>(
    `/signouts/${signoutId}/proxy-submit`,
    { attestationText },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return data;
}
