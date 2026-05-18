import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { createAdjustment, listAdjustmentTypes } from './api';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function NewAdjustmentDialog({ open, onClose }: Props) {
  const qc = useQueryClient();
  const [dailyRoutePlanId, setDailyRoutePlanId] = useState('');
  const [adjustmentCode, setAdjustmentCode] = useState('CANCELLED');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const typesQ = useQuery({ queryKey: ['adjustment-types'], queryFn: listAdjustmentTypes, enabled: open });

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
        <div>
          <Label>Daily route plan ID</Label>
          <Input
            value={dailyRoutePlanId}
            onChange={(e) => setDailyRoutePlanId(e.target.value)}
            placeholder="e.g. 42"
          />
          <p className="mt-1 text-xs text-slate-500">Find it on the Rostering Board (row click).</p>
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
