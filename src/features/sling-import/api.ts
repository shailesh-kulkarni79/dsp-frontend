import { apiClient } from '@/lib/api/client';
import type { SlingImportBatch } from './types';

export async function listBatches(): Promise<SlingImportBatch[]> {
  const { data } = await apiClient.get<{ items: SlingImportBatch[] }>('/sling-imports', { params: { page: 1, pageSize: 20 } });
  return data.items;
}

export async function uploadFile(file: File): Promise<SlingImportBatch> {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await apiClient.post<SlingImportBatch>('/sling-imports/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function commitBatch(id: string): Promise<SlingImportBatch> {
  const { data } = await apiClient.post<SlingImportBatch>(`/sling-imports/${id}/commit`, {});
  return data;
}
