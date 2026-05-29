import { apiClient } from '@/lib/api/client';

export interface RateCardDto {
  rateCardId: string;
  serviceTypeId: string;
  serviceTypeName: string | null;
  routeRate: number;
  perPackageRate: number;
  packageThreshold: number;
  effectiveFrom: string;       // YYYY-MM-DD
  effectiveTo: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRateCardInput {
  serviceTypeId: number;
  routeRate: number;
  perPackageRate?: number;
  packageThreshold?: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  notes?: string | null;
}

export interface UpdateRateCardInput {
  routeRate?: number;
  perPackageRate?: number;
  packageThreshold?: number;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  notes?: string | null;
}

export async function listRateCards(params?: { serviceTypeId?: number; includeHistorical?: boolean }) {
  const { data } = await apiClient.get<{ items: RateCardDto[] }>('/admin/rate-cards', { params });
  return data.items;
}

export async function createRateCard(body: CreateRateCardInput) {
  const { data } = await apiClient.post<RateCardDto>('/admin/rate-cards', body);
  return data;
}

export async function patchRateCard(id: string, body: UpdateRateCardInput) {
  const { data } = await apiClient.patch<RateCardDto>(`/admin/rate-cards/${id}`, body);
  return data;
}

export async function deleteRateCard(id: string) {
  await apiClient.delete(`/admin/rate-cards/${id}`);
}

export interface ServiceTypeLookup {
  serviceTypeId: string;
  serviceTypeName: string;
}

export async function listServiceTypesForRateCards() {
  const { data } = await apiClient.get<{ items: ServiceTypeLookup[] }>('/admin/rate-cards/service-types');
  return data.items;
}
