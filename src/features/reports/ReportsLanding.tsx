/**
 * ReportsLanding — Sprint 9.
 *
 * Card per report with a 1-line summary and a click-through to the detail
 * view. KPI tiles on each card pull live data on hover/view.
 */
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, ClipboardList, Truck, UserX, FileText } from 'lucide-react';
import {
  getAdjustmentTrend,
  getAttendanceTrend,
  getDispatchReadiness,
  getFleetUtilization,
} from './api';
import { getMonthlyBilling } from './billing/api';
import { getMonthlyDriverHours } from './driver-hours/api';

interface ReportCardProps {
  to: string;
  icon: typeof BarChart3;
  title: string;
  subtitle: string;
  kpi?: string;
  loading?: boolean;
}

function ReportCard({ to, icon: Icon, title, subtitle, kpi, loading }: ReportCardProps) {
  return (
    <Link
      to={to}
      className="focus-ring flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 hover:border-accent hover:shadow-sm"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <Icon size={16} className="text-accent" />
        {title}
      </div>
      <div className="text-2xl font-bold text-slate-900">
        {loading ? <span className="inline-block h-7 w-16 animate-pulse rounded bg-slate-200" /> : (kpi ?? '—')}
      </div>
      <div className="text-xs text-slate-500">{subtitle}</div>
    </Link>
  );
}

export function ReportsLanding() {
  const dispatchQ = useQuery({ queryKey: ['reports', 'dispatch-readiness'], queryFn: () => getDispatchReadiness() });
  const fleetQ = useQuery({ queryKey: ['reports', 'fleet-utilization'], queryFn: () => getFleetUtilization() });
  const attQ = useQuery({ queryKey: ['reports', 'attendance-trend'], queryFn: () => getAttendanceTrend() });
  const adjQ = useQuery({ queryKey: ['reports', 'adjustment-trend'], queryFn: () => getAdjustmentTrend() });

  const now = new Date();
  const billingQ = useQuery({
    queryKey: ['reports', 'billing', 'monthly-landing', now.getUTCFullYear(), now.getUTCMonth() + 1],
    queryFn: () => getMonthlyBilling({ year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }),
    retry: false,
  });
  const driverHoursQ = useQuery({
    queryKey: ['reports', 'driver-hours', 'monthly-landing', now.getUTCFullYear(), now.getUTCMonth() + 1],
    queryFn: () => getMonthlyDriverHours({ year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }),
    retry: false,
  });

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-xl font-semibold text-slate-800">Reports</h1>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <ReportCard
          to="/reports/dispatch-readiness"
          icon={BarChart3}
          title="Dispatch readiness"
          subtitle="Today's roster, sign-outs & closure"
          kpi={dispatchQ.data ? `${dispatchQ.data.assignedRoutes} / ${dispatchQ.data.totalRoutes}` : undefined}
          loading={dispatchQ.isLoading}
        />
        <ReportCard
          to="/reports/fleet-utilization"
          icon={Truck}
          title="Fleet utilization"
          subtitle="Rolling 14-day average"
          kpi={fleetQ.data ? `${fleetQ.data.summary.avgUtilizationPct}%` : undefined}
          loading={fleetQ.isLoading}
        />
        <ReportCard
          to="/reports/attendance-trend"
          icon={UserX}
          title="Attendance trend"
          subtitle="Call-offs / no-shows / extras"
          kpi={attQ.data ? `${attQ.data.summary.callOff + attQ.data.summary.noShow}` : undefined}
          loading={attQ.isLoading}
        />
        <ReportCard
          to="/reports/adjustment-trend"
          icon={ClipboardList}
          title="Adjustment trend"
          subtitle="Rolling 14-day adjustments"
          kpi={adjQ.data ? String(adjQ.data.summary.cancelled + adjQ.data.summary.reduced) : undefined}
          loading={adjQ.isLoading}
        />
        <ReportCard
          to="/reports/billing"
          icon={FileText}
          title="Monthly Amazon Billing"
          subtitle="Routes, packages, drivers, revenue"
          kpi={billingQ.data
            ? billingQ.data.report.summary.totalRevenue.toLocaleString(undefined, { style: 'currency', currency: 'USD' })
            : undefined}
          loading={billingQ.isLoading}
        />
        <ReportCard
          to="/reports/driver-hours"
          icon={ClipboardList}
          title="Monthly Driver Hours & OT"
          subtitle="Per-driver regular / overtime / total hours"
          kpi={driverHoursQ.data
            ? `${driverHoursQ.data.monthTotals.totalHours} h`
            : undefined}
          loading={driverHoursQ.isLoading}
        />
      </div>
    </div>
  );
}
