import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Send } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { applySuggestions, autoAssign } from './api';
import type { AutoAssignSuggestion } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  rosterId: string;
}

export function AutoAssignDialog({ open, onClose, rosterId }: Props) {
  const qc = useQueryClient();
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});

  const sugQ = useQuery({
    queryKey: ['roster-autoassign', rosterId],
    queryFn: () => autoAssign(rosterId, true),
    enabled: open,
  });

  const applyM = useMutation({
    mutationFn: () => {
      const items = (sugQ.data ?? [])
        .filter((s) => accepted[s.rosterAssignmentId] && (s.suggestedDriverId || s.suggestedVehicleId))
        .map((s) => ({
          rosterAssignmentId: Number(s.rosterAssignmentId),
          driverId: s.suggestedDriverId ? Number(s.suggestedDriverId) : null,
          vehicleId: s.suggestedVehicleId ? Number(s.suggestedVehicleId) : null,
        }));
      return applySuggestions(rosterId, items);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roster', rosterId] });
      onClose();
      setAccepted({});
    },
  });

  function toggleAll(value: boolean) {
    const next: Record<string, boolean> = {};
    (sugQ.data ?? []).forEach((s) => {
      if (s.suggestedDriverId || s.suggestedVehicleId) next[s.rosterAssignmentId] = value;
    });
    setAccepted(next);
  }

  const acceptedCount = Object.values(accepted).filter(Boolean).length;

  return (
    <Dialog open={open} onClose={onClose} title="Auto-Assign Suggestions" size="lg">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">
            Review suggestions for unassigned slots. Pick which to apply, then commit as a batch.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => toggleAll(true)}>
              Select all
            </Button>
            <Button size="sm" variant="ghost" onClick={() => toggleAll(false)}>
              Clear
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => sugQ.refetch()}
              disabled={sugQ.isFetching}
            >
              <RefreshCw size={14} /> Recompute
            </Button>
          </div>
        </div>

        {sugQ.isLoading && <p className="py-6 text-center text-sm text-slate-500">Computing suggestions…</p>}
        {sugQ.error && (
          <p className="py-6 text-center text-sm text-status-bad">Failed to load suggestions.</p>
        )}

        {sugQ.data && sugQ.data.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-500">No unassigned slots — nothing to suggest.</p>
        )}

        {sugQ.data && sugQ.data.length > 0 && (
          <div className="max-h-96 overflow-auto rounded-md border border-slate-200">
            <Table>
              <thead className="sticky top-0 bg-slate-50">
                <tr>
                  <Th className="w-10"></Th>
                  <Th>Route</Th>
                  <Th>Service</Th>
                  <Th>Suggested Driver</Th>
                  <Th>Suggested Vehicle</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <tbody>
                {sugQ.data.map((s: AutoAssignSuggestion) => {
                  const hasSuggestion = !!(s.suggestedDriverId || s.suggestedVehicleId);
                  return (
                    <tr key={s.rosterAssignmentId}>
                      <Td>
                        <input
                          type="checkbox"
                          aria-label={`Apply suggestion for ${s.routeCode}`}
                          checked={!!accepted[s.rosterAssignmentId]}
                          disabled={!hasSuggestion}
                          onChange={(e) => setAccepted((p) => ({ ...p, [s.rosterAssignmentId]: e.target.checked }))}
                        />
                      </Td>
                      <Td className="font-mono text-xs">{s.routeCode}</Td>
                      <Td>{s.serviceTypeCode ?? '—'}</Td>
                      <Td>{s.suggestedDriverName ?? <span className="text-slate-400">—</span>}</Td>
                      <Td className="font-mono text-xs">
                        {s.suggestedVehicleCode ?? <span className="text-slate-400">—</span>}
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {s.reasonCodes.map((r, i) => (
                            <Badge key={i} tone={hasSuggestion ? 'neutral' : 'warn'}>
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-sm text-slate-500">{acceptedCount} suggestion(s) selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={() => applyM.mutate()} disabled={acceptedCount === 0 || applyM.isPending}>
              <Send size={16} /> Apply {acceptedCount > 0 ? acceptedCount : ''}
            </Button>
          </div>
        </div>
        {applyM.error && (
          <p className="text-sm text-status-bad">Failed to apply suggestions. Try again.</p>
        )}
      </div>
    </Dialog>
  );
}
