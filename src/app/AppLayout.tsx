import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { useAuthStore } from '@/features/auth/store';

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="flex min-h-screen">
      <Sidebar permissions={user?.permissions ?? []} />
      <div className="flex min-h-screen flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-x-hidden bg-slate-50 px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
