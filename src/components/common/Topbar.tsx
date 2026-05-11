import { Bell, LogOut, User } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '@/lib/api/client';

export function Topbar() {
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const navigate = useNavigate();

  const onLogout = async () => {
    try {
      if (refreshToken) await apiClient.post('/auth/logout', { refreshToken });
    } catch {
      // ignore
    } finally {
      clear();
      navigate('/login');
    }
  };

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-5">
      <div className="text-sm text-slate-500">{today}</div>
      <div className="flex items-center gap-3">
        <button aria-label="Notifications" className="focus-ring relative rounded-md p-2 text-slate-600 hover:bg-slate-100">
          <Bell size={18} />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-status-bad" />
        </button>
        <div className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
            {(user?.fullName?.[0] ?? 'U').toUpperCase()}
          </div>
          <div className="hidden text-xs text-slate-700 md:block">{user?.fullName ?? 'User'}</div>
          <button onClick={onLogout} aria-label="Log out" className="focus-ring rounded-md p-1 text-slate-500 hover:bg-slate-100">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
