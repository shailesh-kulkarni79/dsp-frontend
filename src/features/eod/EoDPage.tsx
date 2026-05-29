/**
 * End-of-Day closure page — Sprint 8.
 *
 * Route: /eod
 *
 * What dispatchers / managers see:
 *   - Top: station + date picker.
 *   - Readiness card: ✓ ready, or numbered list of blockers.
 *   - Action: "Close day". Disabled when not ready, unless force=true is checked.
 *   - Blocker subsections each have inline "fix" links (e.g., add exception for a
 *     missing driver, jump to dispatcher queue for pending sign-outs).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { StationSelect } from '@/components/common/StationSelect';
import { toast } from '@/lib/toast';
import { captureException, closeDay, getEodPreview, reopenClosure, type EodPreview } from './api';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function EoDPage() {
  const qc = useQueryClient();
  const [stationId, setStationId] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [force, setForce] = useState(false);
  const [forceNotes, setForceNotes] = useState('');
  const [exceptionFor, setExceptionFor] = useState<{ driverId: string; driverName: string } | null>(null);

  const enabled = !!stationId;

  const prevQ = useQuery({
    queryKey: ['eod-preview', stationId, operationDate],
    queryFn: () => getEodPreview(stationId, operationDate),
    enabled,
  });

  const closeM = useMutation({
    mutationFn: () => closeDay(stationId, operationDate, { force, notes: forceNotes.trim() || undefined }),
    onSuccess: () => {
      toast.success('Operation day closed.');
      qc.invalidateQueries({ queryKey: ['eod-preview', stationId, operationDate] });
      qc.invalidateQueries({ queryKey: ['eod-closures'] });
    },
    onError: (e) => {
      const err = e as { detail?: string; meta?: { blockers?: unknown } };
      toast.error(err.detail ?? 'Could not close.');
    },
  });

  const reopenM = useMutation({
    mutationFn: (closureId: string) => reopenClosure(closureId, 'Manager reopen — see audit log'),
    onSuccess: () => {
      toast.success('Closure reopened.');
      qc.invalidateQueries({ queryKey: ['eod-preview', stationId, operationDate] });
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Reopen failed.'),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">End-of-Day Closure</h1>
        <p className="text-sm text-slate-500">
          Close the operation day once every driver has a verified sign-out or a captured exception.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Station</label>
            <StationSelect value={stationId} autoSelectFirst onChange={({ stationId }) => setStationId(stationId)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Operation date</label>
            <Input type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button variant="outline" onClick={() => qc.invalidateQueries({ queryKey: ['eod-preview', stationId, operationDate] })}>
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>
        </div>
      </Card>

      {!enabled && (
        <Card className="p-8 text-center text-sm text-slate-500">Pick a station to see EoD readiness.</Card>
      )}

      {enabled && prevQ.isLoading && (
        <Card className="p-8 text-center text-sm text-slate-500">Loading readiness…</Card>
      )}

      {enabled && prevQ.isError && (
        <Card className="p-4 text-sm text-rose-700">
          {(prevQ.error as { detail?: string }).detail ?? 'Could not load EoD preview.'}
        </Card>
      )}

      {prevQ.data && (
        <>
          <ReadinessCard preview={prevQ.data} />
          <BlockerBreakdown
            preview={prevQ.data}
            onCaptureException={(d) => setExceptionFor(d)}
          />

          {/* Close action area */}
          {prevQ.data.status !== 'CLOSED' && (
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
                  Force-close (override soft blockers, audit-logged)
                </label>
                {force && (
                  <Input
                    className="md:max-w-md"
                    placeholder="Reason for force-close (recommended)"
                    value={forceNotes}
                    onChange={(e) => setForceNotes(e.target.value)}
                  />
                )}
              </div>
              <div className="mt-3">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={(!prevQ.data.ready && !force) || closeM.isPending}
                  onClick={() => closeM.mutate()}
                >
                  <ShieldCheck size={16} />
                  {closeM.isPending ? 'Closing…' : `Close ${operationDate}`}
                </Button>
                {!prevQ.data.ready && !force && (
                  <p className="mt-2 text-xs text-slate-500">
                    Resolve blockers above or check "Force-close" to override soft blockers.
                    Untriaged incidents and missing dispatch export are hard blockers — cannot be overridden.
                  </p>
                )}
              </div>
            </Card>
          )}

          {prevQ.data.status === 'CLOSED' && prevQ.data.closureId && (
            <Card className="p-4">
              <p className="text-sm text-slate-700">
                This operation day is <strong>CLOSED</strong> (#{prevQ.data.closureId}).
              </p>
              <div className="mt-3">
                <Button variant="outline" onClick={() => reopenM.mutate(prevQ.data!.closureId!)} disabled={reopenM.isPending}>
                  Reopen (manager only)
                </Button>
              </div>
            </Card>
          )}
        </>
      )}

      {exceptionFor && (
        <ExceptionDialog
          driver={exceptionFor}
          stationId={stationId}
          operationDate={operationDate}
          onClose={() => setExceptionFor(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['eod-preview', stationId, operationDate] });
            setExceptionFor(null);
          }}
        />
      )}
    </div>
  );
}

// ---------- Components ----------

function ReadinessCard({ preview }: { preview: EodPreview }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {preview.ready
            ? <CheckCircle2 className="text-emerald-600" size={22} />
            : <AlertTriangle className="text-amber-600" size={22} />}
          <h2 className="text-base font-semibold text-slate-900">
            {preview.ready ? 'Ready to close' : 'Blockers remaining'}
          </h2>
          <Badge tone={preview.status === 'CLOSED' ? 'ok' : preview.status === 'REOPENED' ? 'warn' : 'neutral'}>
            {preview.status}
          </Badge>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
        <Stat label="Assigned drivers" value={preview.counts.assignedDrivers} />
        <Stat label="Verified sign-outs" value={preview.counts.verifiedSignouts} tone="ok" />
        <Stat label="Exceptions" value={preview.counts.exceptions} tone={preview.counts.exceptions > 0 ? 'warn' : 'neutral'} />
        <Stat label="Pending" value={preview.counts.pendingSignouts} tone={preview.counts.pendingSignouts > 0 ? 'warn' : 'neutral'} />
        <Stat label="Untriaged incidents" value={preview.counts.untriagedIncidents} tone={preview.counts.untriagedIncidents > 0 ? 'bad' : 'neutral'} />
      </div>
    </Card>
  );
}

function Stat({ label, value, tone = 'neutral' }: { label: string; value: number; tone?: 'ok' | 'warn' | 'bad' | 'neutral' }) {
  const color =
    tone === 'ok' ? 'text-emerald-700'
      : tone === 'warn' ? 'text-amber-700'
      : tone === 'bad' ? 'text-rose-700'
      : 'text-slate-900';
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className={`text-xl font-semibold ${color}`}>{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

function BlockerBreakdown({
  preview, onCaptureException,
}: { preview: EodPreview; onCaptureException: (d: { driverId: string; driverName: string }) => void }) {
  const { blockers } = preview;

  if (preview.ready) {
    return null;
  }

  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-slate-900">Blockers</h3>

      {blockers.dispatchExportMissing && (
        <BlockerRow
          tone="bad"
          title="Dispatch sheet not exported"
          body="Open the Dispatch page and export the sheet (XLSX or PDF) for this roster — required before close."
          action={<Link to="/dispatch"><Button size="sm" variant="outline"><Send size={14} />Go to Dispatch</Button></Link>}
        />
      )}

      {blockers.untriagedIncidents.length > 0 && (
        <BlockerRow
          tone="bad"
          title={`${blockers.untriagedIncidents.length} untriaged incident(s)`}
          body="Set a severity on every incident before closing — open the dispatcher queue and use the triage buttons."
          action={<Link to="/signouts"><Button size="sm" variant="outline"><AlertTriangle size={14} />Triage</Button></Link>}
        />
      )}

      {blockers.pendingSignouts.length > 0 && (
        <BlockerRow
          tone="warn"
          title={`${blockers.pendingSignouts.length} sign-out(s) pending`}
          body="One or more sign-outs are SUBMITTED / REJECTED / REOPENED — verify or accept them in the queue."
          action={<Link to="/signouts"><Button size="sm" variant="outline"><ShieldCheck size={14} />Open queue</Button></Link>}
        />
      )}

      {blockers.missingSignouts.length > 0 && (
        <div className="mt-3">
          <div className="text-xs font-medium text-amber-700">
            {blockers.missingSignouts.length} driver(s) without verified sign-out or exception
          </div>
          <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200">
            {blockers.missingSignouts.map((d) => (
              <li key={d.driverId} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>{d.driverName}</span>
                <Button size="sm" variant="outline" onClick={() => onCaptureException(d)}>
                  Capture exception
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function BlockerRow({
  tone, title, body, action,
}: { tone: 'warn' | 'bad'; title: string; body: string; action: React.ReactNode }) {
  const colors =
    tone === 'bad' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-amber-200 bg-amber-50 text-amber-800';
  return (
    <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 ${colors}`}>
      <div>
        <div className="text-sm font-medium">{title}</div>
        <p className="text-xs">{body}</p>
      </div>
      <div>{action}</div>
    </div>
  );
}

function ExceptionDialog({
  driver, stationId, operationDate, onClose, onSaved,
}: {
  driver: { driverId: string; driverName: string };
  stationId: string;
  operationDate: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [reason, setReason] = useState<'NO_SHOW' | 'LEFT_MID_ROUTE' | 'DISPATCHER_OVERRIDE'>('NO_SHOW');
  const [notes, setNotes] = useState('');
  const m = useMutation({
    mutationFn: () => captureException(stationId, operationDate, { driverId: driver.driverId, reason, notes: notes.trim() }),
    onSuccess: () => {
      toast.success('Exception captured.');
      onSaved();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not capture exception.'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card className="w-full max-w-md p-5">
        <h3 className="text-base font-semibold text-slate-900">Capture sign-out exception</h3>
        <p className="mt-1 text-sm text-slate-600">
          Driver: <strong>{driver.driverName}</strong> · {operationDate}
        </p>
        <label className="mt-3 block text-xs font-medium text-slate-600">Reason</label>
        <select
          className="focus-ring mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
          value={reason}
          onChange={(e) => setReason(e.target.value as 'NO_SHOW' | 'LEFT_MID_ROUTE' | 'DISPATCHER_OVERRIDE')}
        >
          <option value="NO_SHOW">No-show — driver never reported</option>
          <option value="LEFT_MID_ROUTE">Left mid-route</option>
          <option value="DISPATCHER_OVERRIDE">Dispatcher override (other)</option>
        </select>
        <label className="mt-3 block text-xs font-medium text-slate-600">Notes (required)</label>
        <textarea
          className="focus-ring mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="What happened?"
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={notes.trim().length < 3 || m.isPending}>
            {m.isPending ? 'Saving…' : 'Capture exception'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
