import { apiClient } from '@/lib/api/client';
import type { Driver } from '../types';

export async function getDriver(id: string): Promise<Driver> {
  const { data } = await apiClient.get<Driver>(`/drivers/${id}`);
  return data;
}

// ----- Documents -----
export interface DriverDocument {
  driverDocumentId: string;
  driverId: string;
  documentType: string;
  documentNumber: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  status: 'VALID' | 'EXPIRING' | 'EXPIRED' | 'INVALID';
  fileUrl: string | null;
}

export async function listDocuments(driverId: string): Promise<DriverDocument[]> {
  const { data } = await apiClient.get<{ items: DriverDocument[] }>(`/drivers/${driverId}/documents`);
  return data.items;
}

export interface UpsertDocumentBody {
  documentType: string;
  documentNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  fileUrl?: string;
}

export async function createDocument(driverId: string, body: UpsertDocumentBody): Promise<DriverDocument> {
  const { data } = await apiClient.post<DriverDocument>(`/drivers/${driverId}/documents`, body);
  return data;
}

export async function updateDocument(driverId: string, docId: string, body: UpsertDocumentBody): Promise<DriverDocument> {
  const { data } = await apiClient.patch<DriverDocument>(`/drivers/${driverId}/documents/${docId}`, body);
  return data;
}

export async function deleteDocument(driverId: string, docId: string): Promise<void> {
  await apiClient.delete(`/drivers/${driverId}/documents/${docId}`);
}

// ----- Availability -----
export interface DriverAvailability {
  driverAvailabilityId: string;
  driverId: string;
  operationDate: string; // ISO date (YYYY-MM-DD with time)
  shift: string;
  status: 'AVAILABLE' | 'CALL_OFF' | 'LEAVE' | 'STANDBY' | 'UNAVAILABLE';
  reason: string | null;
}

export async function listAvailability(driverId: string, from: string, to: string): Promise<DriverAvailability[]> {
  const { data } = await apiClient.get<{ items: DriverAvailability[] }>(
    `/drivers/${driverId}/availability`,
    { params: { from, to } },
  );
  return data.items;
}

export interface UpsertAvailabilityBody {
  operationDate: string;
  shift?: string;
  status: DriverAvailability['status'];
  reason?: string;
}

export async function upsertAvailability(driverId: string, body: UpsertAvailabilityBody): Promise<DriverAvailability> {
  const { data } = await apiClient.put<DriverAvailability>(`/drivers/${driverId}/availability`, body);
  return data;
}

export async function deleteAvailability(driverId: string, availabilityId: string): Promise<void> {
  await apiClient.delete(`/drivers/${driverId}/availability/${availabilityId}`);
}
