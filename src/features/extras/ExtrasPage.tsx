import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { Can } from '@/components/common/Can';
import { StationSelect } from '@/components/common/StationSelect';
import { useDriversLookup } from '@/lib/lookups/hooks';
import {
  createExtra,
  deleteExtra,
  listExtras,
  listExtraTypes,
} from '@/features/adjustments/api';

const TABS = ['ALL', 'CALL_OFF', 'STANDBY', 'RESCUE', 'EXTRA', 'NO_SHOW', 'REPLACEMENT'] as const;

function isoDaysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}
function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function ExtrasPage() {
  const qc = useQueryClient();
  const [active, setActive] = useState<(typeof TABS)[number]>('ALL');
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(7));
  const [dateTo, setDateTo] = useState(todayIso());
  const [dialogOpen, setDialogOpen] = useState(false);

  const q = useQuery({
    queryKey: ['assignment-extras', { active, dateFrom, dateTo }],
    queryFn: () =>
      listExtras({
        extraCode: active === 'ALL' ? undefined : active,
        dateFrom,
        dateTo,
        pageSize: 200,
      }),
  });

  const delM = useMutation({
    mutationFn: (id: string) => deleteExtra(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assignment-extras'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Extras &amp; Standby</h1>
          <p className="text-sm text-slate-500">Call-offs, standby drivers, rescues, replacements and no-shows.</p>
        </div>
        <Can permission="adjustments.create">
          <Button onClick={() => setDialogOpen(true)}>
            <Plus size={16} /> New Entry
          </Button>
        </Can>
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setActive(t)}
              className={
                'focus-ring rounded-md border px-3 py-1.5 text-xs font-medium ' +
                (active === t
                  ? 'border-accent bg-accent text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
              }
            >
              {t.replace(/_/g, ' ')}
            </button>
          ))}
          <span className="mx-2 text-slate-300">|</span>
          <Label className="text-xs">From</Label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-40" />
          <Label className="text-xs">To</Label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-40" />
        </div>
      </Card>

      <Card>
        <Table>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Date</Th>
              <Th>Driver</Th>
              <Th>Route</Th>
              <Th>Notes</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr><Td colSpan={6} className="text-center text-slate-500">Loading…</Td></tr>
            )}
            {q.data?.items.length === 0 && (
              <tr><Td colSpan={6} className="text-center text-slate-500">No entries in this range.</Td></tr>
            )}
            {q.data?.items.map((x) => (
              <tr key={x.assignmentExtraId}>
                <Td>
                  <Badge tone={x.extraType.extraCode === 'CALL_OFF' || x.extraType.extraCode === 'NO_SHOW' ? 'bad' : 'neutral'}>
                    {x.extraType.extraCode.replace(/_/g, ' ')}
                  </Badge>
                </Td>
                <Td className="text-xs">{x.operationDate.slice(0, 10)}</Td>
                <Td className="text-xs">{x.driver ? `${x.driver.firstName} ${x.driver.lastName}` : '—'}</Td>
                <Td className="font-mono text-xs">
                  {x.rosterAssignment?.dailyRoutePlan.route.routeCode ?? '—'}
                </Td>
                <Td className="text-xs text-slate-600">{x.notes ?? ''}</Td>
                <Td className="text-right">
                  <Can permission="adjustments.create">
                    <button
                      onClick={() => delM.mutate(x.assignmentExtraId)}
                      className="focus-ring rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </Can>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <NewExtraDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}

function NewExtraDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [extraCode, setExtraCode] = useState('STANDBY');
  const [stationId, setStationId] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [driverId, setDriverId] = useState('');
  const [driverFilter, setDriverFilter] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const typesQ = useQuery({ queryKey: ['extra-types'], queryFn: listExtraTypes, enabled: open });
  const driversQ = useDriversLookup();

  const filteredDrivers = (driversQ.data ?? []).filter((d) => {
    if (!driverFilter) return true;
    return d.label.toLowerCase().includes(driverFilter.toLowerCase());
  });

  const m = useMutation({
    mutationFn: () => {
      if (!stationId) throw new Error('Pick a station.');
      return createExtra({
        extraCode,
        stationId: Number(stationId),
        operationDate,
        driverId: driverId ? Number(driverId) : undefined,
        notes: notes || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assignment-extras'] });
      setDriverId('');
      setDriverFilter('');
      setNotes('');
      onClose();
    },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <Dialog open={open} onClose={onClose} title="New Extra / Standby / Call-off">
      <div className="space-y-3">
        <div>
          <Label>Type</Label>
          <select
            value={extraCode}
            onChange={(e) => setExtraCode(e.target.value)}
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            {(typesQ.data ?? []).map((t) => (
              <option key={t.extraTypeId} value={t.extraCode}>
                {t.extraCode} — {t.description}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="extra-station">Station</Label>
            <StationSelect
              id="extra-station"
              value={stationId}
              autoSelectFirst
              onChange={({ stationId }) => setStationId(stationId)}
            />
          </div>
          <div>
            <Label>Date</Label>
            <Input type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label htmlFor="extra-driver">Driver (optional)</Label>
          <Input
            placeholder="Filter drivers…"
            value={driverFilter}
            onChange={(e) => setDriverFilter(e.target.value)}
            className="mb-1"
          />
          <select
            id="extra-driver"
            value={driverId}
            onChange={(e) => setDriverId(e.target.value)}
            disabled={driversQ.isLoading || driversQ.isError}
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
          >
            {driversQ.isLoading && <option value="">Loading drivers…</option>}
            {driversQ.isError && <option value="">Could not load drivers</option>}
            {!driversQ.isLoading && !driversQ.isError && (
              <>
                <option value="">— leave blank for unfilled slot —</option>
                {filteredDrivers.slice(0, 200).map((d) => (
                  <option key={d.driverId} value={d.driverId}>
                    {d.label}
                  </option>
                ))}
                {filteredDrivers.length === 0 && driverFilter && (
                  <option value="" disabled>
                    No drivers match "{driverFilter}".
                  </option>
                )}
              </>
            )}
          </select>
        </div>
        <div>
          <Label>Notes</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </div>
        {err && <p className="text-sm text-status-bad">{err}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={m.isPending || !stationId}>
            <Plus size={16} /> Add
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
