import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Hash, Truck, Building2 } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { getVehicle } from '../api';
import { StatusHistoryTab } from './StatusHistoryTab';
import { MaintenanceTab } from './MaintenanceTab';
import { PaveTab } from './PaveTab';
import { GasCardTab } from './GasCardTab';
import { cn } from '@/lib/cn';

type TabKey = 'profile' | 'status' | 'maintenance' | 'pave' | 'gas-card';
const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'profile',     label: 'Profile' },
  { key: 'status',      label: 'Status History' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'pave',        label: 'PAVE' },
  { key: 'gas-card',    label: 'Gas Card' },
];

function statusTone(s: string) {
  switch (s) {
    case 'ACTIVE': return 'ok';
    case 'SPARE': return 'info';
    case 'MAINTENANCE': return 'warn';
    case 'DOWN': return 'bad';
    default: return 'neutral';
  }
}

export function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TabKey>('profile');

  const vehQ = useQuery({ queryKey: ['vehicle', id], queryFn: () => getVehicle(id!), enabled: !!id });

  if (!id) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/vehicles">
          <Button variant="ghost" size="sm" aria-label="Back to vehicles"><ArrowLeft size={16} /> Back</Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-slate-900">
            {vehQ.data ? vehQ.data.vehicleCode : 'Vehicle'}
          </h1>
          {vehQ.data && (
            <p className="text-sm text-slate-500">
              {vehQ.data.vehicleType.vehicleTypeName} · {vehQ.data.registration ?? 'no rego'}
            </p>
          )}
        </div>
        {vehQ.data && <Badge tone={statusTone(vehQ.data.status)}>{vehQ.data.status}</Badge>}
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'focus-ring -mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              tab === t.key
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-600 hover:text-slate-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {vehQ.isLoading && <div className="text-sm text-slate-500">Loading vehicle…</div>}
      {vehQ.isError && <div className="text-sm text-rose-600">Could not load vehicle.</div>}

      {vehQ.data && tab === 'profile' && (
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardBody>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Hash size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Vehicle code</dt>
                  <dd className="text-sm font-medium text-slate-900">{vehQ.data.vehicleCode}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Truck size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Type</dt>
                  <dd className="text-sm font-medium text-slate-900">{vehQ.data.vehicleType.vehicleTypeName}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Building2 size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Station</dt>
                  <dd className="text-sm font-medium text-slate-900">{vehQ.data.stationId ?? '—'}</dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Registration</dt>
                <dd className="text-sm font-medium text-slate-900">{vehQ.data.registration ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">VIN</dt>
                <dd className="text-sm font-medium text-slate-900">{vehQ.data.vin ?? '—'}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      )}

      {vehQ.data && tab === 'status' && <StatusHistoryTab vehicleId={id} currentStatus={vehQ.data.status} />}
      {tab === 'maintenance' && <MaintenanceTab vehicleId={id} />}
      {tab === 'pave' && <PaveTab vehicleId={id} />}
      {vehQ.data && tab === 'gas-card' && <GasCardTab vehicle={vehQ.data} />}
    </div>
  );
}
