import { apiClient } from '@/lib/api/client';

export interface MasterRow {
  [k: string]: unknown;
  id?: string;
}

async function list<T>(path: string): Promise<T[]> {
  const { data } = await apiClient.get<{ items: T[] }>(`/admin/master-data/${path}`);
  return data.items;
}
async function create<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const { data } = await apiClient.post<T>(`/admin/master-data/${path}`, body);
  return data;
}
async function update<T>(path: string, id: string, body: Record<string, unknown>): Promise<T> {
  const { data } = await apiClient.patch<T>(`/admin/master-data/${path}/${id}`, body);
  return data;
}
async function remove(path: string, id: string): Promise<void> {
  await apiClient.delete(`/admin/master-data/${path}/${id}`);
}

export const masterDataApi = { list, create, update, remove };
