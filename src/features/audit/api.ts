import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/features/auth/store';

export interface AuditRowDto {
  auditLogId: string;
  tableName: string;
  recordId: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE' | string;
  oldValues: unknown;
  newValues: unknown;
  changedByUserId: string | null;
  changedByEmail: string | null;
  changedAt: string;
}

export interface AuditListResponse {
  items: AuditRowDto[];
  nextCursor: string | null;
}

export interface AuditFilter {
  tableName?: string;
  action?: 'INSERT' | 'UPDATE' | 'DELETE';
  userId?: string;
  dateFrom?: string;
  dateTo?: string;
  cursor?: string;
  take?: number;
}

export async function listAudit(filter: AuditFilter): Promise<AuditListResponse> {
  const { data } = await apiClient.get<AuditListResponse>('/audit', { params: filter });
  return data;
}

export async function listAuditTables(): Promise<string[]> {
  const { data } = await apiClient.get<{ tables: string[] }>('/audit/tables');
  return data.tables;
}

/**
 * Trigger a CSV download. Uses a temporary <a> + fetch because axios
 * doesn't stream binary into a file by default in browsers. The token is
 * attached as Bearer in the same way as apiClient.
 */
export async function downloadAuditCsv(filter: Omit<AuditFilter, 'cursor' | 'take'>): Promise<void> {
  const baseURL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1') as string;
  const token = useAuthStore.getState().accessToken;
  const params = new URLSearchParams();
  Object.entries(filter).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  });
  const url = `${baseURL}/audit/export.csv?${params.toString()}`;
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Export failed (${res.status}): ${text}`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `audit-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
