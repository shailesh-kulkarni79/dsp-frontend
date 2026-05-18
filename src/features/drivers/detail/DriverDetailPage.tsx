import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Mail, Phone, Hash, Building2 } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { getDriver } from './api';
import { DocumentsTab } from './DocumentsTab';
import { AvailabilityTab } from './AvailabilityTab';
import { cn } from '@/lib/cn';

type TabKey = 'profile' | 'capabilities' | 'documents' | 'availability' | 'history';
const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'profile',      label: 'Profile' },
  { key: 'capabilities', label: 'Capabilities' },
  { key: 'documents',    label: 'Documents' },
  { key: 'availability', label: 'Availability' },
  { key: 'history',      label: 'History' },
];

export function DriverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TabKey>('profile');

  const driverQ = useQuery({
    queryKey: ['driver', id],
    queryFn: () => getDriver(id!),
    enabled: !!id,
  });

  if (!id) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/drivers">
          <Button variant="ghost" size="sm" aria-label="Back to drivers"><ArrowLeft size={16} /> Back</Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-slate-900">
            {driverQ.data ? `${driverQ.data.firstName} ${driverQ.data.lastName}` : 'Driver'}
          </h1>
          {driverQ.data && (
            <p className="text-sm text-slate-500">
              {driverQ.data.externalDriverRef ?? 'No Sling ID'} · {driverQ.data.company.companyName}
            </p>
          )}
        </div>
        {driverQ.data && (
          <Badge tone={driverQ.data.employmentStatus === 'ACTIVE' ? 'ok' : 'neutral'}>
            {driverQ.data.employmentStatus}
          </Badge>
        )}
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

      {driverQ.isLoading && <div className="text-sm text-slate-500">Loading driver…</div>}
      {driverQ.isError && <div className="text-sm text-rose-600">Could not load driver.</div>}

      {driverQ.data && tab === 'profile' && (
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardBody>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Hash size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Sling Position ID</dt>
                  <dd className="text-sm font-medium text-slate-900">{driverQ.data.externalDriverRef ?? '—'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Building2 size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Company</dt>
                  <dd className="text-sm font-medium text-slate-900">{driverQ.data.company.companyName}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-sm font-medium text-slate-900">{driverQ.data.phone ?? '—'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Mail size={16} className="mt-1 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="text-sm font-medium text-slate-900">{driverQ.data.email ?? '—'}</dd>
                </div>
              </div>
            </dl>
          </CardBody>
        </Card>
      )}

      {driverQ.data && tab === 'capabilities' && (
        <Card>
          <CardHeader><CardTitle>Capabilities</CardTitle></CardHeader>
          <CardBody>
            <div className="flex flex-wrap gap-2">
              {driverQ.data.capabilities.map((c) => (
                <Badge key={c.capabilityTypeId} tone="info">
                  {c.capabilityType.capabilityCode} — {c.capabilityType.capabilityName}
                </Badge>
              ))}
              {driverQ.data.capabilities.length === 0 && (
                <p className="text-sm text-slate-500">No capabilities recorded for this driver.</p>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Capability editing is a Sprint-4 deliverable. For now, set capabilities via Add Driver / Sling import.
            </p>
          </CardBody>
        </Card>
      )}

      {tab === 'documents' && <DocumentsTab driverId={id} />}
      {tab === 'availability' && <AvailabilityTab driverId={id} />}

      {tab === 'history' && (
        <Card>
          <CardHeader><CardTitle>History</CardTitle></CardHeader>
          <CardBody>
            <p className="text-sm text-slate-500">
              Per-driver audit history will surface here when the Audit Log viewer ships in Sprint 9.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
