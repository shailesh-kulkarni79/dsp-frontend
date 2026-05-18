import { useState, useRef, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UploadCloud, FileText, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { uploadFile, commitBatch, listBatches } from './api';
import type { SlingImportBatch } from './types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';
import { cn } from '@/lib/cn';

function statusTone(status: SlingImportBatch['status']) {
  switch (status) {
    case 'COMMITTED': return 'ok';
    case 'VALIDATED': return 'info';
    case 'VALIDATING': return 'warn';
    default: return 'bad';
  }
}

export function SlingImportPage() {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [batch, setBatch] = useState<SlingImportBatch | null>(null);
  const [isDragging, setDragging] = useState(false);

  const historyQ = useQuery({ queryKey: ['sling-imports'], queryFn: listBatches });

  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadFile(file),
    onSuccess: (b) => {
      setBatch(b);
      void qc.invalidateQueries({ queryKey: ['sling-imports'] });
      if (b.rowCountError > 0) {
        toast.info(`Parsed ${b.rowCountTotal} rows — ${b.rowCountError} error(s) to fix.`);
      } else {
        toast.success(`Parsed ${b.rowCountValid} rows cleanly — ready to commit.`);
      }
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const commitMut = useMutation({
    mutationFn: (id: string) => commitBatch(id),
    onSuccess: (b) => {
      setBatch(b);
      void qc.invalidateQueries({ queryKey: ['sling-imports'] });
      void qc.invalidateQueries({ queryKey: ['drivers'] });
      toast.success(`Committed: ${b.createdCount} created, ${b.updatedCount} updated.`);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const onPick = (f: File | null) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) {
      toast.error('Please upload a .csv file. XLSX support arrives in a later sprint.');
      return;
    }
    uploadMut.mutate(f);
  };

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onPick(file);
  }, []);

  const previewRows = batch?.validRowsJson?.slice(0, 25) ?? [];
  const errorRows = batch?.errorsJson?.slice(0, 100) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Sling Driver Import</h1>
        <p className="text-sm text-slate-500">
          Upload your Sling driver export CSV. We validate every row, you preview, then commit.
        </p>
      </div>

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
              {uploadMut.isPending ? 'Uploading…' : 'Drop a Sling CSV here or click to choose'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Expected columns: Position ID, First Name, Last Name, Email, Phone</div>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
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
                <Button
                  onClick={() => commitMut.mutate(batch.slingImportId)}
                  disabled={
                    commitMut.isPending ||
                    batch.status === 'COMMITTED' ||
                    batch.rowCountValid === 0
                  }
                  title={batch.rowCountValid === 0 ? 'Fix errors and re-upload before committing.' : ''}
                >
                  {batch.status === 'COMMITTED'
                    ? <><CheckCircle2 size={16} /> Committed</>
                    : commitMut.isPending ? 'Committing…' : 'Commit import'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardBody className="p-0">
            {batch.status === 'COMMITTED' && (
              <div className="m-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                {batch.createdCount} drivers created, {batch.updatedCount} updated.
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
                      <Th>Position ID</Th>
                      <Th>Name</Th>
                      <Th>Email</Th>
                      <Th>Phone</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r, i) => (
                      <tr key={i}>
                        <Td className="font-medium">{r.PositionId}</Td>
                        <Td>{r.FirstName} {r.LastName}</Td>
                        <Td>{r.Email ?? '—'}</Td>
                        <Td>{r.Phone ?? '—'}</Td>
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
        <CardHeader>
          <CardTitle>Recent imports</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {historyQ.isLoading && <div className="p-4 text-sm text-slate-500">Loading…</div>}
          {historyQ.data && historyQ.data.length === 0 && (
            <div className="p-6 text-center text-sm text-slate-500">No imports yet.</div>
          )}
          {historyQ.data && historyQ.data.length > 0 && (
            <Table>
              <thead>
                <tr>
                  <Th>File</Th>
                  <Th>Uploaded</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Rows</Th>
                  <Th className="text-right">Result</Th>
                </tr>
              </thead>
              <tbody>
                {historyQ.data.map((b) => (
                  <tr
                    key={b.slingImportId}
                    onClick={() => setBatch(b)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <Td className="font-medium">{b.sourceFilename}</Td>
                    <Td>{new Date(b.uploadedAt).toLocaleString()}</Td>
                    <Td><Badge tone={statusTone(b.status)}>{b.status}</Badge></Td>
                    <Td className="text-right">{b.rowCountValid}/{b.rowCountTotal}</Td>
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
