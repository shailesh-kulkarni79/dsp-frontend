import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Table, Th, Td } from '@/components/ui/Table';
import { listUsers, updateUser, revokeSessions } from './api';
import { InviteUserDialog } from './InviteUserDialog';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

export function UsersAdminPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | 'ACTIVE' | 'INACTIVE'>('');
  const [page, setPage] = useState(1);
  const [inviteOpen, setInviteOpen] = useState(false);
  const pageSize = 25;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-users', { q, status, page, pageSize }],
    queryFn: () => listUsers({ q: q || undefined, status: status || undefined, page, pageSize }),
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateUser(id, { isActive }),
    onSuccess: (u) => {
      toast.success(`${u.fullName} ${u.isActive ? 'reactivated' : 'deactivated'}.`);
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => revokeSessions(id),
    onSuccess: (r) => toast.success(`Revoked ${r.revoked} session(s).`),
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
          <p className="text-sm text-slate-500">Invite users, assign roles, deactivate, or force-logout.</p>
        </div>
        <Button onClick={() => setInviteOpen(true)}><Plus size={16} /> Invite user</Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by email or name…"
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
        {isError && <div className="p-6 text-sm text-rose-600">Could not load users.</div>}
        {data && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Email</Th>
                  <Th>Name</Th>
                  <Th>Roles</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.userId} className="hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{u.email}</Td>
                    <Td>{u.fullName}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <Badge key={r.role.roleId} tone="info">{r.role.roleCode}</Badge>
                        ))}
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={u.isActive ? 'ok' : 'neutral'}>{u.isActive ? 'ACTIVE' : 'INACTIVE'}</Badge>
                      {u.mustChangePassword && <Badge tone="warn" className="ml-1">RESET</Badge>}
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggle.mutate({ id: u.userId, isActive: !u.isActive })}
                          title={u.isActive ? 'Deactivate' : 'Reactivate'}
                          aria-label={u.isActive ? 'Deactivate' : 'Reactivate'}
                        >
                          {u.isActive ? <UserX size={16} /> : <UserCheck size={16} />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => revoke.mutate(u.userId)}
                          title="Revoke all sessions"
                          aria-label="Revoke all sessions"
                        >
                          <ShieldOff size={16} />
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><Td colSpan={5} className="py-8 text-center text-sm text-slate-500">No users match.</Td></tr>
                )}
              </tbody>
            </Table>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Showing {data.items.length} of {data.total} users</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= data.totalPages}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <InviteUserDialog open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}
