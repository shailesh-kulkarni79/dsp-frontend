/**
 * Admin Escalations queue (Sprint D).
 *
 * Left: the queue (OPEN first, red until acted on), filterable by status.
 * Right: detail — per-recipient acknowledgement ("did Fleet AND Ops act?"),
 * the audit timeline, and actions (acknowledge / comment / resolve), gated by
 * the signed-in user's permissions.
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck, RefreshCw, Send, Truck, Megaphone } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/features/auth/store';
import {
  listEscalations,
  getEscalation,
  acknowledgeEscalation,
  commentEscalation,
  resolveEscalation,
  type EscalationStatus,
  type EscalationDto,
} from './api';

const STATUS_TONE: Record<string, 'bad' | 'warn' | 'ok' | 'neutral'> = {
  OPEN: 'bad',
  ACKNOWLEDGED: 'warn',
  RESOLVED: 'ok',
};

function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{status}</Badge>;
}

export function EscalationsPage() {
  const qc = useQueryClient();
  const permissions = useAuthStore((s) => s.user?.permissions ?? []);
  const can = (p: string) => permissions.includes(p);

  const [statusFilter, setStatusFilter] = useState<EscalationStatus | 'ALL'>('OPEN');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comment, setComment] = useState('');

  const listQuery = useQuery({
    queryKey: ['escalations', statusFilter],
    queryFn: () => listEscalations(statusFilter === 'ALL' ? {} : { status: statusFilter }),
  });

  const detailQuery = useQuery({
    queryKey: ['escalation', selectedId],
    queryFn: () => getEscalation(selectedId as string),
    enabled: !!selectedId,
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ['escalations'] });
    if (selectedId) qc.invalidateQueries({ queryKey: ['escalation', selectedId] });
  }

  const ackMut = useMutation({
    mutationFn: (id: string) => acknowledgeEscalation(id),
    onSuccess: () => {
      toast.success('Acknowledged.');
      invalidate();
    },
    onError: (e) => toast.error((e as { detail?: string; message?: string }).detail ?? 'Could not acknowledge.'),
  });

  const resolveMut = useMutation({
    mutationFn: (id: string) => resolveEscalation(id),
    onSuccess: () => {
      toast.success('Resolved.');
      invalidate();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not resolve.'),
  });

  const commentMut = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => commentEscalation(id, note),
    onSuccess: () => {
      setComment('');
      invalidate();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not add comment.'),
  });

  const rows = listQuery.data ?? [];
  const detail = detailQuery.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Megaphone className="h-5 w-5" aria-hidden /> Escalations
        </h1>
        <div className="flex gap-1">
          {(['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'ALL'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(s)}
            >
              {s}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => listQuery.refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Queue */}
        <Card>
          <CardHeader>
            <CardTitle>Queue ({rows.length})</CardTitle>
          </CardHeader>
          <CardBody className="space-y-2">
            {listQuery.isLoading && <p className="text-slate-500">Loading…</p>}
            {!listQuery.isLoading && rows.length === 0 && (
              <p className="text-slate-500">Nothing here. 🎉</p>
            )}
            {rows.map((e) => (
              <button
                key={e.escalationId}
                type="button"
                onClick={() => setSelectedId(e.escalationId)}
                className={
                  'w-full rounded-lg border p-3 text-left transition-colors ' +
                  (selectedId === e.escalationId
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200 hover:bg-slate-50')
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{e.title}</span>
                  <StatusBadge status={e.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <Badge tone="neutral">{e.category}</Badge>
                  {e.vehicleCode && (
                    <span className="inline-flex items-center gap-1">
                      <Truck className="h-3 w-3" aria-hidden /> {e.vehicleCode}
                    </span>
                  )}
                  <span>by {e.raisedBy ?? 'driver'}</span>
                  <RecipientChips e={e} />
                </div>
              </button>
            ))}
          </CardBody>
        </Card>

        {/* Detail */}
        <Card>
          <CardHeader>
            <CardTitle>{detail ? detail.title : 'Select an escalation'}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            {!selectedId && <p className="text-slate-500">Pick an item from the queue.</p>}
            {selectedId && detailQuery.isLoading && <p className="text-slate-500">Loading…</p>}

            {detail && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={detail.status} />
                  <Badge tone="neutral">{detail.category}</Badge>
                  {detail.vehicleCode && (
                    <Badge tone="info">
                      <Truck className="mr-1 h-3 w-3" aria-hidden /> {detail.vehicleCode}
                    </Badge>
                  )}
                </div>

                {detail.description && <p className="text-sm text-slate-700">{detail.description}</p>}
                <p className="text-xs text-slate-500">
                  Raised by {detail.raisedBy ?? 'driver'} · {new Date(detail.createdAt).toLocaleString()}
                </p>

                {/* Per-recipient acknowledgement */}
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Recipients</div>
                  <div className="space-y-1">
                    {detail.recipients.map((r) => (
                      <div key={r.roleCode} className="flex items-center justify-between text-sm">
                        <span>{r.roleCode}</span>
                        {r.acknowledged ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" aria-hidden /> acted
                            {r.actionNote ? ` — ${r.actionNote}` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600">
                            <AlertTriangle className="h-4 w-4" aria-hidden /> waiting
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  {can('escalation.acknowledge') && detail.status !== 'RESOLVED' && (
                    <Button size="sm" onClick={() => ackMut.mutate(detail.escalationId)} disabled={ackMut.isPending}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden /> Acknowledge
                    </Button>
                  )}
                  {can('escalation.resolve') && detail.status !== 'RESOLVED' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => resolveMut.mutate(detail.escalationId)}
                      disabled={resolveMut.isPending}
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden /> Resolve
                    </Button>
                  )}
                </div>

                {/* Timeline */}
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Timeline</div>
                  <ul className="space-y-1 text-sm">
                    {detail.events.map((ev, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-0.5 text-xs text-slate-400">
                          {new Date(ev.createdAt).toLocaleTimeString()}
                        </span>
                        <span>
                          <span className="font-medium">{ev.eventType}</span>
                          {ev.note ? ` — ${ev.note}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Comment */}
                {can('escalation.comment') && (
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder="Add a comment…"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <Button
                      size="sm"
                      disabled={!comment.trim() || commentMut.isPending}
                      onClick={() => commentMut.mutate({ id: detail.escalationId, note: comment.trim() })}
                    >
                      <Send className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function RecipientChips({ e }: { e: EscalationDto }) {
  const acted = e.recipients.filter((r) => r.acknowledged).length;
  const total = e.recipients.length;
  return (
    <span className={acted === total ? 'text-emerald-700' : 'text-rose-600'}>
      {acted}/{total} acted
    </span>
  );
}
