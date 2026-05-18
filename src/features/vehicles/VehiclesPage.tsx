import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { listVehicles } from './api';
import type { Vehicle } from './types';
import { AddVehicleDialog } from './AddVehicleDialog';
import { Can } from '@/components/common/Can';

function statusTone(s: Vehicle['status']) {
  switch (s) {
    case 'ACTIVE': return 'ok';
    case 'SPARE': return 'info';
    case 'MAINTENANCE': return 'warn';
    case 'DOWN': return 'bad';
    case 'RETIRED': return 'neutral';
  }
}

export function VehiclesPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | Vehicle['status']>('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const pageSize = 25;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['vehicles', { q, status, page, pageSize }],
    queryFn: () => listVehicles({ q: q || undefined, status: status || undefined, page, pageSize }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Vehicles</h1>
          <p className="text-sm text-slate-500">Manage your fleet — status, PAVE rating, gas cards.</p>
        </div>
        <Can permission="vehicles.create">
          <Button onClick={() => setOpen(true)}><Plus size={16} /> Add vehicle</Button>
        </Can>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by code, registration or VIN…"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              className="pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value as '' | Vehicle['status']); setPage(1); }}
            className="focus-ring h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
            aria-label="Filter by status"
          >
            <option value="">All status</option>
            <option value="ACTIVE">Active</option>
            <option value="SPARE">Spare</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="DOWN">Down</option>
            <option value="RETIRED">Retired</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
        {isError && <div className="p-6 text-sm text-rose-600">Could not load vehicles.</div>}
        {data && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Code</Th>
                  <Th>Type</Th>
                  <Th>Registration / VIN</Th>
                  <Th>Status</Th>
                  <Th>Latest PAVE</Th>
                  <Th>Gas card</Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((v) => (
                  <tr key={v.vehicleId} onClick={() => navigate(`/vehicles/${v.vehicleId}`)} className="cursor-pointer hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{v.vehicleCode}</Td>
                    <Td><Badge tone="info">{v.vehicleType.vehicleTypeCode}</Badge></Td>
                    <Td>{v.registration ?? '—'}{v.vin ? <span className="text-xs text-slate-400"> · {v.vin.slice(-6)}</span> : null}</Td>
                    <Td><Badge tone={statusTone(v.status)}>{v.status}</Badge></Td>
                    <Td>
                      {v.paveScores[0] ? (
                        <div className="flex items-center gap-1">
                          <Star size={14} className="text-amber-500" />
                          <span className="font-medium text-slate-800">{Number(v.paveScores[0].paveRating).toFixed(1)}</span>
                          <span className="text-xs text-slate-500">/ {v.paveScores[0].driveScore}</span>
                        </div>
                      ) : '—'}
                    </Td>
                    <Td>{v.gasCardAssignments[0]?.gasCard.cardLabel ?? '—'}</Td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><Td colSpan={6} className="py-8 text-center text-sm text-slate-500">No vehicles match.</Td></tr>
                )}
              </tbody>
            </Table>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Showing {data.items.length} of {data.total} vehicles</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= data.totalPages}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <AddVehicleDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
