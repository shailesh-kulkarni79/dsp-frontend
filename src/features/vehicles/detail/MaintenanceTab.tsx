import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { listMaintenance, createMaintenance, deleteMaintenance } from '../api';
import type { MaintenanceRow } from '../types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const TYPES = ['SERVICE', 'REPAIR', 'INSPECTION', 'TYRES', 'BREAKDOWN', 'OTHER'] as const;
const STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;

function statusTone(s: MaintenanceRow['status']) {
  switch (s) {
    case 'COMPLETED': return 'ok';
    case 'IN_PROGRESS': return 'warn';
    case 'CANCELLED': return 'neutral';
    default: return 'info';
  }
}

interface FormValues {
  maintenanceType: MaintenanceRow['maintenanceType'];
  status: MaintenanceRow['status'];
  startDate: string;
  endDate: string;
  vendor: string;
  cost: string;
  notes: string;
}

export function MaintenanceTab({ vehicleId }: { vehicleId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const listQ = useQuery({ queryKey: ['vehicle-maintenance', vehicleId], queryFn: () => listMaintenance(vehicleId) });

  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: { maintenanceType: 'SERVICE', status: 'SCHEDULED' } as FormValues,
  });

  const mut = useMutation({
    mutationFn: (v: FormValues) => createMaintenance(vehicleId, {
      maintenanceType: v.maintenanceType,
      status: v.status,
      startDate: v.startDate || undefined,
      endDate: v.endDate || undefined,
      vendor: v.vendor || undefined,
      cost: v.cost ? Number(v.cost) : undefined,
      notes: v.notes || undefined,
    }),
    onSuccess: () => {
      toast.success('Maintenance recorded.');
      void qc.invalidateQueries({ queryKey: ['vehicle-maintenance', vehicleId] });
      reset();
      setOpen(false);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteMaintenance(vehicleId, id),
    onSuccess: () => {
      toast.success('Removed.');
      void qc.invalidateQueries({ queryKey: ['vehicle-maintenance', vehicleId] });
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Maintenance log</CardTitle>
          <Button size="sm" onClick={() => setOpen(true)}><Plus size={14} /> Add entry</Button>
        </div>
      </CardHeader>
      {listQ.data && listQ.data.length === 0 && <div className="p-6 text-center text-sm text-slate-500">No maintenance recorded.</div>}
      {listQ.data && listQ.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Status</Th>
              <Th>Period</Th>
              <Th>Vendor</Th>
              <Th>Cost</Th>
              <Th className="w-24 text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {listQ.data.map((m) => (
              <tr key={m.vehicleMaintenanceId} className="hover:bg-slate-50">
                <Td className="font-medium">{m.maintenanceType.replace('_', ' ')}</Td>
                <Td><Badge tone={statusTone(m.status)}>{m.status.replace('_', ' ')}</Badge></Td>
                <Td>
                  {m.startDate ? new Date(m.startDate).toLocaleDateString() : '—'}
                  {m.endDate ? ` → ${new Date(m.endDate).toLocaleDateString()}` : ''}
                </Td>
                <Td>{m.vendor ?? '—'}</Td>
                <Td>{m.cost ? `$${Number(m.cost).toFixed(2)}` : '—'}</Td>
                <Td className="text-right">
                  <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => { if (confirm('Delete this entry?')) delMut.mutate(m.vehicleMaintenanceId); }}>
                    <Trash2 size={14} />
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Add maintenance entry">
        <form onSubmit={handleSubmit((v) => mut.mutate(v))} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="maintenanceType">Type</Label>
              <select id="maintenanceType" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('maintenanceType')}>
                {TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <select id="status" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('status')}>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="startDate">Start</Label>
              <Input id="startDate" type="date" {...register('startDate')} />
            </div>
            <div>
              <Label htmlFor="endDate">End</Label>
              <Input id="endDate" type="date" {...register('endDate')} />
            </div>
            <div className="col-span-2">
              <Label htmlFor="vendor">Vendor</Label>
              <Input id="vendor" placeholder="Joe's Service Centre" {...register('vendor')} />
            </div>
            <div>
              <Label htmlFor="cost">Cost</Label>
              <Input id="cost" type="number" step="0.01" {...register('cost')} />
            </div>
          </div>
          <div>
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" {...register('notes')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Add entry</Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
