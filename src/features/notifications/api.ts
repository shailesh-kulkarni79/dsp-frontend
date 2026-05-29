import { apiClient } from '@/lib/api/client';

export interface NotificationDto {
  notificationId: string;
  eventType: string;
  severity: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
  title: string;
  body: string | null;
  sourceTable: string | null;
  sourceId: string | null;
  payload: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface ListResponse {
  items: NotificationDto[];
  unreadCount: number;
  nextCursor: string | null;
}

export interface SinceResponse {
  items: NotificationDto[];
  unreadCount: number;
  highWatermark: string;
}

export async function listNotifications(params: {
  cursor?: string;
  unreadOnly?: boolean;
  take?: number;
}): Promise<ListResponse> {
  const { data } = await apiClient.get<ListResponse>('/notifications', {
    params: {
      cursor: params.cursor,
      unreadOnly: params.unreadOnly,
      take: params.take,
    },
  });
  return data;
}

export async function fetchSince(sinceId: string): Promise<SinceResponse> {
  const { data } = await apiClient.get<SinceResponse>(`/notifications/since/${sinceId}`);
  return data;
}

export async function markOneRead(notificationId: string): Promise<NotificationDto> {
  const { data } = await apiClient.post<NotificationDto>(
    `/notifications/${notificationId}/read`,
  );
  return data;
}

export async function markAllRead(): Promise<{ markedRead: number }> {
  const { data } = await apiClient.post<{ markedRead: number }>(
    '/notifications/read-all',
  );
  return data;
}
