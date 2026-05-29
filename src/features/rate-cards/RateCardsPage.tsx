/**
 * Rate Card admin — Sprint 10.
 *
 * Effective-dated rows per service type. To change a rate, close the open row
 * (set effective_to) then add a new row with effective_from = next day.
 * The page groups rows by service type so the operator sees the history at a glance.
 */
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2, X } from 'lucide-react';
import {
  createRateCard,
  deleteRateCard,
  listRateCards,
  listServiceTypesForRateCards,
  patchRateCard,
  type CreateRateCardInput,
  type RateCardDto,
  type ServiceTypeLookup,
} from './api';
import { toAppError } from '@/lib/api/errors';

const TODAY = new Date().toISOString().slice(0, 10);

function classifyEffective(card: RateCardDto, today: string): 'CURRENT' | 'FUTURE' | 'EXPIRED' {
  if (card.effectiveFrom > today) return 'FUTURE';
  if (card.effectiveTo && card.effectiveTo < today) return 'EXPIRED';
  return 'CURRENT';
}

interface RowFormState {
  serviceTypeId: string;
  routeRate: string;
  perPackageRate: string;
  packageThreshold: string;
  effectiveFrom: string;
  effectiveTo: string;
  notes: string;
}

function emptyForm(): RowFormState {
  return {
    serviceTypeId: '',
    routeRate: '',
    perPackageRate: '0',
    packageThreshold: '0',
    effectiveFrom: TODAY,
    effectiveTo: '',
    notes: '',
  };
}

export function RateCardsPage() {
  const qc = useQueryClient();
  const cardsQ = useQuery({ queryKey: ['rate-cards'], queryFn: () => listRateCards({ includeHistorical: true }) });
  const stQ = useQuery({ queryKey: ['rate-cards', 'service-types'], queryFn: listServiceTypesForRateCards });

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<RowFormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: (b: CreateRateCardInput) => createRateCard(b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rate-cards'] });
      setShowAdd(false);
      setForm(emptyForm());
      setError(null);
    },
    onError: (e) => setError(toAppError(e).message),
  });

  const patchMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { effectiveTo: string | null } }) => patchRateCard(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rate-cards'] }),
    onError: (e) => setError(toAppError(e).message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteRateCard(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rate-cards'] }),
    onError: (e) => setError(toAppError(e).message),
  });

  const grouped = useMemo(() => {
    const cards = cardsQ.data ?? [];
    const map = new Map<string, RateCardDto[]>();
    for (const c of cards) {
      const k = c.serviceTypeName ?? '(unknown service type)';
      const arr = map.get(k) ?? [];
      arr.push(c);
      map.set(k, arr);
    }
    // sort each group: CURRENT first, then FUTURE, then EXPIRED (most recent first within each).
    for (const [, arr] of map) {
      arr.sort((a, b) => {
        const ra = classifyEffective(a, TODAY);
        const rb = classifyEffective(b, TODAY);
        const order = { CURRENT: 0, FUTURE: 1, EXPIRED: 2 } as const;
        if (order[ra] !== order[rb]) return order[ra] - order[rb];
        return a.effectiveFrom < b.effectiveFrom ? 1 : -1;
      });
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [cardsQ.data]);

  function submitNew(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body: CreateRateCardInput = {
      serviceTypeId: Number(form.serviceTypeId),
      routeRate: Number(form.routeRate),
      perPackageRate: form.perPackageRate ? Number(form.perPackageRate) : 0,
      packageThreshold: form.packageThreshold ? Number(form.packageThreshold) : 0,
      effectiveFrom: form.effectiveFrom,
      effectiveTo: form.effectiveTo || null,
      notes: form.notes.trim() || null,
    };
    if (!body.serviceTypeId || Number.isNaN(body.routeRate)) {
      setError('Service type and route rate are required.');
      return;
    }
    createMut.mutate(body);
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Amazon Billing Rate Card</h1>
          <p className="text-xs text-slate-500">
            Effective-dated per service type. Used by the Monthly Billing report to compute revenue per route.
          </p>
        </div>
        {!showAdd && (
          <button
            onClick={() => setShowAdd(true)}
            className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus size={16} /> New rate
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {showAdd && (
        <form
          onSubmit={submitNew}
          className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Add new rate</h2>
            <button
              type="button"
              onClick={() => { setShowAdd(false); setForm(emptyForm()); setError(null); }}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Service type *">
              <select
                value={form.serviceTypeId}
                onChange={(e) => setForm({ ...form, serviceTypeId: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                required
              >
                <option value="">Select…</option>
                {(stQ.data ?? []).map((s: ServiceTypeLookup) => (
                  <option key={s.serviceTypeId} value={s.serviceTypeId}>{s.serviceTypeName}</option>
                ))}
              </select>
            </Field>
            <Field label="Route rate (USD) *">
              <input type="number" step="0.01" min="0" required value={form.routeRate}
                onChange={(e) => setForm({ ...form, routeRate: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
            <Field label="Per-package rate (USD)">
              <input type="number" step="0.0001" min="0" value={form.perPackageRate}
                onChange={(e) => setForm({ ...form, perPackageRate: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
            <Field label="Package threshold">
              <input type="number" step="1" min="0" value={form.packageThreshold}
                onChange={(e) => setForm({ ...form, packageThreshold: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
            <Field label="Effective from *">
              <input type="date" required value={form.effectiveFrom}
                onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
            <Field label="Effective to (blank = open-ended)">
              <input type="date" value={form.effectiveTo}
                onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
            <Field label="Notes" className="md:col-span-2 lg:col-span-3">
              <input type="text" maxLength={300} value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            </Field>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={createMut.isPending}
              className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              <Save size={14} /> Save rate
            </button>
            <button
              type="button"
              onClick={() => { setShowAdd(false); setForm(emptyForm()); setError(null); }}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {cardsQ.isLoading && <div className="text-slate-500">Loading…</div>}
      {cardsQ.isError && <div className="text-red-600">Failed to load rate cards.</div>}

      {grouped.length === 0 && cardsQ.data && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500">
          No rate cards yet. Click <strong>New rate</strong> to add the first one.
        </div>
      )}

      <div className="space-y-3">
        {grouped.map(([svcName, rows]) => (
          <div key={svcName} className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">{svcName}</div>
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Effective from</th>
                  <th className="px-3 py-2">Effective to</th>
                  <th className="px-3 py-2 text-right">Route rate</th>
                  <th className="px-3 py-2 text-right">Per-pkg</th>
                  <th className="px-3 py-2 text-right">Threshold</th>
                  <th className="px-3 py-2">Notes</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const status = classifyEffective(c, TODAY);
                  return (
                    <tr key={c.rateCardId} className="border-t border-slate-100">
                      <td className="px-3 py-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          status === 'CURRENT' ? 'bg-green-100 text-green-800'
                          : status === 'FUTURE' ? 'bg-blue-100 text-blue-800'
                          : 'bg-slate-100 text-slate-600'
                        }`}>{status}</span>
                      </td>
                      <td className="px-3 py-1.5 font-mono text-xs">{c.effectiveFrom}</td>
                      <td className="px-3 py-1.5 font-mono text-xs">{c.effectiveTo ?? '—'}</td>
                      <td className="px-3 py-1.5 text-right">${c.routeRate.toFixed(2)}</td>
                      <td className="px-3 py-1.5 text-right">${c.perPackageRate.toFixed(4)}</td>
                      <td className="px-3 py-1.5 text-right">{c.packageThreshold}</td>
                      <td className="px-3 py-1.5 text-xs text-slate-500">{c.notes ?? ''}</td>
                      <td className="px-3 py-1.5 text-right">
                        {status === 'CURRENT' && c.effectiveTo === null && (
                          <button
                            onClick={() => {
                              const d = window.prompt('Close this rate on (YYYY-MM-DD):', TODAY);
                              if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
                                patchMut.mutate({ id: c.rateCardId, body: { effectiveTo: d } });
                              }
                            }}
                            className="mr-2 text-xs text-slate-600 underline hover:text-slate-800"
                          >
                            Close
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (window.confirm('Delete this rate row? This is hard-delete and audit-logged.')) {
                              deleteMut.mutate(c.rateCardId);
                            }
                          }}
                          className="text-red-600 hover:text-red-800"
                          aria-label="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-xs font-medium text-slate-600 ${className ?? ''}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
