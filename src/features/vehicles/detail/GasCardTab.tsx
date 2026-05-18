import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, Th, Td } from '@/components/ui/Table';
import { listGasCards, assignGasCard, unassignGasCard } from '../api';
import type { Vehicle } from '../types';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

export function GasCardTab({ vehicle }: { vehicle: Vehicle }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const cardsQ = useQuery({ queryKey: ['gas-cards'], queryFn: listGasCards });

  const currentAssignment = vehicle.gasCardAssignments[0] ?? null;
  const currentCard = currentAssignment ? cardsQ.data?.find((c) => c.gasCardId === currentAssignment.gasCard.gasCardId) : null;
  const balance = currentCard?.balances?.[0];

  const assignMut = useMutation({
    mutationFn: (cardId: string) => assignGasCard(cardId, vehicle.vehicleCode),
    onSuccess: () => {
      toast.success('Gas card assigned.');
      void qc.invalidateQueries({ queryKey: ['vehicle', vehicle.vehicleId] });
      void qc.invalidateQueries({ queryKey: ['gas-cards'] });
      void qc.invalidateQueries({ queryKey: ['vehicles'] });
      setOpen(false);
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  const unassignMut = useMutation({
    mutationFn: (cardId: string) => unassignGasCard(cardId),
    onSuccess: () => {
      toast.success('Gas card unassigned.');
      void qc.invalidateQueries({ queryKey: ['vehicle', vehicle.vehicleId] });
      void qc.invalidateQueries({ queryKey: ['gas-cards'] });
      void qc.invalidateQueries({ queryKey: ['vehicles'] });
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Gas card</CardTitle>
          {currentAssignment ? (
            <Button size="sm" variant="outline" onClick={() => unassignMut.mutate(currentAssignment.gasCard.gasCardId)}>
              Unassign
            </Button>
          ) : (
            <Button size="sm" onClick={() => setOpen(true)}>Assign card</Button>
          )}
        </div>
      </CardHeader>
      <CardBody>
        {!currentAssignment && <div className="text-sm text-slate-500">No card assigned to this vehicle.</div>}
        {currentAssignment && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Card</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900">{currentAssignment.gasCard.cardLabel}</div>
              <div className="text-xs text-slate-500">{currentAssignment.gasCard.maskedCardNumber ?? '—'}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Latest balance</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900">
                {balance ? `${currentAssignment.gasCard.currency} ${Number(balance.balance).toFixed(2)}` : '—'}
              </div>
              {balance && <div className="text-xs text-slate-500">{new Date(balance.balanceAsOf).toLocaleString()}</div>}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500">Status</div>
              <div className="mt-1"><Badge tone={currentAssignment.gasCard.status === 'ACTIVE' ? 'ok' : 'neutral'}>{currentAssignment.gasCard.status}</Badge></div>
              <div className="mt-1 text-xs text-slate-500">Assigned {new Date(currentAssignment.effectiveFrom).toLocaleDateString()}</div>
            </div>
          </div>
        )}
      </CardBody>

      <Dialog open={open} onClose={() => setOpen(false)} title="Assign gas card">
        {!cardsQ.data && <div className="text-sm text-slate-500">Loading cards…</div>}
        {cardsQ.data && (
          <Table>
            <thead>
              <tr><Th>Card</Th><Th>Status</Th><Th>Currently on</Th><Th></Th></tr>
            </thead>
            <tbody>
              {cardsQ.data.map((c) => {
                const open = c.assignments.find((a) => !a.effectiveTo);
                return (
                  <tr key={c.gasCardId}>
                    <Td className="font-medium">{c.cardLabel}</Td>
                    <Td><Badge tone={c.status === 'ACTIVE' ? 'ok' : 'neutral'}>{c.status}</Badge></Td>
                    <Td>{open ? open.vehicle.vehicleCode : '—'}</Td>
                    <Td className="text-right">
                      <Button size="sm" onClick={() => assignMut.mutate(c.gasCardId)} disabled={assignMut.isPending}>
                        Assign
                      </Button>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Dialog>
    </Card>
  );
}
