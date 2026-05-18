import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { listDrivers } from './api';
import type { Driver } from './types';
import { AddDriverDialog } from './AddDriverDialog';
import { Can } from '@/components/common/Can';

export function DriversPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | 'ACTIVE' | 'INACTIVE'>('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const pageSize = 25;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['drivers', { q, status, page, pageSize }],
    queryFn: () => listDrivers({ q: q || undefined, status: status || undefined, page, pageSize }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Drivers</h1>
          <p className="text-sm text-slate-500">Manage driver details, capabilities and status</p>
        </div>
        <div className="flex gap-2">
          <Can permission="drivers.import">
            <Link to="/drivers/import">
              <Button variant="outline"><UploadCloud size={16} /> Import (Sling)</Button>
            </Link>
          </Can>
          <Can permission="drivers.create">
            <Button onClick={() => setOpen(true)}><Plus size={16} /> Add driver</Button>
          </Can>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by name, ID, email…"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              className="pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value as '' | 'ACTIVE' | 'INACTIVE'); setPage(1); }}
            className="focus-ring h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
            aria-label="Filter by status"
          >
            <option value="">All status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
        {isError && <div className="p-6 text-sm text-rose-600">Could not load drivers.</div>}
        {data && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Driver ID</Th>
                  <Th>Name</Th>
                  <Th>Phone</Th>
                  <Th>Capabilities</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((d: Driver) => (
                  <tr
                    key={d.driverId}
                    onClick={() => navigate(`/drivers/${d.driverId}`)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <Td>{d.externalDriverRef ?? '—'}</Td>
                    <Td className="font-medium text-slate-900">{d.firstName} {d.lastName}</Td>
                    <Td>{d.phone ?? '—'}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {d.capabilities.map((c) => (
                          <Badge key={c.capabilityTypeId} tone="info">{c.capabilityType.capabilityCode}</Badge>
                        ))}
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={d.employmentStatus === 'ACTIVE' ? 'ok' : 'neutral'}>
                        {d.employmentStatus}
                      </Badge>
                    </Td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><Td colSpan={5} className="py-8 text-center text-sm text-slate-500">No drivers match your filters.</Td></tr>
                )}
              </tbody>
            </Table>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Showing {data.items.length} of {data.total} drivers</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= data.totalPages}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <AddDriverDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
