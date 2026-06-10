/**
 * Admin escalations API (Sprint D). Uses the shared apiClient (dispatcher auth).
 */
import { apiClient } from '@/lib/api/client';

export type EscalationStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export type EscalationCategory = 'VEHICLE' | 'SCHEDULE' | 'OTHER';

export interface EscalationRecipientDto {
  roleCode: string;
  required: boolean;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  acknowledgedByUserId: string | null;
  actionNote: string | null;
}

export interface EscalationEventDto {
  eventType: string;
  actorUserId: string | null;
  note: string | null;
  createdAt: string;
}

export interface EscalationDto {
  escalationId: string;
  operationDate: string;
  category: string;
  title: string;
  description: string | null;
  severity: string;
  status: string;
  photoUrls: string[];
  vehicleCode: string | null;
  raisedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  recipients: EscalationRecipientDto[];
  events: EscalationEventDto[];
}

export interface ListParams {
  status?: EscalationStatus;
  category?: EscalationCategory;
}

export async function listEscalations(params: ListParams): Promise<EscalationDto[]> {
  const { data } = await apiClient.get<EscalationDto[]>('/escalations', { params });
  return data;
}

export async function getEscalation(id: string): Promise<EscalationDto> {
  const { data } = await apiClient.get<EscalationDto>(`/escalations/${id}`);
  return data;
}

export async function acknowledgeEscalation(id: string, note?: string): Promise<EscalationDto> {
  const { data } = await apiClient.post<EscalationDto>(`/escalations/${id}/acknowledge`, { note });
  return data;
}

export async function commentEscalation(id: string, note: string): Promise<EscalationDto> {
  const { data } = await apiClient.post<EscalationDto>(`/escalations/${id}/comment`, { note });
  return data;
}

export async function resolveEscalation(id: string, note?: string): Promise<EscalationDto> {
  const { data } = await apiClient.post<EscalationDto>(`/escalations/${id}/resolve`, { note });
  return data;
}
