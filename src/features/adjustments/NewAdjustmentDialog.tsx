import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { StationSelect } from '@/components/common/StationSelect';
import { useRoutePlansLookup } from '@/lib/lookups/hooks';
import { createAdjustment, listAdjustmentTypes } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * The user picks a Station + Operation Date, which filters a dropdown of
 * active route plans. They never see or type the internal daily_route_plan_id.
 */
export function NewAdjustmentDialog({ open, onClose }: Props) {
  const qc = useQueryClient();
  const [stationId, setStationId] = useState('');
  const [stationCode, setStationCode] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [dailyRoutePlanId, setDailyRoutePlanId] = useState('');
  const [adjustmentCode, setAdjustmentCode] = useState('CANCELLED');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const typesQ = useQuery({ queryKey: ['adjustment-types'], queryFn: listAdjustmentTypes, enabled: open });

  const planQ = useRoutePlansLookup(
    { stationCode: stationCode || undefined, operationDate },
    open && !!stationCode && !!operationDate,
  );

  const m = useMutation({
    mutationFn: () =>
      createAdjustment({
        dailyRoutePlanId: Number(dailyRoutePlanId),
        adjustmentCode,
        reason: reason || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['route-adjustments'] });
      setDailyRoutePlanId('');
      setReason('');
      onClose();
    },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <Dialog open={open} onClose={onClose} title="New Adjustment">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="adj-station">Station</Label>
            <StationSelect
              id="adj-station"
              value={stationId}
              autoSelectFirst
              onChange={({ stationId, stationCode }) => {
                setStationId(stationId);
                setStationCode(stationCode);
                setDailyRoutePlanId('');
              }}
            />
          </div>
          <div>
            <Label>Operation date</Label>
            <Input
              type="date"
              value={operationDate}
              onChange={(e) => {
                setOperationDate(e.target.value);
                setDailyRoutePlanId('');
              }}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="adj-route-plan">Route plan</Label>
          <select
            id="adj-route-plan"
            value={dailyRoutePlanId}
            onChange={(e) => setDailyRoutePlanId(e.target.value)}
            disabled={!stationCode || !operationDate || planQ.isLoading || planQ.isError}
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
          >
            {!stationCode && <option value="">Select a station first…</option>}
            {stationCode && planQ.isLoading && <option value="">Loading route plans…</option>}
            {stationCode && planQ.isError && <option value="">Could not load route plans</option>}
            {stationCode && !planQ.isLoading && !planQ.isError && (
              <>
                <option value="">Select a route plan…</option>
                {planQ.data?.map((p) => (
                  <option key={p.dailyRoutePlanId} value={p.dailyRoutePlanId}>
                    {p.routeCode}
                    {p.waveTime ? ` — Wave ${p.waveTime}` : ''}
                    {p.serviceTypeCode ? ` — ${p.serviceTypeCode}` : ''}
                  </option>
                ))}
                {planQ.data?.length === 0 && (
                  <option value="" disabled>
                    No route plans for this station and date — import Day-of-Ops first.
                  </option>
                )}
              </>
            )}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Filtered by the station and operation date above.
          </p>
        </div>

        <div>
          <Label>Type</Label>
          <select
            value={adjustmentCode}
            onChange={(e) => setAdjustmentCode(e.target.value)}
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            {(typesQ.data ?? []).map((t) => (
              <option key={t.adjustmentTypeId} value={t.adjustmentCode}>
                {t.adjustmentCode} — {t.description}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Reason (optional)</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </div>
        {err && <p className="text-sm text-status-bad">{err}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => m.mutate()} disabled={!dailyRoutePlanId || m.isPending}>
            <Plus size={16} /> Add Adjustment
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
