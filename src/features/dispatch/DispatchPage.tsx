import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, ShieldCheck, UploadCloud } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { Can } from '@/components/common/Can';
import { downloadDispatchXlsx, previewDispatch } from './api';

export function DispatchPage() {
  const qc = useQueryClient();
  const [rosterId, setRosterId] = useState('');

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
        <div className="flex items-end gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Roster ID</label>
            <Input value={rosterId} onChange={(e) => setRosterId(e.target.value)} placeholder="e.g. 1" className="w-32" />
          </div>
          {rosterId && (
            <>
              <Can permission="dispatch.export">
                <Button onClick={() => exportM.mutate()} disabled={exportM.isPending}>
                  <UploadCloud size={16} /> Download XLSX
                </Button>
              </Can>
              <Button variant="outline" onClick={() => window.print()}>
                <Send size={16} /> Print
              </Button>
            </>
          )}
        </div>
      </div>

      {!rosterId && (
        <Card className="p-8 text-center text-sm text-slate-500 no-print">
          Enter a Roster ID above to preview its dispatch sheet.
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
                <tr><Td colSpan={8} className="text-center text-status-bad">Could not load preview. Check the Roster ID.</Td></tr>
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
