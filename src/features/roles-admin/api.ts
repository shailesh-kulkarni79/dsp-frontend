import { apiClient } from '@/lib/api/client';
import type { Role, Permission } from './types';

export async function listRoles(): Promise<Role[]> {
  const { data } = await apiClient.get<{ items: Role[] }>('/admin/roles');
  return data.items;
}

export async function listPermissions(): Promise<Permission[]> {
  const { data } = await apiClient.get<{ items: Permission[] }>('/admin/roles/permissions');
  return data.items;
}

export async function getRole(id: string): Promise<Role> {
  const { data } = await apiClient.get<Role>(`/admin/roles/${id}`);
  return data;
}

export async function setRolePermissions(id: string, permissionIds: number[]): Promise<Role> {
  const { data } = await apiClient.put<Role>(`/admin/roles/${id}/permissions`, { permissionIds });
  return data;
}
