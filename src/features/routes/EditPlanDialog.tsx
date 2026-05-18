import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { updatePlan, listServiceTypes } from './api';
import type { DailyRoutePlan } from './types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

const Schema = z.object({
  serviceTypeId: z.string().optional(),
  waveTime: z.string().trim().max(20).optional().or(z.literal('')),
  stagingLocation: z.string().trim().max(50).optional().or(z.literal('')),
  routeDurationMinutes: z.string().optional(),
  numZones: z.string().optional(),
  numPackages: z.string().optional(),
  numCommercialPackages: z.string().optional(),
});
type FormValues = z.infer<typeof Schema>;

interface Props { plan: DailyRoutePlan | null; onClose: () => void }

export function EditPlanDialog({ plan, onClose }: Props) {
  const qc = useQueryClient();
  const typesQ = useQuery({ queryKey: ['route-service-types'], queryFn: listServiceTypes, enabled: !!plan });
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  useEffect(() => {
    if (plan) {
      reset({
        serviceTypeId: plan.serviceTypeId ?? '',
        waveTime: plan.waveTime ?? '',
        stagingLocation: plan.stagingLocation ?? '',
        routeDurationMinutes: plan.routeDurationMinutes != null ? String(plan.routeDurationMinutes) : '',
        numZones: plan.numZones != null ? String(plan.numZones) : '',
        numPackages: plan.numPackages != null ? String(plan.numPackages) : '',
        numCommercialPackages: plan.numCommercialPackages != null ? String(plan.numCommercialPackages) : '',
      });
    }
  }, [plan, reset]);

  const mut = useMutation({
    mutationFn: (v: FormValues) => {
      if (!plan) throw new Error('no plan');
      return updatePlan(plan.dailyRoutePlanId, {
        serviceTypeId: v.serviceTypeId ? Number(v.serviceTypeId) : undefined,
        waveTime: v.waveTime,
        stagingLocation: v.stagingLocation,
        routeDurationMinutes: v.routeDurationMinutes ? Number(v.routeDurationMinutes) : undefined,
        numZones: v.numZones ? Number(v.numZones) : undefined,
        numPackages: v.numPackages ? Number(v.numPackages) : undefined,
        numCommercialPackages: v.numCommercialPackages ? Number(v.numCommercialPackages) : undefined,
      });
    },
    onSuccess: () => {
      toast.success('Plan updated.');
      void qc.invalidateQueries({ queryKey: ['daily-route-plans'] });
      onClose();
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  if (!plan) return null;

  return (
    <Dialog open={!!plan} onClose={onClose} title={`Edit ${plan.route.routeCode} · ${new Date(plan.operationDate).toLocaleDateString()}`} size="md">
      <form onSubmit={handleSubmit((v) => mut.mutate(v))} className="space-y-3">
        <div>
          <Label htmlFor="serviceTypeId">Service type</Label>
          <select
            id="serviceTypeId"
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            {...register('serviceTypeId')}
          >
            <option value="">— Unset —</option>
            {(typesQ.data ?? []).map((t) => (
              <option key={t.serviceTypeId} value={t.serviceTypeId}>{t.serviceTypeName}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="waveTime">Wave</Label>
            <Input id="waveTime" placeholder="10:20 AM" {...register('waveTime')} />
          </div>
          <div>
            <Label htmlFor="stagingLocation">Staging</Label>
            <Input id="stagingLocation" placeholder="STG.A.1" {...register('stagingLocation')} />
          </div>
          <div>
            <Label htmlFor="routeDurationMinutes">Duration (min)</Label>
            <Input id="routeDurationMinutes" type="number" min="0" {...register('routeDurationMinutes')} />
          </div>
          <div>
            <Label htmlFor="numZones">Zones</Label>
            <Input id="numZones" type="number" min="0" {...register('numZones')} />
          </div>
          <div>
            <Label htmlFor="numPackages">Packages</Label>
            <Input id="numPackages" type="number" min="0" {...register('numPackages')} />
          </div>
          <div>
            <Label htmlFor="numCommercialPackages">Commercial packages</Label>
            <Input id="numCommercialPackages" type="number" min="0" {...register('numCommercialPackages')} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
