import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, FileText } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import {
  listDocuments,
  createDocument,
  deleteDocument,
  type DriverDocument,
} from './api';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const DOC_TYPES = ['CDL', 'MVR', 'DOT_CARD', 'MEDICAL_CARD', 'INSURANCE', 'BACKGROUND_CHECK', 'OTHER'] as const;

const Schema = z.object({
  documentType: z.enum(DOC_TYPES),
  documentNumber: z.string().trim().max(100).optional().or(z.literal('')),
  issueDate: z.string().optional().or(z.literal('')),
  expiryDate: z.string().optional().or(z.literal('')),
  fileUrl: z.string().url('Must be a valid URL.').optional().or(z.literal('')),
});
type FormValues = z.infer<typeof Schema>;

function tone(status: DriverDocument['status']) {
  switch (status) {
    case 'EXPIRED': return 'bad';
    case 'EXPIRING': return 'warn';
    case 'INVALID': return 'bad';
    default: return 'ok';
  }
}

export function DocumentsTab({ driverId }: { driverId: string }) {
  const qc = useQueryClient();
  const docsQ = useQuery({ queryKey: ['driver-documents', driverId], queryFn: () => listDocuments(driverId) });
  const [open, setOpen] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<FormValues>({ resolver: zodResolver(Schema), defaultValues: { documentType: 'CDL' } });

  const createMut = useMutation({
    mutationFn: (v: FormValues) => createDocument(driverId, {
      documentType: v.documentType,
      documentNumber: v.documentNumber || undefined,
      issueDate: v.issueDate || undefined,
      expiryDate: v.expiryDate || undefined,
      fileUrl: v.fileUrl || undefined,
    }),
    onSuccess: () => {
      toast.success('Document added.');
      void qc.invalidateQueries({ queryKey: ['driver-documents', driverId] });
      reset();
      setOpen(false);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteDocument(driverId, id),
    onSuccess: () => {
      toast.success('Document removed.');
      void qc.invalidateQueries({ queryKey: ['driver-documents', driverId] });
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Documents</CardTitle>
          <Button onClick={() => setOpen(true)} size="sm"><Plus size={14} /> Add document</Button>
        </div>
      </CardHeader>
      {docsQ.isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
      {docsQ.data && docsQ.data.length === 0 && (
        <div className="p-6 text-center text-sm text-slate-500">No documents on file.</div>
      )}
      {docsQ.data && docsQ.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Number</Th>
              <Th>Issued</Th>
              <Th>Expires</Th>
              <Th>Status</Th>
              <Th className="w-32 text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {docsQ.data.map((d) => (
              <tr key={d.driverDocumentId} className="hover:bg-slate-50">
                <Td className="font-medium">{d.documentType.replace(/_/g, ' ')}</Td>
                <Td>{d.documentNumber ?? '—'}</Td>
                <Td>{d.issueDate ? new Date(d.issueDate).toLocaleDateString() : '—'}</Td>
                <Td>{d.expiryDate ? new Date(d.expiryDate).toLocaleDateString() : '—'}</Td>
                <Td><Badge tone={tone(d.status)}>{d.status}</Badge></Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1">
                    {d.fileUrl && (
                      <a href={d.fileUrl} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" variant="ghost" aria-label="Open file"><FileText size={14} /></Button>
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => { if (confirm('Delete this document?')) deleteMut.mutate(d.driverDocumentId); }}
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Add document">
        <form onSubmit={handleSubmit((v) => createMut.mutate(v))} className="space-y-3" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="documentType">Type</Label>
              <select
                id="documentType"
                className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                {...register('documentType')}
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="documentNumber">Number</Label>
              <Input id="documentNumber" {...register('documentNumber')} />
            </div>
            <div>
              <Label htmlFor="issueDate">Issued</Label>
              <Input id="issueDate" type="date" {...register('issueDate')} />
            </div>
            <div>
              <Label htmlFor="expiryDate">Expires</Label>
              <Input id="expiryDate" type="date" {...register('expiryDate')} />
            </div>
            <div className="col-span-2">
              <Label htmlFor="fileUrl">File URL (optional)</Label>
              <Input id="fileUrl" placeholder="https://…" {...register('fileUrl')} aria-invalid={!!errors.fileUrl} />
              {errors.fileUrl && <p className="mt-1 text-xs text-rose-600">{errors.fileUrl.message}</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Add'}</Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
