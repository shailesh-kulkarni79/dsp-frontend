import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, ShieldCheck, UploadCloud } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { Can } from '@/components/common/Can';
import { StationSelect } from '@/components/common/StationSelect';
import { useRostersLookup } from '@/lib/lookups/hooks';
import { downloadDispatchXlsx, previewDispatch } from './api';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * The user picks a Station + Operation Date; the dropdown below lists all
 * rosters matching that filter with their status. They never type a numeric
 * rosterId.
 */
export function DispatchPage() {
  const qc = useQueryClient();
  const [stationId, setStationId] = useState('');
  const [stationCode, setStationCode] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [rosterId, setRosterId] = useState('');

  const rostersQ = useRostersLookup(
    { stationCode: stationCode || undefined, operationDate: operationDate || undefined },
    !!stationCode,
  );

  const previewQ = useQuery({
    queryKey: ['dispatch-preview', rosterId],
    queryFn: () => previewDispatch(rosterId),
    enabled: !!rosterId,
  });

  const exportM = useMutation({
    mutationFn: () => downloadDispatchXlsx(rosterId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dispatch-preview', rosterId] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Dispatch Sheet</h1>
          <p className="text-sm text-slate-500">Preview, export to Excel, or print the dispatch sheet. Exporting locks the roster.</p>
        </div>
      </div>

      <Card className="p-4 no-print">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="dispatch-station">
              Station
            </label>
            <StationSelect
              id="dispatch-station"
              value={stationId}
              autoSelectFirst
              onChange={({ stationId, stationCode }) => {
                setStationId(stationId);
                setStationCode(stationCode);
                setRosterId('');
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Operation date</label>
            <Input
              type="date"
              value={operationDate}
              onChange={(e) => {
                setOperationDate(e.target.value);
                setRosterId('');
              }}
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="dispatch-roster">
              Roster
            </label>
            <select
              id="dispatch-roster"
              value={rosterId}
              onChange={(e) => setRosterId(e.target.value)}
              disabled={!stationCode || rostersQ.isLoading || rostersQ.isError}
              className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
            >
              {!stationCode && <option value="">Select a station first…</option>}
              {stationCode && rostersQ.isLoading && <option value="">Loading rosters…</option>}
              {stationCode && rostersQ.isError && <option value="">Could not load rosters</option>}
              {stationCode && !rostersQ.isLoading && !rostersQ.isError && (
                <>
                  <option value="">Select a roster…</option>
                  {rostersQ.data?.map((r) => (
                    <option key={r.rosterId} value={r.rosterId}>
                      {r.operationDate.slice(0, 10)} — {r.stationCode} — {r.status}
                      {r.assignmentCount > 0 ? ` (${r.assignmentCount} slots)` : ''}
                    </option>
                  ))}
                  {rostersQ.data?.length === 0 && (
                    <option value="" disabled>
                      No rosters for {stationCode} on {operationDate || 'any date'} — open one from the Rostering page first.
                    </option>
                  )}
                </>
              )}
            </select>
          </div>
        </div>

        {rosterId && (
          <div className="mt-3 flex items-center gap-2">
            <Can permission="dispatch.export">
              <Button onClick={() => exportM.mutate()} disabled={exportM.isPending}>
                <UploadCloud size={16} /> Download XLSX
              </Button>
            </Can>
            <Button variant="outline" onClick={() => window.print()}>
              <Send size={16} /> Print
            </Button>
            <p className="text-xs text-slate-500">
              Exporting the first time will <span className="font-medium">LOCK</span> the roster.
            </p>
          </div>
        )}
      </Card>

      {!rosterId && (
        <Card className="p-8 text-center text-sm text-slate-500 no-print">
          Pick a station, date, and roster above to preview the dispatch sheet.
        </Card>
      )}

      {rosterId && (
        <Card>
          <div className="border-b border-slate-100 px-4 py-3 no-print">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">
                Preview of {previewQ.data?.rowCount ?? '—'} routes (CANCELLED rows excluded).
              </span>
              {exportM.data && (
                <Badge tone="ok">
                  <ShieldCheck size={11} className="mr-1" /> exported v{exportM.data.version}
                </Badge>
              )}
            </div>
          </div>
          <Table>
            <thead>
              <tr>
                <Th>Route</Th>
                <Th>Wave</Th>
                <Th>Service</Th>
                <Th>Staging</Th>
                <Th>Driver</Th>
                <Th>Phone</Th>
                <Th>Vehicle</Th>
                <Th>Pkgs</Th>
              </tr>
            </thead>
            <tbody>
              {previewQ.isLoading && (
                <tr><Td colSpan={8} className="text-center text-slate-500">Loading…</Td></tr>
              )}
              {previewQ.error && (
                <tr><Td colSpan={8} className="text-center text-status-bad">Could not load preview. Check the roster status.</Td></tr>
              )}
              {previewQ.data?.items.length === 0 && (
                <tr><Td colSpan={8} className="text-center text-slate-500">No dispatchable routes.</Td></tr>
              )}
              {previewQ.data?.items.map((r, i) => (
                <tr key={`${r.routeCode}-${i}`}>
                  <Td className="font-mono text-xs">{r.routeCode}</Td>
                  <Td className="text-xs">{r.wave}</Td>
                  <Td className="text-xs">{r.serviceType}</Td>
                  <Td className="text-xs">{r.staging}</Td>
                  <Td className="text-xs">{r.driverName}</Td>
                  <Td className="text-xs">{r.driverPhone}</Td>
                  <Td className="font-mono text-xs">{r.vehicleCode}</Td>
                  <Td className="text-xs">{r.packages}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body, html { background: white !important; }
          aside, header, nav, .sidebar, .topbar { display: none !important; }
        }
      `}</style>
    </div>
  );
}
