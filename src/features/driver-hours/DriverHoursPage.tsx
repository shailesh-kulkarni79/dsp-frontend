/**
 * Driver Hours daily entry — Sprint 11.
 *
 * Dispatcher picks station + operation date, sees a row per assigned driver,
 * types start/end (HH:MM, station local) + unpaid break, hits Save.
 * Bulk-fill toolbar applies same in/out to checked rows.
 *
 * EoD lock: closureStatus === CLOSED → read-only banner. Reopen via EoD page.
 */
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useStationsLookup } from '@/lib/lookups/hooks';
import { toAppError } from '@/lib/api/errors';
import { AlertTriangle, Save } from 'lucide-react';
import {
  bulkFillDriverDays,
  listDriverDays,
  upsertDriverDay,
  type DriverDayRow,
} from './api';

const TODAY = new Date().toISOString().slice(0, 10);

function toHhmm(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface EditState { in: string; out: string; brk: string; notes: string; }

export function DriverHoursPage() {
  const qc = useQueryClient();
  const stations = useStationsLookup();
  const [stationId, setStationId] = useState<string>('');
  const [date, setDate] = useState<string>(TODAY);
  const [edits, setEdits] = useState<Record<string, EditState>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [bulkIn, setBulkIn] = useState('09:00');
  const [bulkOut, setBulkOut] = useState('17:00');
  const [bulkBrk, setBulkBrk] = useState('30');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!stationId && stations.data && stations.data.length > 0) {
      setStationId(stations.data[0]!.stationId);
    }
  }, [stationId, stations.data]);

  const stationIdNum = stationId ? Number(stationId) : undefined;
  const q = useQuery({
    queryKey: ['driver-days', stationIdNum, date],
    queryFn: () => listDriverDays(stationIdNum!, date),
    enabled: !!stationIdNum,
  });

  const closed = q.data?.closureStatus === 'CLOSED';

  // Seed edit state from server data
  useEffect(() => {
    if (!q.data) return;
    const next: Record<string, EditState> = {};
    for (const r of q.data.rows) {
      next[r.driverId] = {
        in: toHhmm(r.clockInTime),
        out: toHhmm(r.clockOutTime),
        brk: String(r.unpaidBreakMinutes ?? 0),
        notes: r.notes ?? '',
      };
    }
    setEdits(next);
    setSelected({});
  }, [q.data]);

  const upsertMut = useMutation({
    mutationFn: (row: DriverDayRow) => {
      const e = edits[row.driverId];
      return upsertDriverDay({
        driverId: Number(row.driverId),
        stationId: stationIdNum!,
        operationDate: date,
        clockInLocal: e?.in?.trim() || null,
        clockOutLocal: e?.out?.trim() || null,
        unpaidBreakMinutes: e?.brk ? Number(e.brk) : 0,
        notes: e?.notes?.trim() || null,
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['driver-days', stationIdNum, date] }),
    onError: (e) => setError(toAppError(e).message),
  });

  const bulkMut = useMutation({
    mutationFn: () => {
      const ids = Object.keys(selected).filter((k) => selected[k]).map((k) => Number(k));
      if (ids.length === 0) throw new Error('Select at least one driver to bulk-fill.');
      return bulkFillDriverDays({
        stationId: stationIdNum!,
        operationDate: date,
        driverIds: ids,
        clockInLocal: bulkIn,
        clockOutLocal: bulkOut,
        unpaidBreakMinutes: Number(bulkBrk || 0),
      });
    },
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['driver-days', stationIdNum, date] });
    },
    onError: (e) => setError(toAppError(e).message),
  });

  const selectedCount = useMemo(() => Object.values(selected).filter(Boolean).length, [selected]);

  return (
    <div className="space-y-4 p-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Driver Hours</h1>
        <p className="text-xs text-slate-500">
          Enter each driver's start and end time (station local). Hours are computed automatically and feed the Monthly Driver Hours report.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <Field label="Station">
          <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm">
            {(stations.data ?? []).map((s) => (
              <option key={s.stationId} value={s.stationId}>{s.stationCode} — {s.stationName}</option>
            ))}
          </select>
        </Field>
        <Field label="Operation date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
        </Field>
      </div>

      {closed && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>This operation day is CLOSED. Edits are blocked. Reopen on the End of Day page (Ops Manager).</div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {!closed && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-sm font-medium text-slate-700">Bulk fill {selectedCount > 0 ? `(${selectedCount})` : ''}</div>
          <Field label="Start"><input type="time" value={bulkIn} onChange={(e) => setBulkIn(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></Field>
          <Field label="End"><input type="time" value={bulkOut} onChange={(e) => setBulkOut(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></Field>
          <Field label="Break (min)"><input type="number" min="0" max="720" value={bulkBrk} onChange={(e) => setBulkBrk(e.target.value)} className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></Field>
          <button
            onClick={() => bulkMut.mutate()}
            disabled={bulkMut.isPending || selectedCount === 0}
            className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            Apply to selected
          </button>
        </div>
      )}

      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load: {toAppError(q.error).message}</div>}

      {q.data && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-2 py-2 w-8"></th>
                <th className="px-3 py-2">Driver</th>
                <th className="px-3 py-2 w-28">Start (HH:MM)</th>
                <th className="px-3 py-2 w-28">End (HH:MM)</th>
                <th className="px-3 py-2 w-24">Break (min)</th>
                <th className="px-3 py-2 w-20 text-right">Hours</th>
                <th className="px-3 py-2">Notes</th>
                <th className="px-3 py-2 w-24 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {q.data.rows.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-6 text-center text-sm text-slate-500">
                  No drivers for this station + date. Did you create a roster?
                </td></tr>
              )}
              {q.data.rows.map((r) => {
                const e = edits[r.driverId] ?? { in: '', out: '', brk: '0', notes: '' };
                return (
                  <tr key={r.driverId} className="border-t border-slate-100">
                    <td className="px-2 py-1.5">
                      <input
                        type="checkbox" disabled={closed}
                        checked={!!selected[r.driverId]}
                        onChange={(ev) => setSelected({ ...selected, [r.driverId]: ev.target.checked })}
                      />
                    </td>
                    <td className="px-3 py-1.5">{r.driverName}</td>
                    <td className="px-3 py-1.5">
                      <input type="time" disabled={closed} value={e.in}
                        onChange={(ev) => setEdits({ ...edits, [r.driverId]: { ...e, in: ev.target.value } })}
                        className="w-24 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="time" disabled={closed} value={e.out}
                        onChange={(ev) => setEdits({ ...edits, [r.driverId]: { ...e, out: ev.target.value } })}
                        className="w-24 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="number" min="0" max="720" disabled={closed} value={e.brk}
                        onChange={(ev) => setEdits({ ...edits, [r.driverId]: { ...e, brk: ev.target.value } })}
                        className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100" />
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono text-sm">{r.hoursWorked.toFixed(2)}</td>
                    <td className="px-3 py-1.5">
                      <input type="text" maxLength={500} disabled={closed} value={e.notes}
                        onChange={(ev) => setEdits({ ...edits, [r.driverId]: { ...e, notes: ev.target.value } })}
                        className="w-full rounded-md border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100" />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <button
                        disabled={closed || upsertMut.isPending}
                        onClick={() => upsertMut.mutate(r)}
                        className="focus-ring inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                      >
                        <Save size={12} /> Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
