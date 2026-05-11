import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Truck,
  Users,
  Map,
  ClipboardList,
  Send,
  UserPlus,
  RefreshCw,
  ShieldCheck,
  BarChart3,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/cn';

const items = [
  { to: '/dashboard',        label: 'Dashboard',         icon: LayoutDashboard, perm: 'dashboard.view' },
  { to: '/drivers',          label: 'Drivers',           icon: Users,           perm: 'drivers.view' },
  { to: '/vehicles',         label: 'Vehicles',          icon: Truck,           perm: 'vehicles.view' },
  { to: '/routes',           label: 'Routes',            icon: Map,             perm: 'routes.view' },
  { to: '/rostering',        label: 'Rostering',         icon: ClipboardList,   perm: 'rostering.view' },
  { to: '/dispatch',         label: 'Dispatch',          icon: Send,            perm: 'dispatch.view' },
  { to: '/extras',           label: 'Extras & Standby',  icon: UserPlus,        perm: 'drivers.view' },
  { to: '/adjustments',      label: 'Route Adjustments', icon: RefreshCw,       perm: 'adjustments.view' },
  { to: '/pave',             label: 'PAVE Tracker',      icon: ShieldCheck,     perm: 'vehicles.view' },
  { to: '/reports',          label: 'Reports',           icon: BarChart3,       perm: 'reports.view' },
  { to: '/settings',         label: 'Settings',          icon: Settings,        perm: 'dashboard.view' },
];

interface SidebarProps {
  permissions: string[];
}

export function Sidebar({ permissions }: SidebarProps) {
  const has = (perm: string) => permissions.includes(perm);
  return (
    <aside className="hidden h-screen w-60 shrink-0 flex-col bg-sidebar md:flex">
      <div className="flex items-center gap-2 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white font-bold">D</div>
        <div className="text-sidebar-fg">
          <div className="text-sm font-semibold leading-tight">DSP Ops</div>
          <div className="text-xs text-sidebar-muted">Portal</div>
        </div>
      </div>
      <nav className="mt-2 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {items.filter((i) => has(i.perm)).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'focus-ring flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-fg',
                isActive ? 'bg-accent text-white' : 'hover:bg-slate-800/60',
              )
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
