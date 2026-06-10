/**
 * Sprint E — Escalation Oversight Page (owner view).
 *
 * Route: /escalations/oversight (inside AppLayout, gated by escalation.oversight)
 *
 * Purpose: Shalini's "30 escalations — have Joe and Fleet acted or not?" view.
 * Read-only. Shows every escalation with:
 *   - Aging badge (hours since raised)
 *   - Per-recipient ACK pills (green = acted, red = waiting)
 *   - Urgency pulse on OPEN escalations older than 2 hours
 *
 * The existing GET /escalations endpoint already returns all data needed
 * (recipients[].acknowledged, createdAt). No new backend endpoint required.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Filter,
  Eye,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { listEscalations, type EscalationDto, type EscalationStatus } from './api';

// ---------- Helpers ----------

/** Hours elapsed since a UTC ISO timestamp. */
function agingHours(createdAt: string): number {
  return (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
}

/** OPEN + older than 2 hours → blinking red urgency. */
function isUrgent(e: EscalationDto): boolean {
  return e.status === 'OPEN' && agingHours(e.createdAt) >= 2;
}

function formatAge(createdAt: string): string {
  const h = agingHours(createdAt);
  if (h < 1) return `${Math.round(h * 60)}m ago`;
  if (h < 24) return `${Math.floor(h)}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function sortPriority(e: EscalationDto): number {
  if (e.status === 'OPEN') return 0;
  if (e.status === 'ACKNOWLEDGED') return 1;
  return 2;
}

const CATEGORY_COLORS: Record<string, string> = {
  VEHICLE:  'bg-red-100  text-red-800',
  SCHEDULE: 'bg-amber-100 text-amber-800',
  OTHER:    'bg-slate-100 text-slate-700',
};

const ROLE_LABELS: Record<string, string> = {
  FLEET_MANAGER: 'Fleet',
  OPS_MANAGER:   'Owner',
  DISPATCHER:    'Dispatcher',
};

// ---------- Sub-components ----------

function SummaryChip({ label, count, tone }: { label: string; count: number; tone: 'red' | 'amber' | 'green' | 'neutral' }) {
  const colors: Record<string, string> = {
    red:     'bg-red-100 text-red-800',
    amber:   'bg-amber-100 text-amber-800',
    green:   'bg-emerald-100 text-emerald-800',
    neutral: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className={`flex flex-col items-center rounded-xl px-4 py-2 ${colors[tone]}`}>
      <span className="text-xl font-bold tabular-nums">{count}</span>
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

function RecipientPill({
  roleCode,
  acknowledged,
  acknowledgedAt,
}: {
  roleCode: string;
  acknowledged: boolean;
  acknowledgedAt: string | null;
}) {
  const label = ROLE_LABELS[roleCode] ?? roleCode;
  const ageStr = acknowledgedAt ? formatAge(acknowledgedAt) : null;

  if (acknowledged) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3 w-3" aria-hidden />
        {label}{ageStr ? ` · ${ageStr}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 animate-pulse">
      <XCircle className="h-3 w-3" aria-hidden />
      {label} · waiting
    </span>
  );
}

function EscalationCard({ e }: { e: EscalationDto }) {
  const urgent = isUrgent(e);
  const age = formatAge(e.createdAt);
  const allActed = e.recipients.every((r) => r.acknowledged);
  const unactedCount = e.recipients.filter((r) => !r.acknowledged).length;

  return (
    <div
      className={`rounded-xl border bg-white shadow-sm overflow-hidden transition-shadow hover:shadow-md
        ${urgent ? 'border-red-400' : 'border-slate-200'}`}
    >
      {/* Left accent bar for urgency */}
      {urgent && <div className="h-1 w-full bg-red-500" />}

      <div className="p-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${CATEGORY_COLORS[e.category] ?? 'bg-slate-100 text-slate-700'}`}>
              {e.category}
            </span>
            <Badge tone={e.status === 'OPEN' ? 'bad' : e.status === 'ACKNOWLEDGED' ? 'warn' : 'ok'}>
              {urgent && <AlertTriangle className="mr-1 h-3 w-3 inline animate-pulse" aria-hidden />}
              {e.status}
            </Badge>
          </div>
          <span className="flex items-center gap-1 shrink-0 text-xs text-slate-400">
            <Clock className="h-3 w-3" aria-hidden />
            {age}
          </span>
        </div>

        {/* Title + driver */}
        <p className="mt-2 text-sm font-semibold text-slate-900 leading-snug">{e.title}</p>
        {e.raisedBy && (
          <p className="mt-0.5 text-xs text-slate-500">{e.raisedBy}{e.vehicleCode ? ` · ${e.vehicleCode}` : ''}</p>
        )}

        {/* Per-recipient ACK status */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {e.recipients.map((r) => (
            <RecipientPill
              key={r.roleCode}
              roleCode={r.roleCode}
              acknowledged={r.acknowledged}
              acknowledgedAt={r.acknowledgedAt}
            />
          ))}
        </div>

        {/* Summary line */}
        {e.recipients.length > 0 && (
          <p className="mt-2 text-xs text-slate-400">
            {allActed
              ? '✓ All recipients have acted'
              : `${unactedCount} of ${e.recipients.length} recipient${e.recipients.length > 1 ? 's' : ''} still waiting`}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------- Main page ----------

type CategoryFilter = 'ALL' | 'VEHICLE' | 'SCHEDULE' | 'OTHER';
type StatusFilter = 'ALL' | EscalationStatus;

export function EscalationOversightPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');

  const q = useQuery({
    queryKey: ['escalations-oversight', statusFilter, categoryFilter],
    queryFn: () =>
      listEscalations({
        ...(statusFilter !== 'ALL' ? { status: statusFilter as EscalationStatus } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter as 'VEHICLE' | 'SCHEDULE' | 'OTHER' } : {}),
      }),
    refetchInterval: 60_000,   // auto-refresh every minute
  });

  const items = (q.data ?? []).slice().sort((a, b) => {
    const pd = sortPriority(a) - sortPriority(b);
    if (pd !== 0) return pd;
    // Within same status: sort by urgency (age desc)
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // Summary counts (from full unfiltered data — recalculated below from items)
  const totalOpen    = items.filter((e) => e.status === 'OPEN').length;
  const totalAck     = items.filter((e) => e.status === 'ACKNOWLEDGED').length;
  const totalResolved = items.filter((e) => e.status === 'RESOLVED').length;
  const totalUrgent  = items.filter(isUrgent).length;

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Eye className="h-5 w-5 text-slate-600" aria-hidden />
            Escalation Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            All escalations — have your team acted?
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw size={13} className={q.isFetching ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>

      {/* Summary bar */}
      {q.data && (
        <div className="flex flex-wrap gap-3">
          <SummaryChip label="Total"    count={items.length}    tone="neutral" />
          <SummaryChip label="Open"     count={totalOpen}       tone="red"     />
          {totalUrgent > 0 && (
            <SummaryChip label="Urgent (>2h)" count={totalUrgent} tone="red" />
          )}
          <SummaryChip label="Partial"  count={totalAck}        tone="amber"   />
          <SummaryChip label="Resolved" count={totalResolved}   tone="green"   />
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-4 w-4 text-slate-400" aria-hidden />

        {/* Status filter */}
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(['ALL', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors
                ${statusFilter === s
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {s === 'ALL' ? 'All Status' : s}
            </button>
          ))}
        </div>

        {/* Category filter */}
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {(['ALL', 'VEHICLE', 'SCHEDULE', 'OTHER'] as CategoryFilter[]).map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors
                ${categoryFilter === c
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {c === 'ALL' ? 'All Types' : c}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {q.isError && (
        <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {(q.error as { detail?: string }).detail ?? 'Could not load escalations.'}
        </div>
      )}

      {/* Loading skeleton */}
      {q.isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {q.data && items.length === 0 && (
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" aria-hidden />
          <p className="mt-2 text-sm font-medium text-slate-700">No escalations match these filters.</p>
        </Card>
      )}

      {/* Escalation cards */}
      <div className="space-y-3">
        {items.map((e) => (
          <EscalationCard key={e.escalationId} e={e} />
        ))}
      </div>
    </div>
  );
}
