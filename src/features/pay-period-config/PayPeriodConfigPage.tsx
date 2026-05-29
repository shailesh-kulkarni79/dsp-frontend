/**
 * Pay-period config admin — Sprint 12.
 *
 * Singleton per company. Operators change period type (weekly / bi-weekly /
 * semi-monthly / calendar month), anchor date, and OT rule (FLSA / California).
 * Changes are audit-logged and take effect for the next report query.
 */
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import {
  getPayPeriodConfig,
  putPayPeriodConfig,
  type OvertimeRule,
  type PeriodType,
} from '@/features/reports/driver-hours/api';
import { toAppError } from '@/lib/api/errors';

const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string }> = [
  { value: 'BIWEEKLY_SUN_SAT', label: 'Bi-weekly (Sun – Sat, every 14 days)' },
  { value: 'WEEKLY_SUN_SAT',   label: 'Weekly (Sun – Sat)' },
  { value: 'SEMI_MONTHLY',     label: 'Semi-monthly (1–15, 16–end)' },
  { value: 'CALENDAR_MONTH',   label: 'Calendar month (1st – last day)' },
];

const OT_OPTIONS: Array<{ value: OvertimeRule; label: string; hint: string }> = [
  { value: 'FLSA_FEDERAL', label: 'FLSA federal', hint: '>40h/Sun-Sat week = 1.5× — no daily OT.' },
  { value: 'CALIFORNIA',   label: 'California',   hint: '>8h/day = 1.5×; >12h/day = 2×; weekly >40h = 1.5×; 7th consecutive day = 1.5× (first 8h) then 2×.' },
];

export function PayPeriodConfigPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pay-period-config'], queryFn: getPayPeriodConfig });
  const [periodType, setPeriodType] = useState<PeriodType>('BIWEEKLY_SUN_SAT');
  const [anchorDate, setAnchorDate] = useState<string>('2026-01-04');
  const [overtimeRule, setOvertimeRule] = useState<OvertimeRule>('FLSA_FEDERAL');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (q.data) {
      setPeriodType(q.data.periodType);
      setAnchorDate(q.data.anchorDate);
      setOvertimeRule(q.data.overtimeRule);
    }
  }, [q.data]);

  const mut = useMutation({
    mutationFn: () => putPayPeriodConfig({ periodType, anchorDate, overtimeRule }),
    onSuccess: (row) => {
      setSaved(`Saved at ${new Date(row.updatedAt).toLocaleString()}`);
      setError(null);
      qc.invalidateQueries({ queryKey: ['pay-period-config'] });
      qc.invalidateQueries({ queryKey: ['reports', 'driver-hours'] });
    },
    onError: (e) => { setError(toAppError(e).message); setSaved(null); },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) { setError('Anchor date must be YYYY-MM-DD.'); return; }
    mut.mutate();
  }

  return (
    <div className="space-y-4 p-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Pay Period & Overtime Rule</h1>
        <p className="text-xs text-slate-500">
          Controls the period grouping and OT calculation used by the Monthly Driver Hours & OT report. One config per company.
        </p>
      </div>

      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load: {toAppError(q.error).message}</div>}

      <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-lg border border-slate-200 bg-white p-4">
        <Field label="Period type">
          <select value={periodType} onChange={(e) => setPeriodType(e.target.value as PeriodType)} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm">
            {PERIOD_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        <Field label="Anchor date (period start; must be a Sunday for WEEKLY / BIWEEKLY rules)">
          <input type="date" value={anchorDate} onChange={(e) => setAnchorDate(e.target.value)} className="w-48 rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
        </Field>
        <Field label="Overtime rule">
          <div className="space-y-2">
            {OT_OPTIONS.map((o) => (
              <label key={o.value} className="flex items-start gap-2 rounded-md border border-slate-200 p-2 hover:bg-slate-50">
                <input
                  type="radio" name="ot-rule" value={o.value}
                  checked={overtimeRule === o.value}
                  onChange={() => setOvertimeRule(o.value)}
                />
                <div>
                  <div className="text-sm font-medium text-slate-800">{o.label}</div>
                  <div className="text-xs text-slate-500">{o.hint}</div>
                </div>
              </label>
            ))}
          </div>
        </Field>
        {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {saved && <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{saved}</div>}
        <button
          type="submit"
          disabled={mut.isPending}
          className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          <Save size={14} /> Save config
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
