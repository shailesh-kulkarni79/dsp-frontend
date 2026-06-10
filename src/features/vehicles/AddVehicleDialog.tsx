import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { StationSelect } from '@/components/common/StationSelect';
import { createVehicle } from './api';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const TYPE_CODES = ['EDV', 'XL', 'SV', 'STEP_VAN', 'PRIME', 'TAYAL', 'KINGBEE'];
const STATUSES = ['ACTIVE', 'SPARE', 'MAINTENANCE', 'DOWN', 'RETIRED'] as const;

const Schema = z.object({
  vehicleCode: z.string().trim().min(1, 'Required').max(30),
  vehicleTypeCode: z.string().min(1, 'Pick a type'),
  // Station is required so vehicles are scoped to a station — rostering filters
  // by station, so a station-less vehicle is invisible to Auto-Assign.
  stationCode: z.string().min(1, 'Pick a station'),
  registration: z.string().trim().max(30).optional().or(z.literal('')),
  vin: z.string().trim().max(50).optional().or(z.literal('')),
  status: z.enum(STATUSES).default('ACTIVE'),
});
type FormValues = z.infer<typeof Schema>;

export function AddVehicleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  // StationSelect is value/onChange driven; mirror its stationId locally and
  // push the resolved stationCode into the form for validation + submit.
  const [stationId, setStationId] = useState('');
  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(Schema),
      defaultValues: { vehicleTypeCode: 'EDV', status: 'ACTIVE', stationCode: '' },
    });

  const mut = useMutation({
    mutationFn: (v: FormValues) => createVehicle({
      vehicleCode: v.vehicleCode,
      vehicleTypeCode: v.vehicleTypeCode,
      stationCode: v.stationCode,
      status: v.status,
      registration: v.registration || undefined,
      vin: v.vin || undefined,
    }),
    onSuccess: (v) => {
      toast.success(`${v.vehicleCode} added.`);
      void qc.invalidateQueries({ queryKey: ['vehicles'] });
      reset();
      setStationId('');
      onClose();
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  return (
    <Dialog open={open} onClose={onClose} title="Add vehicle">
      <form onSubmit={handleSubmit((v) => mut.mutate(v))} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="vehicleCode">Vehicle code</Label>
            <Input id="vehicleCode" placeholder="VAN010" {...register('vehicleCode')} aria-invalid={!!errors.vehicleCode} />
            {errors.vehicleCode && <p className="mt-1 text-xs text-rose-600">{errors.vehicleCode.message}</p>}
          </div>
          <div>
            <Label htmlFor="vehicleTypeCode">Type</Label>
            <select id="vehicleTypeCode" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('vehicleTypeCode')}>
              {TYPE_CODES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <Label htmlFor="station">Station</Label>
            <StationSelect
              id="station"
              value={stationId}
              autoSelectFirst
              onChange={({ stationId, stationCode }) => {
                setStationId(stationId);
                setValue('stationCode', stationCode, { shouldValidate: true });
              }}
            />
            {errors.stationCode && <p className="mt-1 text-xs text-rose-600">{errors.stationCode.message}</p>}
          </div>
          <div>
            <Label htmlFor="registration">Registration</Label>
            <Input id="registration" placeholder="ABC123" {...register('registration')} />
          </div>
          <div>
            <Label htmlFor="vin">VIN</Label>
            <Input id="vin" {...register('vin')} />
          </div>
          <div className="col-span-2">
            <Label htmlFor="status">Status</Label>
            <select id="status" className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" {...register('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Add vehicle'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
