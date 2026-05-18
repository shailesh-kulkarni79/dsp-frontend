import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Star, Plus } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, Th, Td } from '@/components/ui/Table';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { listFleetPave, listGasCards, recordGasCardBalance } from '@/features/vehicles/api';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';

function statusTone(s: string) {
  switch (s) {
    case 'ACTIVE': return 'ok';
    case 'SPARE': return 'info';
    case 'MAINTENANCE': return 'warn';
    case 'DOWN': return 'bad';
    default: return 'neutral';
  }
}

export function PaveTrackerPage() {
  const qc = useQueryClient();
  const paveQ = useQuery({ queryKey: ['pave-fleet'], queryFn: listFleetPave });
  const cardsQ = useQuery({ queryKey: ['gas-cards'], queryFn: listGasCards });

  const [topUp, setTopUp] = useState<{ id: string; label: string } | null>(null);
  const [amount, setAmount] = useState('');

  const balanceMut = useMutation({
    mutationFn: ({ id, amt }: { id: string; amt: number }) => recordGasCardBalance(id, amt),
    onSuccess: () => {
      toast.success('Balance recorded.');
      void qc.invalidateQueries({ queryKey: ['gas-cards'] });
      setTopUp(null);
      setAmount('');
    },
    onError: (e) => { const err = toAppError(e); toast.error(err.detail ?? err.title); },
  });

  // Sort fleet: lowest PAVE rating first (most attention needed)
  const fleetSorted = (paveQ.data ?? []).slice().sort((a, b) => {
    const ar = a.latest ? Number(a.latest.paveRating) : 99;
    const br = b.latest ? Number(b.latest.paveRating) : 99;
    return ar - br;
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">PAVE Tracker</h1>
        <p className="text-sm text-slate-500">Fleet-wide PAVE ratings and gas card balances.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>PAVE — lowest rated first</CardTitle>
        </CardHeader>
        {paveQ.isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
        {paveQ.data && (
          <Table>
            <thead>
              <tr>
                <Th>Van ID</Th>
                <Th>Type</Th>
                <Th>Status</Th>
                <Th>PAVE</Th>
                <Th>Drive score</Th>
                <Th>Condition</Th>
                <Th>Last updated</Th>
              </tr>
            </thead>
            <tbody>
              {fleetSorted.map((v) => (
                <tr key={v.vehicleId} className="hover:bg-slate-50">
                  <Td>
                    <Link to={`/vehicles/${v.vehicleId}`} className="font-medium text-accent hover:underline">
                      {v.vehicleCode}
                    </Link>
                  </Td>
                  <Td><Badge tone="info">{v.vehicleType}</Badge></Td>
                  <Td><Badge tone={statusTone(v.status)}>{v.status}</Badge></Td>
                  <Td>
                    {v.latest ? (
                      <span className="flex items-center gap-1">
                        <Star size={14} className="text-amber-500" />
                        <span className={Number(v.latest.paveRating) < 3.5 ? 'font-semibold text-rose-700' : 'font-medium text-slate-800'}>
                          {Number(v.latest.paveRating).toFixed(1)}
                        </span>
                      </span>
                    ) : '—'}
                  </Td>
                  <Td>{v.latest?.driveScore ?? '—'}</Td>
                  <Td>{v.latest?.vehicleCondition ?? '—'}</Td>
                  <Td>{v.latest ? new Date(v.latest.recordedAt).toLocaleDateString() : '—'}</Td>
                </tr>
              ))}
              {fleetSorted.length === 0 && (
                <tr><Td colSpan={7} className="py-8 text-center text-sm text-slate-500">No vehicles yet.</Td></tr>
              )}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Gas cards</CardTitle>
        </CardHeader>
        {cardsQ.isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
        {cardsQ.data && (
          <Table>
            <thead>
              <tr>
                <Th>Card</Th>
                <Th>Card #</Th>
                <Th>Status</Th>
                <Th>Assigned to</Th>
                <Th>Balance</Th>
                <Th className="w-24 text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {cardsQ.data.map((c) => {
                const open = c.assignments.find((a) => !a.effectiveTo);
                const bal = c.balances[0];
                const below = bal && c.alertThreshold ? Number(bal.balance) < Number(c.alertThreshold) : false;
                return (
                  <tr key={c.gasCardId} className="hover:bg-slate-50">
                    <Td className="font-medium">{c.cardLabel}</Td>
                    <Td className="font-mono text-xs">{c.maskedCardNumber ?? '—'}</Td>
                    <Td><Badge tone={c.status === 'ACTIVE' ? 'ok' : 'neutral'}>{c.status}</Badge></Td>
                    <Td>{open ? open.vehicle.vehicleCode : '—'}</Td>
                    <Td>
                      {bal ? (
                        <span className={below ? 'font-semibold text-rose-700' : 'font-medium text-slate-800'}>
                          {c.currency} {Number(bal.balance).toFixed(2)}
                        </span>
                      ) : '—'}
                    </Td>
                    <Td className="text-right">
                      <Button size="sm" variant="outline" onClick={() => setTopUp({ id: c.gasCardId, label: c.cardLabel })}>
                        <Plus size={14} /> Top-up
                      </Button>
                    </Td>
                  </tr>
                );
              })}
              {cardsQ.data.length === 0 && (
                <tr><Td colSpan={6} className="py-8 text-center text-sm text-slate-500">No gas cards yet.</Td></tr>
              )}
            </tbody>
          </Table>
        )}
      </Card>

      <Dialog open={!!topUp} onClose={() => setTopUp(null)} title={topUp ? `Record balance — ${topUp.label}` : ''}>
        <div className="space-y-3">
          <div>
            <Label htmlFor="amount">New balance</Label>
            <Input id="amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTopUp(null)}>Cancel</Button>
            <Button
              onClick={() => topUp && balanceMut.mutate({ id: topUp.id, amt: Number(amount) })}
              disabled={!amount || balanceMut.isPending}
            >
              {balanceMut.isPending ? 'Saving…' : 'Record'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
