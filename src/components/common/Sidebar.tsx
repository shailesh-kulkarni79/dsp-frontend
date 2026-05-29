import { useState } from 'react';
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
  ShieldOff,
  CheckCircle2,
  BarChart3,
  Settings,
  ChevronDown,
  KeyRound,
  Database,
  FileText,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  perm: string;
}

const mainItems: NavItem[] = [
  { to: '/dashboard',   label: 'Dashboard',         icon: LayoutDashboard, perm: 'dashboard.view' },
  { to: '/drivers',     label: 'Drivers',           icon: Users,           perm: 'drivers.view' },
  { to: '/vehicles',    label: 'Vehicles',          icon: Truck,           perm: 'vehicles.view' },
  { to: '/routes',      label: 'Routes',            icon: Map,             perm: 'routes.view' },
  { to: '/rostering',   label: 'Rostering',         icon: ClipboardList,   perm: 'rostering.view' },
  { to: '/dispatch',    label: 'Dispatch',          icon: Send,            perm: 'dispatch.view' },
  { to: '/extras',      label: 'Extras & Standby',  icon: UserPlus,        perm: 'drivers.view' },
  { to: '/adjustments', label: 'Route Adjustments', icon: RefreshCw,       perm: 'adjustments.view' },
  { to: '/signouts',    label: 'Sign-Outs',         icon: ShieldOff,       perm: 'signout.read-station' },
  { to: '/eod',         label: 'End of Day',        icon: CheckCircle2,    perm: 'eod.preview' },
  { to: '/driver-hours', label: 'Driver Hours',     icon: ClipboardList,   perm: 'driverday.write' },
  { to: '/pave',        label: 'PAVE Tracker',      icon: ShieldCheck,     perm: 'vehicles.view' },
  { to: '/reports',     label: 'Reports',           icon: BarChart3,       perm: 'reports.view' },
  { to: '/audit',       label: 'Audit log',         icon: FileText,        perm: 'audit.view' },
];

const settingsItems: NavItem[] = [
  { to: '/admin/users',       label: 'Users',       icon: Users,    perm: 'users.manage' },
  { to: '/admin/roles',       label: 'Roles',       icon: KeyRound, perm: 'users.manage' },
  { to: '/admin/master-data', label: 'Master Data', icon: Database, perm: 'users.manage' },
  { to: '/admin/rate-cards',  label: 'Rate Card',   icon: FileText, perm: 'ratecard.manage' },
  { to: '/admin/pay-period',  label: 'Pay Period',  icon: ClipboardList, perm: 'payperiod.config' },
];

interface SidebarProps {
  permissions: string[];
}

export function Sidebar({ permissions }: SidebarProps) {
  const has = (perm: string) => permissions.includes(perm);
  const visibleSettings = settingsItems.filter((i) => has(i.perm));
  const [settingsOpen, setSettingsOpen] = useState(true);

  const linkClasses = ({ isActive }: { isActive: boolean }) =>
    cn(
      'focus-ring flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-fg',
      isActive ? 'bg-accent text-white' : 'hover:bg-slate-800/60',
    );

  return (
    <aside className="sticky top-0 hidden h-screen max-h-screen w-60 shrink-0 flex-col bg-sidebar md:flex">
      <div className="flex items-center gap-2 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white font-bold">D</div>
        <div className="text-sidebar-fg">
          <div className="text-sm font-semibold leading-tight">DSP Ops</div>
          <div className="text-xs text-sidebar-muted">Portal</div>
        </div>
      </div>
      <nav className="mt-2 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {mainItems.filter((i) => has(i.perm)).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClasses}>
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}

        {visibleSettings.length > 0 && (
          <>
            <button
              onClick={() => setSettingsOpen((o) => !o)}
              className="focus-ring mt-2 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-muted hover:bg-slate-800/60 hover:text-sidebar-fg"
              aria-expanded={settingsOpen}
            >
              <Settings size={18} />
              <span className="flex-1 text-left">Settings</span>
              <ChevronDown size={14} className={cn('transition-transform', settingsOpen && 'rotate-180')} />
            </button>
            {settingsOpen && (
              <div className="ml-3 mt-1 space-y-0.5 border-l border-slate-800/80 pl-3">
                {visibleSettings.map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} className={linkClasses}>
                    <Icon size={16} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </>
        )}
      </nav>
    </aside>
  );
}
