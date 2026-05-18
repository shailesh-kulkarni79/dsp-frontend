import { apiClient } from '@/lib/api/client';
import type { AdminUser, UsersListResponse } from './types';

export interface ListUsersParams {
  q?: string;
  status?: 'ACTIVE' | 'INACTIVE';
  roleCode?: string;
  page?: number;
  pageSize?: number;
}

export async function listUsers(params: ListUsersParams = {}): Promise<UsersListResponse> {
  const { data } = await apiClient.get<UsersListResponse>('/admin/users', { params });
  return data;
}

export interface InviteUserBody {
  email: string;
  fullName: string;
  roleCodes: string[];
  tempPassword: string;
}

export async function inviteUser(body: InviteUserBody): Promise<AdminUser> {
  const { data } = await apiClient.post<AdminUser>('/admin/users', body);
  return data;
}

export async function updateUser(
  id: string,
  body: { fullName?: string; isActive?: boolean },
): Promise<AdminUser> {
  const { data } = await apiClient.patch<AdminUser>(`/admin/users/${id}`, body);
  return data;
}

export async function assignRoles(id: string, roleCodes: string[]): Promise<AdminUser> {
  const { data } = await apiClient.put<AdminUser>(`/admin/users/${id}/roles`, { roleCodes });
  return data;
}

export async function revokeSessions(id: string): Promise<{ revoked: number }> {
  const { data } = await apiClient.delete<{ revoked: number }>(`/admin/users/${id}/sessions`);
  return data;
}
