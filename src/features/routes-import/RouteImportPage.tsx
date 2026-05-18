import { useState, useRef, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UploadCloud, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { uploadBatch, commitBatch, listBatches } from '@/features/routes/api';
import type { RouteImportBatch } from '@/features/routes/types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';
import { cn } from '@/lib/cn';

function statusTone(s: RouteImportBatch['status']) {
  switch (s) {
    case 'COMMITTED': return 'ok';
    case 'VALIDATED': return 'info';
    case 'VALIDATING': return 'warn';
    default: return 'bad';
  }
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function RouteImportPage() {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [batch, setBatch] = useState<RouteImportBatch | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [stationCode, setStationCode] = useState('DKY4');
  const [cycleCode, setCycleCode] = useState('CYCLE_1');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [force, setForce] = useState(false);

  const historyQ = useQuery({ queryKey: ['route-batches'], queryFn: listBatches });

  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadBatch({ stationCode, cycleCode: cycleCode || undefined, operationDate, file }),
    onSuccess: (b) => {
      setBatch(b);
      void qc.invalidateQueries({ queryKey: ['route-batches'] });
      if (b.rowCountError > 0) {
        toast.info(`Parsed ${b.rowCountTotal} rows — ${b.rowCountError} error(s) to fix.`);
      } else {
        toast.success(`Parsed ${b.rowCountValid} rows cleanly — ready to commit.`);
      }
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const commitMut = useMutation({
    mutationFn: (id: string) => commitBatch(id, force),
    onSuccess: (b) => {
      setBatch(b);
      void qc.invalidateQueries({ queryKey: ['route-batches'] });
      void qc.invalidateQueries({ queryKey: ['daily-route-plans'] });
      toast.success(`Committed: ${b.createdCount} created, ${b.updatedCount} updated.`);
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
      // If conflict (existing plans for that date) and not forcing, prompt
      if (err.code === 'CONFLICT' && !force) {
        if (confirm(`${err.detail}\n\nRe-import with force=true to replace?`)) {
          setForce(true);
        }
      }
    },
  });

  const onPick = (f: File | null) => {
    if (!f) return;
    if (!/\.(csv|xlsx?)$/i.test(f.name)) {
      toast.error('Please upload a .csv or .xlsx file.');
      return;
    }
    uploadMut.mutate(f);
  };

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onPick(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationCode, cycleCode, operationDate]);

  const previewRows = batch?.validRowsJson?.slice(0, 25) ?? [];
  const errorRows = batch?.errorsJson?.slice(0, 100) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Day-of-Ops Import</h1>
        <p className="text-sm text-slate-500">
          Upload the Day-of-Ops file from the Amazon DSP Portal. We validate every row, you preview, then commit.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Import context</CardTitle></CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="stationCode">Station</Label>
              <Input id="stationCode" value={stationCode} onChange={(e) => setStationCode(e.target.value.toUpperCase())} placeholder="DKY4" />
            </div>
            <div>
              <Label htmlFor="cycleCode">Cycle (optional)</Label>
              <Input id="cycleCode" value={cycleCode} onChange={(e) => setCycleCode(e.target.value.toUpperCase())} placeholder="CYCLE_1" />
            </div>
            <div>
              <Label htmlFor="operationDate">Operation date</Label>
              <Input id="operationDate" type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 text-center transition-colors',
              isDragging ? 'border-accent bg-accent/5' : 'border-slate-300 hover:bg-slate-50',
            )}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
          >
            <UploadCloud className="mb-3 text-slate-400" size={36} />
            <div className="text-sm font-medium text-slate-900">
              {uploadMut.isPending ? 'Uploading…' : 'Drop a Day-of-Ops file here or click to choose'}
            </div>
            <div className="mt-1 text-xs text-slate-500">.csv or .xlsx. Required columns: Route Code, Service Type. Optional: Wave, Staging Location, Route Duration, Num Zones, Num Packages, Num Commercial Pkgs.</div>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => onPick(e.target.files?.[0] ?? null)}
            />
          </div>
        </CardBody>
      </Card>

      {batch && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-slate-500" />
                <CardTitle>{batch.sourceFilename}</CardTitle>
                <Badge tone={statusTone(batch.status)}>{batch.status}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  {batch.rowCountValid}/{batch.rowCountTotal} valid · {batch.rowCountError} error(s)
                </span>
                {force && <Badge tone="warn">FORCE = ON</Badge>}
                <Button
                  onClick={() => commitMut.mutate(batch.routeImportBatchId)}
                  disabled={
                    commitMut.isPending ||
                    batch.status === 'COMMITTED' ||
                    batch.rowCountValid === 0
                  }
                  title={batch.rowCountValid === 0 ? 'Fix errors and re-upload before committing.' : ''}
                >
                  {batch.status === 'COMMITTED'
                    ? <><CheckCircle2 size={16} /> Committed</>
                    : commitMut.isPending ? 'Committing…' : (force ? 'Force commit' : 'Commit import')}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardBody className="p-0">
            {batch.status === 'COMMITTED' && (
              <div className="m-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                {batch.createdCount} route plans created, {batch.updatedCount} updated.
              </div>
            )}

            {errorRows.length > 0 && (
              <div className="m-4 rounded-md border border-rose-200 bg-rose-50 p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-rose-800">
                  <AlertTriangle size={16} /> {batch.rowCountError} validation error(s) — first {errorRows.length} shown
                </div>
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-16">Row</Th>
                      <Th className="w-40">Column</Th>
                      <Th>Message</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {errorRows.map((e, i) => (
                      <tr key={i}>
                        <Td>{e.row}</Td>
                        <Td>{e.column ?? '—'}</Td>
                        <Td className="text-rose-800">{e.message}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}

            {previewRows.length > 0 && (
              <div className="m-4">
                <div className="mb-2 text-sm font-semibold text-slate-700">
                  Preview — first {previewRows.length} valid row(s)
                </div>
                <Table>
                  <thead>
                    <tr>
                      <Th>Route</Th>
                      <Th>Service type</Th>
                      <Th>Wave</Th>
                      <Th>Staging</Th>
                      <Th className="text-right">Pkgs</Th>
                      <Th className="text-right">Zones</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r, i) => (
                      <tr key={i}>
                        <Td className="font-medium">{r.RouteCode}</Td>
                        <Td className="text-xs">{r.ServiceType}</Td>
                        <Td>{r.Wave ?? '—'}</Td>
                        <Td>{r.StagingLocation ?? '—'}</Td>
                        <Td className="text-right">{r.NumPackages ?? '—'}</Td>
                        <Td className="text-right">{r.NumZones ?? '—'}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Recent imports</CardTitle></CardHeader>
        <CardBody className="p-0">
          {historyQ.data && historyQ.data.length === 0 && (
            <div className="p-6 text-center text-sm text-slate-500">No imports yet.</div>
          )}
          {historyQ.data && historyQ.data.length > 0 && (
            <Table>
              <thead>
                <tr>
                  <Th>File</Th>
                  <Th>Station</Th>
                  <Th>Op date</Th>
                  <Th>Uploaded</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Result</Th>
                </tr>
              </thead>
              <tbody>
                {historyQ.data.map((b) => (
                  <tr key={b.routeImportBatchId} onClick={() => setBatch(b)} className="cursor-pointer hover:bg-slate-50">
                    <Td className="font-medium">{b.sourceFilename}</Td>
                    <Td>{b.station.stationCode}</Td>
                    <Td>{new Date(b.operationDate).toLocaleDateString()}</Td>
                    <Td>{new Date(b.uploadedAt).toLocaleString()}</Td>
                    <Td><Badge tone={statusTone(b.status)}>{b.status}</Badge></Td>
                    <Td className="text-right">
                      {b.status === 'COMMITTED'
                        ? `+${b.createdCount} new · ↺${b.updatedCount}`
                        : b.rowCountError > 0 ? `${b.rowCountError} errors` : '—'}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
