import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { UploadCloud, Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { listPlans, listServiceTypes } from './api';
import type { DailyRoutePlan } from './types';
import { EditPlanDialog } from './EditPlanDialog';
import { Can } from '@/components/common/Can';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function RoutesPage() {
  const [stationCode, setStationCode] = useState('DKY4');
  const [cycleCode, setCycleCode] = useState('CYCLE_1');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [serviceTypeId, setServiceTypeId] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<DailyRoutePlan | null>(null);
  const pageSize = 50;

  const plansQ = useQuery({
    queryKey: ['daily-route-plans', { stationCode, cycleCode, operationDate, serviceTypeId, q, page, pageSize }],
    queryFn: () =>
      listPlans({
        stationCode: stationCode || undefined,
        cycleCode: cycleCode || undefined,
        operationDate: operationDate || undefined,
        serviceTypeId: serviceTypeId ? Number(serviceTypeId) : undefined,
        q: q || undefined,
        page,
        pageSize,
      }),
  });

  const typesQ = useQuery({ queryKey: ['route-service-types'], queryFn: listServiceTypes });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Routes</h1>
          <p className="text-sm text-slate-500">Daily route plans from your Day-of-Ops import.</p>
        </div>
        <Can permission="routes.import">
          <Link to="/routes/import">
            <Button><UploadCloud size={16} /> Import Day-of-Ops</Button>
          </Link>
        </Can>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Station</label>
            <Input value={stationCode} onChange={(e) => { setStationCode(e.target.value.toUpperCase()); setPage(1); }} placeholder="DKY4" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Cycle</label>
            <Input value={cycleCode} onChange={(e) => { setCycleCode(e.target.value.toUpperCase()); setPage(1); }} placeholder="CYCLE_1" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Op date</label>
            <Input type="date" value={operationDate} onChange={(e) => { setOperationDate(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Service type</label>
            <select
              value={serviceTypeId}
              onChange={(e) => { setServiceTypeId(e.target.value); setPage(1); }}
              className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">All</option>
              {(typesQ.data ?? []).map((t) => (
                <option key={t.serviceTypeId} value={t.serviceTypeId}>{t.serviceTypeName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Route code</label>
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="CX55" className="pl-8" />
            </div>
          </div>
        </div>
      </Card>

      <Card>
        {plansQ.isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
        {plansQ.isError && <div className="p-6 text-sm text-rose-600">Could not load route plans.</div>}
        {plansQ.data && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Route</Th>
                  <Th>Service type</Th>
                  <Th>Wave</Th>
                  <Th>Staging</Th>
                  <Th className="text-right">Duration</Th>
                  <Th className="text-right">Pkgs</Th>
                  <Th className="text-right">Comm. pkgs</Th>
                  <Th className="text-right">Zones</Th>
                </tr>
              </thead>
              <tbody>
                {plansQ.data.items.map((p) => (
                  <tr key={p.dailyRoutePlanId} onClick={() => setEditing(p)} className="cursor-pointer hover:bg-slate-50">
                    <Td className="font-medium">{p.route.routeCode}</Td>
                    <Td className="text-xs">
                      {p.serviceType ? <Badge tone="info">{p.serviceType.serviceTypeName.slice(0, 28)}</Badge> : '—'}
                    </Td>
                    <Td>{p.waveTime ?? '—'}</Td>
                    <Td>{p.stagingLocation ?? '—'}</Td>
                    <Td className="text-right">{p.routeDurationMinutes ?? '—'}</Td>
                    <Td className="text-right">{p.numPackages ?? '—'}</Td>
                    <Td className="text-right">{p.numCommercialPackages ?? '—'}</Td>
                    <Td className="text-right">{p.numZones ?? '—'}</Td>
                  </tr>
                ))}
                {plansQ.data.items.length === 0 && (
                  <tr><Td colSpan={8} className="py-8 text-center text-sm text-slate-500">No plans for these filters. Import a Day-of-Ops file?</Td></tr>
                )}
              </tbody>
            </Table>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Showing {plansQ.data.items.length} of {plansQ.data.total} plans</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= plansQ.data.totalPages}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <EditPlanDialog plan={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
