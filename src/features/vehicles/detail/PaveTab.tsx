import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Plus, Star } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { listPaveForVehicle, paveTrend, recordPave } from '../api';
import { Sparkline } from './Sparkline';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'] as const;
function condTone(c: typeof CONDITIONS[number]) {
  return c === 'EXCELLENT' || c === 'GOOD' ? 'ok' : c === 'FAIR' ? 'warn' : 'bad';
}

interface FormValues { paveRating: string; driveScore: string; vehicleCondition: typeof CONDITIONS[number]; notes: string }

export function PaveTab({ vehicleId }: { vehicleId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const histQ = useQuery({ queryKey: ['pave-history', vehicleId], queryFn: () => listPaveForVehicle(vehicleId) });
  const trendQ = useQuery({ queryKey: ['pave-trend', vehicleId], queryFn: () => paveTrend(vehicleId, 90) });

  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: { vehicleCondition: 'GOOD' } as FormValues,
  });

  const mut = useMutation({
    mutationFn: (v: FormValues) => recordPave(vehicleId, {
      paveRating: Number(v.paveRating),
      driveScore: Number(v.driveScore),
      vehicleCondition: v.vehicleCondition,
      notes: v.notes || undefined,
    }),
    onSuccess: () => {
      toast.success('PAVE score recorded.');
      void qc.invalidateQueries({ queryKey: ['pave-history', vehicleId] });
      void qc.invalidateQueries({ queryKey: ['pave-trend', vehicleId] });
      void qc.invalidateQueries({ queryKey: ['vehicle', vehicleId] });
      reset();
      setOpen(false);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const trendPoints = (trendQ.data ?? []).map((p) => p.paveRating);
  const latest = histQ.data?.[0];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>PAVE rating</CardTitle>
            <Button size="sm" onClick={() => setOpen(true)}><Plus size={14} /> Record score</Button>
          </div>
        </CardHeader>
        <CardBody>
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Latest rating</div>
              <div className="mt-1 flex items-center gap-1">
                <Star size={20} className="text-amber-500" />
                <span className="text-3xl font-semibold tabular-nums text-slate-900">
                  {latest ? Number(latest.paveRating).toFixed(1) : '—'}
                </span>
                <span className="text-sm text-slate-500">/ 5.0</span>
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Drive score</div>
              <div className="mt-1 text-3xl font-semibold text-slate-900">{latest ? latest.driveScore : '—'}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Condition</div>
              <div className="mt-1">{latest ? <Badge tone={condTone(latest.vehicleCondition)}>{latest.vehicleCondition}</Badge> : '—'}</div>
            </div>
            <div className="ml-auto">
              <div className="text-xs uppercase tracking-wider text-slate-500">90-day trend</div>
              <Sparkline values={trendPoints} min={0} max={5} />
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader><CardTitle>History</CardTitle></CardHeader>
        {histQ.data && histQ.data.length === 0 && <div className="p-6 text-center text-sm text-slate-500">No PAVE scores yet.</div>}
        {histQ.data && histQ.data.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Recorded</Th>
                <Th>Rating</Th>
                <Th>Drive score</Th>
                <Th>Condition</Th>
                <Th>Notes</Th>
              </tr>
            </thead>
            <tbody>
              {histQ.data.map((p) => (
                <tr key={p.paveScoreId} className="hover:bg-slate-50">
                  <Td>{new Date(p.recordedAt).toLocaleString()}</Td>
                  <Td className="font-medium">{Number(p.paveRating).toFixed(1)}</Td>
                  <Td>{p.driveScore}</Td>
                  <Td><Badge tone={condTone(p.vehicleCondition)}>{p.vehicleCondition}</Badge></Td>
                  <Td>{p.notes ?? '—'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="Record PAVE score">
        <form onSubmit={handleSubmit((v) => mut.mutate(v))} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="paveRating">PAVE rating (0–5)</Label>
              <Input id="paveRating" type="number" step="0.1" min="0" max="5" required {...register('paveRating')} />
            </div>
            <div>
              <Label htmlFor="driveScore">Drive score (0–100)</Label>
              <Input id="driveScore" type="number" min="0" max="100" required {...register('driveScore')} />
            </div>
            <div className="col-span-2">
              <Label htmlFor="vehicleCondition">Condition</Label>
              <select id="vehicleCondition" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('vehicleCondition')}>
                {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Input id="notes" {...register('notes')} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Record</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
