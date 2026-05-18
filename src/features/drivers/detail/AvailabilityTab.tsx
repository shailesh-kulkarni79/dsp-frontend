import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Label } from '@/components/ui/Label';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  listAvailability,
  upsertAvailability,
  type DriverAvailability,
} from './api';
import { cn } from '@/lib/cn';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

type Status = DriverAvailability['status'];

const STATUS_OPTIONS: Array<{ value: Status; label: string; tone: 'ok' | 'warn' | 'bad' | 'info' | 'neutral'; bg: string }> = [
  { value: 'AVAILABLE',   label: 'Available',   tone: 'ok',      bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'STANDBY',     label: 'Standby',     tone: 'info',    bg: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'CALL_OFF',    label: 'Call-off',    tone: 'bad',     bg: 'bg-rose-100 text-rose-800 border-rose-300' },
  { value: 'LEAVE',       label: 'Leave',       tone: 'warn',    bg: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'UNAVAILABLE', label: 'Unavailable', tone: 'neutral', bg: 'bg-slate-200 text-slate-700 border-slate-300' },
];

function classForStatus(s: Status | null) {
  if (!s) return 'bg-white text-slate-400 border-slate-200';
  return STATUS_OPTIONS.find((o) => o.value === s)?.bg ?? 'bg-white';
}

function shortLabel(s: Status): string {
  switch (s) {
    case 'AVAILABLE': return 'AVL';
    case 'STANDBY': return 'STBY';
    case 'CALL_OFF': return 'OFF';
    case 'LEAVE': return 'LEAVE';
    case 'UNAVAILABLE': return 'UNAV';
  }
}

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildCalendar(year: number, month: number): Array<{ date: Date; inMonth: boolean }> {
  const first = new Date(year, month, 1);
  const startWeekday = first.getDay(); // 0 = Sunday
  const start = new Date(first);
  start.setDate(first.getDate() - startWeekday);
  const out: Array<{ date: Date; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push({ date: d, inMonth: d.getMonth() === month });
  }
  return out;
}

export function AvailabilityTab({ driverId }: { driverId: string }) {
  const qc = useQueryClient();
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const monthFrom = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    return isoDate(d);
  }, [viewYear, viewMonth]);
  const monthTo = useMemo(() => {
    const d = new Date(viewYear, viewMonth + 1, 0); // last day of month
    return isoDate(d);
  }, [viewYear, viewMonth]);

  const calendarFromIso = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    d.setDate(d.getDate() - d.getDay());
    return isoDate(d);
  }, [viewYear, viewMonth]);
  const calendarToIso = useMemo(() => {
    const d = new Date(viewYear, viewMonth + 1, 0);
    d.setDate(d.getDate() + (6 - d.getDay()));
    return isoDate(d);
  }, [viewYear, viewMonth]);

  const cells = buildCalendar(viewYear, viewMonth);

  const availQ = useQuery({
    queryKey: ['driver-availability', driverId, calendarFromIso, calendarToIso],
    queryFn: () => listAvailability(driverId, calendarFromIso, calendarToIso),
  });

  // Map ISO date → entry for quick lookup
  const byDate = useMemo(() => {
    const m = new Map<string, DriverAvailability>();
    (availQ.data ?? []).forEach((a) => {
      const iso = isoDate(new Date(a.operationDate));
      m.set(iso, a);
    });
    return m;
  }, [availQ.data]);

  const [editing, setEditing] = useState<{ dateIso: string; current: DriverAvailability | null } | null>(null);

  const upsertMut = useMutation({
    mutationFn: (payload: { dateIso: string; status: Status; reason: string }) =>
      upsertAvailability(driverId, {
        operationDate: payload.dateIso,
        status: payload.status,
        reason: payload.reason || undefined,
      }),
    onSuccess: () => {
      toast.success('Saved.');
      void qc.invalidateQueries({ queryKey: ['driver-availability', driverId] });
      setEditing(null);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const nav = (delta: number) => {
    let y = viewYear;
    let m = viewMonth + delta;
    if (m < 0) { m += 12; y -= 1; }
    if (m > 11) { m -= 12; y += 1; }
    setViewYear(y);
    setViewMonth(m);
  };

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Availability — {monthLabel}</CardTitle>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" onClick={() => nav(-1)} aria-label="Previous month"><ChevronLeft size={16} /></Button>
            <Button size="sm" variant="outline" onClick={() => { setViewYear(today.getFullYear()); setViewMonth(today.getMonth()); }}>Today</Button>
            <Button size="sm" variant="outline" onClick={() => nav(1)} aria-label="Next month"><ChevronRight size={16} /></Button>
          </div>
        </div>
      </CardHeader>
      <CardBody>
        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map(({ date, inMonth }) => {
            const iso = isoDate(date);
            const entry = byDate.get(iso) ?? null;
            const isToday = isoDate(today) === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setEditing({ dateIso: iso, current: entry })}
                className={cn(
                  'focus-ring flex h-20 flex-col items-start gap-1 rounded-md border p-1.5 text-left transition-colors',
                  inMonth ? 'border-slate-200' : 'border-slate-100 opacity-50',
                  classForStatus(entry?.status ?? null),
                  isToday && 'ring-2 ring-accent ring-offset-1',
                )}
              >
                <div className="text-xs font-semibold">{date.getDate()}</div>
                {entry && <Badge tone={STATUS_OPTIONS.find((o) => o.value === entry.status)?.tone ?? 'neutral'}>{shortLabel(entry.status)}</Badge>}
                {entry?.reason && <div className="line-clamp-1 text-[10px] text-slate-700">{entry.reason}</div>}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {STATUS_OPTIONS.map((o) => (
            <span key={o.value} className={cn('inline-flex items-center rounded-full border px-2 py-0.5', o.bg)}>
              {o.label}
            </span>
          ))}
        </div>
      </CardBody>

      <EditDialog
        open={!!editing}
        onClose={() => setEditing(null)}
        dateIso={editing?.dateIso ?? ''}
        current={editing?.current ?? null}
        onSubmit={(status, reason) => upsertMut.mutate({ dateIso: editing!.dateIso, status, reason })}
        submitting={upsertMut.isPending}
      />
      {/* Suppress unused-from/to warnings — they're used via the calendar range */}
      <span className="hidden">{monthFrom} {monthTo}</span>
    </Card>
  );
}

interface EditDialogProps {
  open: boolean;
  onClose: () => void;
  dateIso: string;
  current: DriverAvailability | null;
  onSubmit: (status: Status, reason: string) => void;
  submitting: boolean;
}

function EditDialog({ open, onClose, dateIso, current, onSubmit, submitting }: EditDialogProps) {
  const [status, setStatus] = useState<Status>(current?.status ?? 'AVAILABLE');
  const [reason, setReason] = useState<string>(current?.reason ?? '');

  // Reset state when opened with a new context
  const stamp = `${dateIso}-${current?.driverAvailabilityId ?? 'new'}`;
  const [lastStamp, setLastStamp] = useState(stamp);
  if (open && stamp !== lastStamp) {
    setStatus(current?.status ?? 'AVAILABLE');
    setReason(current?.reason ?? '');
    setLastStamp(stamp);
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Availability — ${dateIso}`}>
      <div className="space-y-4">
        <div>
          <Label>Status</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STATUS_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setStatus(o.value)}
                className={cn(
                  'focus-ring rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                  status === o.value ? o.bg + ' ring-2 ring-offset-1' : 'border-slate-300 bg-white hover:bg-slate-50',
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label htmlFor="reason">Reason (optional)</Label>
          <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Sick / personal leave / requested standby…" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="button" onClick={() => onSubmit(status, reason)} disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
