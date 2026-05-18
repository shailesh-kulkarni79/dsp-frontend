import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { Can } from '@/components/common/Can';
import { listAdjustments } from './api';
import { NewAdjustmentDialog } from './NewAdjustmentDialog';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ADJ_TONE: Record<string, 'bad' | 'warn' | 'info' | 'neutral'> = {
  CANCELLED: 'bad',
  REDUCED: 'warn',
  DROPPED: 'bad',
  ADDITIONAL: 'info',
  VEHICLE_SWAP: 'neutral',
  DRIVER_REPLACEMENT: 'neutral',
};

export function AdjustmentsPage() {
  const [stationCode, setStationCode] = useState('DKY4');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [adjustmentCode, setAdjustmentCode] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  const q = useQuery({
    queryKey: ['route-adjustments', { stationCode, operationDate, adjustmentCode }],
    queryFn: () =>
      listAdjustments({
        stationCode: stationCode || undefined,
        operationDate: operationDate || undefined,
        adjustmentCode: adjustmentCode || undefined,
        pageSize: 100,
      }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Route Adjustments</h1>
          <p className="text-sm text-slate-500">Cancellations, reductions, swaps, and replacements with reason + actor.</p>
        </div>
        <Can permission="adjustments.create">
          <Button onClick={() => setDialogOpen(true)}>
            <Plus size={16} /> New Adjustment
          </Button>
        </Can>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Station</label>
            <Input value={stationCode} onChange={(e) => setStationCode(e.target.value.toUpperCase())} placeholder="DKY4" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Operation date</label>
            <Input type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Type</label>
            <select
              value={adjustmentCode}
              onChange={(e) => setAdjustmentCode(e.target.value)}
              className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">All</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REDUCED">Reduced</option>
              <option value="ADDITIONAL">Additional</option>
              <option value="DROPPED">Dropped</option>
              <option value="VEHICLE_SWAP">Vehicle Swap</option>
              <option value="DRIVER_REPLACEMENT">Driver Replacement</option>
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <Table>
          <thead>
            <tr>
              <Th>Type</Th>
              <Th>Route</Th>
              <Th>Wave</Th>
              <Th>Driver / Vehicle</Th>
              <Th>Reason</Th>
              <Th>When</Th>
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr><Td colSpan={6} className="text-center text-slate-500">Loading…</Td></tr>
            )}
            {q.data?.items.length === 0 && (
              <tr><Td colSpan={6} className="text-center text-slate-500">No adjustments for this filter.</Td></tr>
            )}
            {q.data?.items.map((a) => {
              const d = a.dailyRoutePlan.rosterAssignment?.driver;
              const v = a.dailyRoutePlan.rosterAssignment?.vehicle;
              return (
                <tr key={a.routeAdjustmentId}>
                  <Td>
                    <Badge tone={ADJ_TONE[a.adjustmentType.adjustmentCode] ?? 'neutral'}>
                      {a.adjustmentType.adjustmentCode}
                    </Badge>
                  </Td>
                  <Td className="font-mono text-xs">{a.dailyRoutePlan.route.routeCode}</Td>
                  <Td className="text-xs">{a.dailyRoutePlan.waveTime ?? '—'}</Td>
                  <Td className="text-xs">
                    {d ? `${d.firstName} ${d.lastName}` : '—'}
                    {v ? ` · ${v.vehicleCode}` : ''}
                  </Td>
                  <Td className="text-xs text-slate-600">{a.reason ?? '—'}</Td>
                  <Td className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <NewAdjustmentDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
