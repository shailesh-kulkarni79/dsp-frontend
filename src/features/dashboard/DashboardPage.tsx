import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AlertTriangle,
  ShieldCheck,
  Package,
  User,
  Truck,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';
import { getDispatchReadiness, type DispatchReadiness } from './api';
import { listEscalations, type EscalationDto } from '@/features/escalations/api';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'ok' | 'warn' | 'bad';

const CLOSURE_TONE: Record<string, Tone> = {
  CLOSED: 'ok',
  OPEN: 'warn',
  REOPENED: 'bad',
};

// Escalation severity (schema: INFO | WARN | ERROR | CRITICAL). One source of
// truth for ordering, labels and colors used across the escalations panel.
type Sev = 'CRITICAL' | 'ERROR' | 'WARN' | 'INFO';
const SEV_META: Record<Sev, {
  label: string;
  rank: number;
  badge: 'bad' | 'warn' | 'info' | 'neutral';
  chip: string;
  dot: string;
  accent: string;
}> = {
  CRITICAL: { label: 'Critical', rank: 0, badge: 'bad',  chip: 'bg-rose-100 text-rose-700',   dot: 'bg-rose-500',  accent: 'border-l-rose-500' },
  ERROR:    { label: 'High',     rank: 1, badge: 'bad',  chip: 'bg-rose-50 text-rose-600',    dot: 'bg-rose-400',  accent: 'border-l-rose-400' },
  WARN:     { label: 'Warning',  rank: 2, badge: 'warn', chip: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', accent: 'border-l-amber-400' },
  INFO:     { label: 'Info',     rank: 3, badge: 'info', chip: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500',  accent: 'border-l-blue-400' },
};
const SEV_ORDER: Sev[] = ['CRITICAL', 'ERROR', 'WARN', 'INFO'];

function sevOf(raw: string | undefined): Sev {
  const k = (raw ?? '').toUpperCase();
  return (k in SEV_META ? k : 'INFO') as Sev;
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const s = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const CHIP_TONE: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-600',
  ok: 'bg-emerald-100 text-emerald-700',
  warn: 'bg-amber-100 text-amber-700',
  bad: 'bg-rose-100 text-rose-700',
};

const BAR_TONE: Record<Tone, string> = {
  neutral: 'bg-slate-300',
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  bad: 'bg-rose-500',
};

// ---------------------------------------------------------------------------
// Stat tile — icon chip + value + optional progress bar + sub-line.
// ---------------------------------------------------------------------------

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'neutral',
  progress,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: Tone;
  progress?: number;
}) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardBody>
        <div className="flex items-center gap-3">
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', CHIP_TONE[tone])}>
            <Icon size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-500">{label}</div>
            <div className="text-2xl font-semibold leading-tight tabular-nums text-slate-900">{value}</div>
          </div>
        </div>
        {typeof progress === 'number' && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={cn('h-full rounded-full transition-all', BAR_TONE[tone])}
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        )}
        {sub && <div className="mt-2 text-xs text-slate-500">{sub}</div>}
      </CardBody>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Untapped (still-OPEN) escalations — highlighted at the very top. Polls 60s.
// ---------------------------------------------------------------------------

function OpenEscalationsBanner() {
  const { data, isLoading, isError } = useQuery<EscalationDto[]>({
    queryKey: ['escalations', 'open'],
    queryFn: () => listEscalations({ status: 'OPEN' }),
    refetchInterval: 60_000,
  });

  if (isLoading || isError) return null;
  const open = data ?? [];

  if (open.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
        <ShieldCheck size={18} /> All clear — no open escalations.
      </div>
    );
  }

  // Triage: count by severity, then sort most-severe-first, newest within.
  const counts = open.reduce<Record<Sev, number>>(
    (acc, e) => { const s = sevOf(e.severity); acc[s] += 1; return acc; },
    { CRITICAL: 0, ERROR: 0, WARN: 0, INFO: 0 },
  );
  const sorted = [...open].sort(
    (a, b) =>
      SEV_META[sevOf(a.severity)].rank - SEV_META[sevOf(b.severity)].rank ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const hasCritical = counts.CRITICAL > 0;
  const top = sorted.slice(0, 4);

  return (
    <Card className={cn('overflow-hidden', hasCritical && 'ring-1 ring-rose-200')}>
      {/* A loud top accent only when something is genuinely critical. */}
      {hasCritical && <div className="h-1 w-full bg-rose-500" />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', hasCritical ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700')}>
            <AlertTriangle size={17} aria-hidden />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">Open escalations</div>
            <div className="text-xs text-slate-500">{open.length} need action</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {SEV_ORDER.filter((s) => counts[s] > 0).map((s) => (
            <span key={s} className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', SEV_META[s].chip)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', SEV_META[s].dot)} />
              {counts[s]} {SEV_META[s].label}
            </span>
          ))}
          <Link to="/escalations" className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
            Open queue <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      <ul className="divide-y divide-slate-100">
        {top.map((e) => {
          const meta = SEV_META[sevOf(e.severity)];
          return (
            <li key={e.escalationId} className={cn('flex items-center gap-3 border-l-4 px-4 py-2.5', meta.accent)}>
              <Badge tone={meta.badge} className="w-16 shrink-0 justify-center">{meta.label}</Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-800">{e.title}</div>
                <div className="truncate text-xs text-slate-500">
                  {e.category}
                  {e.vehicleCode ? ` · ${e.vehicleCode}` : ''} · {timeAgo(e.createdAt)}
                </div>
              </div>
              <Link to="/escalations" className="shrink-0 text-xs font-medium text-accent hover:underline">
                View
              </Link>
            </li>
          );
        })}
      </ul>

      {open.length > top.length && (
        <Link
          to="/escalations"
          className="block border-t border-slate-100 px-4 py-2 text-center text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          +{open.length - top.length} more open escalation{open.length - top.length > 1 ? 's' : ''}
        </Link>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export function DashboardPage() {
  const { data, isLoading, isError } = useQuery<DispatchReadiness>({
    queryKey: ['dispatch-readiness'],
    queryFn: getDispatchReadiness,
    refetchInterval: 60_000, // keep the board live without a manual refresh
  });

  const signoutTotal = data
    ? data.signoutSummary.verified +
      data.signoutSummary.submitted +
      data.signoutSummary.rejected +
      data.signoutSummary.reopened +
      data.signoutSummary.draft
    : 0;
  const signoutNeedsAttention = data
    ? data.signoutSummary.submitted + data.signoutSummary.rejected + data.signoutSummary.reopened
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">
          Overview of operations{data?.operationDate ? ` for ${data.operationDate}` : ''}
        </p>
      </div>

      {/* Untapped (still-open) escalations — highlighted at the very top. */}
      <OpenEscalationsBanner />

      {isLoading && <div className="text-sm text-slate-500">Loading…</div>}
      {isError && <div className="text-sm text-rose-600">Could not load dispatch readiness.</div>}

      {data && (
        <>
          {/* Four meaningful tiles (was eight; redundant route/driver/sign-out tiles merged). */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              icon={Package}
              label="Routes assigned"
              value={`${data.assignedRoutes} / ${data.totalRoutes}`}
              progress={data.totalRoutes > 0 ? (data.assignedRoutes / data.totalRoutes) * 100 : 0}
              tone={
                data.totalRoutes === 0
                  ? 'neutral'
                  : data.unassignedRoutes > 0
                    ? 'warn'
                    : 'ok'
              }
              sub={
                data.totalRoutes === 0
                  ? 'No routes imported yet'
                  : data.unassignedRoutes > 0
                    ? `${data.unassignedRoutes} still unassigned`
                    : 'All routes assigned'
              }
            />
            <StatTile
              icon={User}
              label="Drivers available"
              value={`${data.availableDrivers} / ${data.totalDrivers}`}
              tone="ok"
              sub="Available / total active"
            />
            <StatTile
              icon={Truck}
              label="Vans available"
              value={data.vansAvailable}
              tone={data.vansAvailable === 0 ? 'warn' : 'neutral'}
              sub="Operable (ACTIVE / SPARE)"
            />
            <StatTile
              icon={CheckCircle2}
              label="Day closure"
              value={<Badge tone={CLOSURE_TONE[data.closureStatus] ?? 'neutral'}>{data.closureStatus}</Badge>}
              tone={CLOSURE_TONE[data.closureStatus] ?? 'neutral'}
              sub={
                signoutNeedsAttention > 0
                  ? `${signoutNeedsAttention} sign-out${signoutNeedsAttention > 1 ? 's' : ''} need attention`
                  : 'No sign-outs pending'
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Sign-out status</CardTitle>
                <span className="text-xs text-slate-400 tabular-nums">{signoutTotal} total</span>
              </CardHeader>
              <CardBody>
                <ul className="space-y-2 text-sm">
                  <SignoutRow label="Draft" value={data.signoutSummary.draft} tone="neutral" />
                  <SignoutRow label="Submitted (awaiting verify)" value={data.signoutSummary.submitted} tone="warn" />
                  <SignoutRow label="Verified" value={data.signoutSummary.verified} tone="ok" />
                  <SignoutRow label="Rejected" value={data.signoutSummary.rejected} tone="bad" />
                  <SignoutRow label="Reopened" value={data.signoutSummary.reopened} tone="bad" />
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
                  <ul className="space-y-2 text-sm">
                    {data.series.slice(-7).reverse().map((p) => {
                      const pct = p.total > 0 ? (p.assigned / p.total) * 100 : 0;
                      return (
                        <li key={p.date} className="flex items-center gap-3">
                          <span className="w-20 shrink-0 font-mono text-xs text-slate-500">{p.date}</span>
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <span
                              className={cn('block h-full rounded-full', p.unassigned > 0 ? 'bg-amber-400' : 'bg-emerald-500')}
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                          <span className="w-16 shrink-0 text-right text-xs tabular-nums text-slate-500">
                            <span className="text-emerald-700">{p.assigned}</span>/{p.total}
                          </span>
                        </li>
                      );
                    })}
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

function SignoutRow({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  const dot: Record<Tone, string> = {
    neutral: 'bg-slate-300',
    ok: 'bg-emerald-500',
    warn: 'bg-amber-500',
    bad: 'bg-rose-500',
  };
  const text: Record<Tone, string> = {
    neutral: 'text-slate-500',
    ok: 'text-emerald-700',
    warn: 'text-amber-700',
    bad: 'text-rose-700',
  };
  return (
    <li className="flex items-center justify-between">
      <span className="flex items-center gap-2 font-medium text-slate-800">
        <span className={cn('h-2 w-2 rounded-full', dot[tone])} /> {label}
      </span>
      <span className={cn('tabular-nums', text[tone])}>{value}</span>
    </li>
  );
}
