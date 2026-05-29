import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getDispatchReadiness, type DispatchReadiness } from './api';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { cn } from '@/lib/cn';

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

const CLOSURE_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  CLOSED: 'ok',
  OPEN: 'warn',
  REOPENED: 'bad',
};

export function DashboardPage() {
  const { data, isLoading, isError } = useQuery<DispatchReadiness>({
    queryKey: ['dispatch-readiness'],
    queryFn: getDispatchReadiness,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">
          Overview of operations{data?.operationDate ? ` for ${data.operationDate}` : ''}
        </p>
      </div>

      {isLoading && <div className="text-sm text-slate-500">Loading…</div>}
      {isError && <div className="text-sm text-rose-600">Could not load dispatch readiness.</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Tile label="Total Routes" value={data.totalRoutes} />
            <Tile
              label="Assigned Routes"
              value={data.assignedRoutes}
              tone={data.totalRoutes > 0 && data.assignedRoutes === data.totalRoutes ? 'ok' : 'neutral'}
            />
            <Tile
              label="Unassigned Routes"
              value={data.unassignedRoutes}
              tone={data.unassignedRoutes > 0 ? 'warn' : 'ok'}
            />
            <Tile label="Vans Available" value={data.vansAvailable} />
            <Tile label="Total Drivers" value={data.totalDrivers} />
            <Tile label="Available Drivers" value={data.availableDrivers} tone="ok" />
            <Tile
              label="Sign-outs verified"
              value={`${data.signoutSummary.verified} / ${
                data.signoutSummary.verified +
                data.signoutSummary.submitted +
                data.signoutSummary.rejected +
                data.signoutSummary.reopened +
                data.signoutSummary.draft
              }`}
              tone={
                data.signoutSummary.submitted + data.signoutSummary.rejected + data.signoutSummary.reopened > 0
                  ? 'warn'
                  : 'ok'
              }
            />
            <Tile
              label="Closure"
              value={data.closureStatus}
              tone={CLOSURE_TONE[data.closureStatus] ?? 'neutral'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Sign-out status</CardTitle>
              </CardHeader>
              <CardBody>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">Draft</span>
                    <span className="tabular-nums text-slate-500">{data.signoutSummary.draft}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">Submitted (awaiting verify)</span>
                    <span className="tabular-nums text-amber-700">{data.signoutSummary.submitted}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">Verified</span>
                    <span className="tabular-nums text-emerald-700">{data.signoutSummary.verified}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">Rejected</span>
                    <span className="tabular-nums text-rose-700">{data.signoutSummary.rejected}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">Reopened</span>
                    <span className="tabular-nums text-rose-700">{data.signoutSummary.reopened}</span>
                  </li>
                </ul>
                <div className="mt-3">
                  <Link to="/signouts" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                    Open Sign-Outs queue <ArrowRight size={12} />
                  </Link>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Assignments — last 14 days</CardTitle>
              </CardHeader>
              <CardBody>
                {data.series.length === 0 ? (
                  <div className="text-sm text-slate-500">No roster history yet.</div>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {data.series.slice(-7).reverse().map((p) => (
                      <li key={p.date} className="flex items-center justify-between">
                        <span className="font-mono text-xs text-slate-600">{p.date}</span>
                        <span className="text-slate-500">
                          <span className="text-emerald-700">{p.assigned}</span> / {p.total}
                          {p.unassigned > 0 && (
                            <span className="ml-2 text-amber-700">({p.unassigned} unassigned)</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3">
                  <Link to="/reports/dispatch-readiness" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                    Open full report <ArrowRight size={12} />
                  </Link>
                </div>
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
