import { apiClient } from '@/lib/api/client';
import type { Driver, DriversListResponse } from './types';
import type { CreateDriverForm } from './schema';

export interface ListDriversParams {
  q?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'TERMINATED';
  capability?: string;
  page?: number;
  pageSize?: number;
}

export async function listDrivers(params: ListDriversParams = {}): Promise<DriversListResponse> {
  const { data } = await apiClient.get<DriversListResponse>('/drivers', { params });
  return data;
}

export async function createDriver(form: CreateDriverForm & { companyId: number }): Promise<Driver> {
  const payload: Record<string, unknown> = {
    companyId: form.companyId,
    externalDriverRef: form.externalDriverRef || undefined,
    firstName: form.firstName,
    lastName: form.lastName,
    capabilityCodes: form.capabilityCodes,
  };
  if (form.phone) payload.phone = form.phone;
  if (form.email) payload.email = form.email;

  const { data } = await apiClient.post<Driver>('/drivers', payload);
  return data;
}
