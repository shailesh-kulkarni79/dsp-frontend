/**
 * Notifications hooks — Sprint 9.
 *
 * Polling model (decided over SSE for Sprint 9 — see SPRINT_9_NOTES.md):
 *   - useNotificationsPoll() refetches `/notifications/since/:lastSeenId` every
 *     15 seconds while the tab is visible.
 *   - On each tick, items > lastSeenId are merged into the cache and
 *     lastSeenId moves to the response's highWatermark.
 *   - The unreadCount surfaced by the polling response drives the bell badge.
 *
 * Why polling not SSE: single-instance constraint, proxy buffering issues,
 * easier scale-out. Migration to SSE is a one-file swap if/when needed.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  fetchSince,
  listNotifications,
  markAllRead,
  markOneRead,
  type NotificationDto,
} from './api';
import { useAuthStore } from '@/features/auth/store';

const POLL_INTERVAL_MS = 15_000;

const QKEY_INBOX: QueryKey = ['notifications', 'inbox'];
const QKEY_POLL: QueryKey = ['notifications', 'poll'];

/** Inbox listing query — used by the slide-in panel. */
export function useNotificationsInbox() {
  return useQuery({
    queryKey: QKEY_INBOX,
    queryFn: () => listNotifications({ take: 50 }),
    staleTime: 10_000,
  });
}

/**
 * Background polling — used by the topbar bell.
 *
 * Stops automatically when the user logs out (no accessToken) so we don't
 * blast the /auth/refresh endpoint after the session ends.
 */
export function useNotificationsPoll(): {
  unreadCount: number;
  latestId: string;
} {
  const accessToken = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const [sinceId, setSinceId] = useState<string>('0');

  // Seed sinceId from inbox cache on first mount if available (avoids
  // re-fetching the full backlog on a hard refresh).
  useEffect(() => {
    const cached = qc.getQueryData<{ items: NotificationDto[] }>(QKEY_INBOX);
    if (cached && cached.items.length > 0 && sinceId === '0') {
      setSinceId(cached.items[0].notificationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = useQuery({
    queryKey: [...QKEY_POLL, sinceId],
    queryFn: () => fetchSince(sinceId),
    enabled: Boolean(accessToken),
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (!q.data) return;
    if (q.data.items.length > 0) {
      // Merge new items into the inbox cache so the slide-in panel sees them
      // without a separate refetch.
      qc.setQueryData<{ items: NotificationDto[]; unreadCount: number; nextCursor: string | null } | undefined>(
        QKEY_INBOX,
        (prev) => {
          if (!prev) return prev;
          const seen = new Set(prev.items.map((i) => i.notificationId));
          const merged = [...q.data.items.filter((i) => !seen.has(i.notificationId)).reverse(), ...prev.items];
          return { ...prev, items: merged, unreadCount: q.data.unreadCount };
        },
      );
      setSinceId(q.data.highWatermark);
    } else if (q.data.unreadCount !== undefined) {
      // Even with no new items, sync the count (other tab marked some read).
      qc.setQueryData<{ items: NotificationDto[]; unreadCount: number; nextCursor: string | null } | undefined>(
        QKEY_INBOX,
        (prev) => (prev ? { ...prev, unreadCount: q.data.unreadCount } : prev),
      );
    }
  }, [q.data, qc]);

  return useMemo(
    () => ({
      unreadCount: q.data?.unreadCount ?? 0,
      latestId: sinceId,
    }),
    [q.data?.unreadCount, sinceId],
  );
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) => markOneRead(notificationId),
    onSuccess: (updated) => {
      qc.setQueryData<{ items: NotificationDto[]; unreadCount: number; nextCursor: string | null } | undefined>(
        QKEY_INBOX,
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            items: prev.items.map((i) => (i.notificationId === updated.notificationId ? updated : i)),
            unreadCount: Math.max(0, prev.unreadCount - 1),
          };
        },
      );
    },
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => markAllRead(),
    onSuccess: () => {
      qc.setQueryData<{ items: NotificationDto[]; unreadCount: number; nextCursor: string | null } | undefined>(
        QKEY_INBOX,
        (prev) => {
          if (!prev) return prev;
          const now = new Date().toISOString();
          return {
            ...prev,
            items: prev.items.map((i) => (i.readAt ? i : { ...i, readAt: now })),
            unreadCount: 0,
          };
        },
      );
    },
  });
}
