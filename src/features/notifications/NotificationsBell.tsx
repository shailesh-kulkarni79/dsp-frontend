/**
 * NotificationsBell — Sprint 9.
 *
 * Topbar widget: bell icon with unread count badge. Opens the
 * <NotificationsPanel /> slide-in. Polling is driven from inside this
 * component so it activates as soon as the layout renders (after login).
 */
import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useNotificationsPoll } from './hooks';
import { NotificationsPanel } from './NotificationsPanel';

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const { unreadCount } = useNotificationsPoll();

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        onClick={() => setOpen((v) => !v)}
        className="focus-ring relative rounded-md p-2 text-slate-600 hover:bg-slate-100"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      <NotificationsPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
