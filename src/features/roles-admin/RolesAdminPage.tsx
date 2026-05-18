import { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { listRoles, listPermissions, setRolePermissions } from './api';
import type { Role, Permission } from './types';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

export function RolesAdminPage() {
  const qc = useQueryClient();
  const rolesQ = useQuery({ queryKey: ['admin-roles-detail'], queryFn: listRoles });
  const permsQ = useQuery({ queryKey: ['admin-permissions'], queryFn: listPermissions });

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [draftIds, setDraftIds] = useState<Set<string>>(new Set());

  const role = useMemo(
    () => rolesQ.data?.find((r) => r.roleId === selectedRoleId) ?? null,
    [rolesQ.data, selectedRoleId],
  );

  // Auto-select first role and seed draft when data loads or selection changes
  useEffect(() => {
    if (!selectedRoleId && rolesQ.data && rolesQ.data.length > 0) {
      setSelectedRoleId(rolesQ.data[0].roleId);
    }
  }, [rolesQ.data, selectedRoleId]);

  useEffect(() => {
    if (role) setDraftIds(new Set(role.permissions.map((rp) => rp.permission.permissionId)));
  }, [role]);

  const permsByModule = useMemo(() => {
    const byModule: Record<string, Permission[]> = {};
    (permsQ.data ?? []).forEach((p) => {
      byModule[p.moduleCode] ??= [];
      byModule[p.moduleCode].push(p);
    });
    return byModule;
  }, [permsQ.data]);

  const isDirty = useMemo(() => {
    if (!role) return false;
    const original = new Set(role.permissions.map((rp) => rp.permission.permissionId));
    if (original.size !== draftIds.size) return true;
    for (const id of original) if (!draftIds.has(id)) return true;
    return false;
  }, [role, draftIds]);

  const save = useMutation({
    mutationFn: () => setRolePermissions(selectedRoleId!, Array.from(draftIds).map((s) => Number(s))),
    onSuccess: () => {
      toast.success('Permissions saved.');
      void qc.invalidateQueries({ queryKey: ['admin-roles-detail'] });
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const togglePerm = (pid: string) => {
    const next = new Set(draftIds);
    if (next.has(pid)) next.delete(pid);
    else next.add(pid);
    setDraftIds(next);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Roles & Permissions</h1>
        <p className="text-sm text-slate-500">Select a role to view and toggle its permissions.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Roles</CardTitle>
          </CardHeader>
          <CardBody className="p-0">
            <ul className="divide-y divide-slate-100">
              {(rolesQ.data ?? []).map((r) => (
                <li key={r.roleId}>
                  <button
                    onClick={() => setSelectedRoleId(r.roleId)}
                    className={
                      'focus-ring flex w-full items-center justify-between px-4 py-3 text-left ' +
                      (selectedRoleId === r.roleId ? 'bg-accent/5' : 'hover:bg-slate-50')
                    }
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">{r.roleCode}</div>
                      <div className="text-xs text-slate-500">{r.roleName}</div>
                    </div>
                    <Badge tone="neutral">{r.permissions.length}</Badge>
                  </button>
                </li>
              ))}
              {rolesQ.isLoading && <li className="p-4 text-sm text-slate-500">Loading…</li>}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{role ? `${role.roleCode} permissions` : 'Permissions'}</CardTitle>
              {role && (
                <Button onClick={() => save.mutate()} disabled={!isDirty || save.isPending}>
                  {save.isPending ? 'Saving…' : 'Save changes'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardBody>
            {!role && <div className="text-sm text-slate-500">Select a role to edit.</div>}
            {role && (
              <div className="space-y-5">
                {Object.entries(permsByModule).sort(([a], [b]) => a.localeCompare(b)).map(([moduleCode, perms]) => (
                  <div key={moduleCode}>
                    <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
                      {moduleCode}
                    </h3>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                      {perms.map((p) => {
                        const checked = draftIds.has(p.permissionId);
                        return (
                          <label
                            key={p.permissionId}
                            className={
                              'focus-ring flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm transition-colors ' +
                              (checked ? 'border-accent bg-accent/5' : 'border-slate-200 hover:bg-slate-50')
                            }
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5 h-4 w-4"
                              checked={checked}
                              onChange={() => togglePerm(p.permissionId)}
                            />
                            <span>
                              <div className="font-medium text-slate-800">{p.actionCode}</div>
                              {p.description && <div className="text-xs text-slate-500">{p.description}</div>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
