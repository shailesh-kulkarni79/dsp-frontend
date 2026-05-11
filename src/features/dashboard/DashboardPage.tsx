import { useQuery } from '@tanstack/react-query';
import { getDispatchReadiness, type DispatchReadiness } from './api';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { Megaphone } from 'lucide-react';

interface TileProps {
  label: string;
  value: number | string;
  tone?: 'neutral' | 'ok' | 'warn' | 'bad';
  hint?: string;
}

function Tile({ label, value, tone = 'neutral', hint }: TileProps) {
  const toneStyles: Record<NonNullable<TileProps['tone']>, string> = {
    neutral: 'text-slate-900',
    ok: 'text-emerald-700',
    warn: 'text-amber-700',
    bad: 'text-rose-700',
  };
  return (
    <Card>
      <CardBody>
        <div className="text-sm font-medium text-slate-500">{label}</div>
        <div className={cn('mt-1 text-3xl font-semibold tabular-nums', toneStyles[tone])}>{value}</div>
        {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
      </CardBody>
    </Card>
  );
}

export function DashboardPage() {
  const { data, isLoading, isError } = useQuery<DispatchReadiness>({
    queryKey: ['dispatch-readiness'],
    queryFn: getDispatchReadiness,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">Overview of today’s operations</p>
      </div>

      {isLoading && <div className="text-sm text-slate-500">Loading…</div>}
      {isError && <div className="text-sm text-rose-600">Could not load dispatch readiness.</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Tile label="Total Routes" value={data.totalRoutes} />
            <Tile label="Assigned Routes" value={data.assignedRoutes} tone="ok" />
            <Tile label="Unassigned Routes" value={data.unassignedRoutes} tone={data.unassignedRoutes > 0 ? 'warn' : 'ok'} />
            <Tile label="Total Drivers" value={data.totalDrivers} />
            <Tile label="Available Drivers" value={data.availableDrivers} tone="ok" />
            <Tile label="Extras" value={data.extras} />
            <Tile label="Rescue" value={data.rescue} />
            <Tile label="Vans Available" value={data.vansAvailable} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Today’s schedule overview</CardTitle>
              </CardHeader>
              <CardBody>
                <ul className="space-y-2">
                  {data.scheduleBreakdown.map((s) => (
                    <li key={s.type} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800">{s.type}</span>
                      <span className="text-slate-500">{s.count} ({s.percent}%)</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Announcements</CardTitle>
              </CardHeader>
              <CardBody>
                <ul className="space-y-3">
                  {data.announcements.map((a) => (
                    <li key={a.id} className="flex items-start gap-2 text-sm text-slate-700">
                      <Megaphone size={16} className="mt-0.5 text-accent" />
                      <span>{a.text}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
