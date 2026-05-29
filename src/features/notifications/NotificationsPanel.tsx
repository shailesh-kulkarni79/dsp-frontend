/**
 * NotificationsPanel — Sprint 9.
 *
 * Slide-in panel from the right edge, anchored to the Topbar bell. Shows the
 * authenticated user's inbox (50 most recent rows). Click an item to mark it
 * read; "Mark all read" clears the badge.
 *
 * The panel renders inline (no portal) — it's mounted by Topbar so the bell
 * stays the single anchor. Click-outside collapses it.
 */
import { useEffect, useRef } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useMarkAllRead, useMarkRead, useNotificationsInbox } from './hooks';
import type { NotificationDto } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SEVERITY_DOT: Record<NotificationDto['severity'], string> = {
  INFO: 'bg-blue-500',
  WARN: 'bg-amber-500',
  ERROR: 'bg-red-500',
  CRITICAL: 'bg-red-700',
};

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.floor((now - then) / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

export function NotificationsPanel({ open, onClose }: Props) {
  const { data, isLoading, isError } = useNotificationsInbox();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // Defer so the click that opened the panel doesn't immediately close it.
    const t = setTimeout(() => document.addEventListener('mousedown', onClick), 0);
    document.addEventListener('keydown', onEsc);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Notifications"
      className="absolute right-4 top-14 z-40 mt-1 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
    >
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
        <div className="text-sm font-semibold text-slate-700">
          Notifications
          {data && data.unreadCount > 0 && (
            <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
              {data.unreadCount} unread
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => markAllRead.mutate()}
            disabled={!data || data.unreadCount === 0 || markAllRead.isPending}
            className="rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          >
            Mark all read
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <div className="max-h-[60vh] overflow-y-auto">
        {isLoading && <div className="p-6 text-center text-sm text-slate-500">Loading…</div>}
        {isError && (
          <div className="p-6 text-center text-sm text-red-600">Could not load notifications.</div>
        )}
        {data && data.items.length === 0 && (
          <div className="p-6 text-center text-sm text-slate-500">No notifications yet.</div>
        )}
        {data &&
          data.items.map((n) => (
            <button
              key={n.notificationId}
              type="button"
              onClick={() => !n.readAt && markRead.mutate(n.notificationId)}
              className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                n.readAt ? 'opacity-70' : ''
              }`}
            >
              <span
                className={`mt-1 inline-block h-2 w-2 flex-none rounded-full ${SEVERITY_DOT[n.severity] ?? 'bg-slate-400'}`}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-800">
                  {n.title}
                </span>
                {n.body && (
                  <span className="mt-0.5 line-clamp-2 block text-xs text-slate-600">{n.body}</span>
                )}
                <span className="mt-1 block text-xs text-slate-400">
                  {relativeTime(n.createdAt)}
                </span>
              </span>
              {!n.readAt && (
                <span aria-label="Unread" className="mt-1 flex-none">
                  <CheckCircle2 size={14} className="text-slate-300" />
                </span>
              )}
            </button>
          ))}
      </div>
    </div>
  );
}
