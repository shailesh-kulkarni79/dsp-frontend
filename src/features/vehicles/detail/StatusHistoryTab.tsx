import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { listStatusHistory, changeStatus } from '../api';
import type { Vehicle, VehicleStatusHistoryRow } from '../types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';
import { RefreshCw } from 'lucide-react';

const STATUSES = ['ACTIVE', 'SPARE', 'MAINTENANCE', 'DOWN', 'RETIRED'] as const;

function statusTone(s: VehicleStatusHistoryRow['status']) {
  switch (s) {
    case 'ACTIVE': return 'ok';
    case 'SPARE': return 'info';
    case 'MAINTENANCE': return 'warn';
    case 'DOWN': return 'bad';
    case 'RETIRED': return 'neutral';
  }
}

interface Props { vehicleId: string; currentStatus: Vehicle['status'] }

export function StatusHistoryTab({ vehicleId, currentStatus }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const histQ = useQuery({ queryKey: ['vehicle-status-history', vehicleId], queryFn: () => listStatusHistory(vehicleId) });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<{ status: Vehicle['status']; reason: string }>({
    defaultValues: { status: currentStatus, reason: '' },
  });

  const mut = useMutation({
    mutationFn: (v: { status: Vehicle['status']; reason: string }) => changeStatus(vehicleId, v.status, v.reason || undefined),
    onSuccess: () => {
      toast.success('Status changed.');
      void qc.invalidateQueries({ queryKey: ['vehicle', vehicleId] });
      void qc.invalidateQueries({ queryKey: ['vehicle-status-history', vehicleId] });
      void qc.invalidateQueries({ queryKey: ['vehicles'] });
      reset();
      setOpen(false);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Status history</CardTitle>
          <Button size="sm" onClick={() => setOpen(true)}><RefreshCw size={14} /> Change status</Button>
        </div>
      </CardHeader>
      <CardBody>
        {histQ.isLoading && <div className="text-sm text-slate-500">Loading…</div>}
        {histQ.data && histQ.data.length > 0 ? (
          <ol className="relative ml-3 border-l border-slate-200">
            {histQ.data.map((h) => (
              <li key={h.vehicleStatusHistoryId} className="mb-4 ml-4">
                <div className="absolute -left-1.5 h-3 w-3 rounded-full border border-white bg-accent" />
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(h.status)}>{h.status}</Badge>
                  <span className="text-xs text-slate-500">{new Date(h.effectiveFrom).toLocaleString()}</span>
                  {h.effectiveTo && (
                    <span className="text-xs text-slate-400">→ {new Date(h.effectiveTo).toLocaleString()}</span>
                  )}
                </div>
                {h.reason && <div className="mt-1 text-sm text-slate-700">{h.reason}</div>}
              </li>
            ))}
          </ol>
        ) : (
          histQ.data && <div className="text-sm text-slate-500">No history yet.</div>
        )}
      </CardBody>

      <Dialog open={open} onClose={() => setOpen(false)} title="Change vehicle status">
        <form onSubmit={handleSubmit((v) => mut.mutate(v))} className="space-y-3">
          <div>
            <Label htmlFor="status">New status</Label>
            <select id="status" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="reason">Reason</Label>
            <Input id="reason" placeholder="Annual service / Light out / Returned to active fleet…" {...register('reason')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Change status'}</Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
