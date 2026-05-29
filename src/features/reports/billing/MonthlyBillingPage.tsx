/**
 * Monthly Amazon Billing Report — Sprint 10.
 *
 * Filters: year, month, station (optional). On change, fetches summary +
 * byDay + byService + byRoute in one round-trip. Shows a PROVISIONAL banner
 * when any operation day in the month is not CLOSED.
 *
 * Bonus is captured inline (Owner / Finance only) and re-fetches the report
 * so totalRevenue updates immediately.
 *
 * NOTE: download uses a direct anchor to the .xlsx endpoint. The backend
 * resolves auth from the bearer token in the Authorization header — when
 * downloading via <a> tag, the browser doesn't send it. We use the
 * apiClient's blob fetch path instead so the bearer goes through.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, AlertTriangle, Save } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useStationsLookup } from '@/lib/lookups/hooks';
import { toAppError } from '@/lib/api/errors';
import {
  getMonthlyBilling,
  getMonthlyBonus,
  putMonthlyBonus,
  monthlyBillingXlsxUrl,
  monthlyBillingPdfUrl,
} from './api';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function currentYearMonth(): { year: number; month: number } {
  const d = new Date();
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

function fmtUsd(n: number): string {
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

export function MonthlyBillingPage() {
  const qc = useQueryClient();
  const stations = useStationsLookup();
  const init = currentYearMonth();
  const [year, setYear] = useState(init.year);
  const [month, setMonth] = useState(init.month);
  const [stationId, setStationId] = useState<string>('');
  const [bonusInput, setBonusInput] = useState<string>('');
  const [bonusNote, setBonusNote] = useState<string>('');
  const [bonusError, setBonusError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Auto-pick first station once stations load
  useEffect(() => {
    if (!stationId && stations.data && stations.data.length > 0) {
      setStationId(stations.data[0]!.stationId);
    }
  }, [stationId, stations.data]);

  const stationIdNum = stationId ? Number(stationId) : undefined;

  const reportQ = useQuery({
    queryKey: ['reports', 'billing', 'monthly', year, month, stationIdNum ?? 'all'],
    queryFn: () => getMonthlyBilling({ year, month, stationId: stationIdNum }),
  });

  const bonusQ = useQuery({
    queryKey: ['monthly-bonus', year, month, stationIdNum],
    queryFn: () => stationIdNum ? getMonthlyBonus(year, month, stationIdNum) : Promise.resolve(null),
    enabled: !!stationIdNum,
  });

  useEffect(() => {
    if (bonusQ.data) {
      setBonusInput(String(bonusQ.data.amount));
      setBonusNote(bonusQ.data.note ?? '');
    } else {
      setBonusInput('');
      setBonusNote('');
    }
  }, [bonusQ.data]);

  const bonusMut = useMutation({
    mutationFn: () => {
      if (!stationIdNum) throw new Error('Select a station first.');
      const amt = bonusInput.trim() === '' ? 0 : Number(bonusInput);
      if (Number.isNaN(amt) || amt < 0) throw new Error('Bonus amount must be a non-negative number.');
      return putMonthlyBonus(year, month, stationIdNum, amt, bonusNote.trim() || null);
    },
    onSuccess: () => {
      setBonusError(null);
      qc.invalidateQueries({ queryKey: ['monthly-bonus', year, month, stationIdNum] });
      qc.invalidateQueries({ queryKey: ['reports', 'billing', 'monthly'] });
    },
    onError: (e: unknown) => setBonusError(toAppError(e).message),
  });

  async function downloadBlob(url: string, contentType: string, filename: string) {
    setDownloadError(null);
    try {
      const resp = await apiClient.get(url, { responseType: 'blob' });
      const blob = new Blob([resp.data as BlobPart], { type: contentType });
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setDownloadError(toAppError(e).message);
    }
  }
  const downloadXlsx = () => downloadBlob(
    monthlyBillingXlsxUrl({ year, month, stationId: stationIdNum }).replace(/^\/api\/v1/, ''),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `billing-${year}-${String(month).padStart(2, '0')}${stationIdNum ? `-stn${stationIdNum}` : ''}.xlsx`,
  );
  const downloadPdf = () => downloadBlob(
    monthlyBillingPdfUrl({ year, month, stationId: stationIdNum }),
    'application/pdf',
    `billing-${year}-${String(month).padStart(2, '0')}${stationIdNum ? `-stn${stationIdNum}` : ''}.pdf`,
  );

  const yearOptions = useMemo(() => {
    const ys: number[] = [];
    for (let y = init.year - 3; y <= init.year + 1; y++) ys.push(y);
    return ys;
  }, [init.year]);

  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Monthly Amazon Billing</h1>
      <p className="text-xs text-slate-500">
        Routes covered, packages (planned), driver-days, and computed revenue for the calendar month.
        Revenue uses the effective rate card per service type plus the monthly bonus line.
      </p>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <Field label="Year">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm">
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
        <Field label="Month">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm">
            {MONTH_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
          </select>
        </Field>
        <Field label="Station">
          <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm">
            <option value="">All stations</option>
            {(stations.data ?? []).map((s) => (
              <option key={s.stationId} value={s.stationId}>{s.stationCode} — {s.stationName}</option>
            ))}
          </select>
        </Field>
        <div className="ml-auto flex gap-2">
          <button onClick={downloadXlsx} className="focus-ring rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90">Download XLSX</button>
          <button onClick={downloadPdf} className="focus-ring rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Download PDF</button>
        </div>
      </div>

      {downloadError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{downloadError}</div>
      )}

      {reportQ.isLoading && <div className="text-slate-500">Loading report…</div>}
      {reportQ.isError && <div className="text-red-600">Failed to load report: {toAppError(reportQ.error).message}</div>}

      {reportQ.data && (
        <>
          {reportQ.data.isProvisional && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>PROVISIONAL — </strong>
                One or more operation days in this month are not yet CLOSED. Numbers will move as days finalise.
                <div className="mt-0.5 text-xs">{reportQ.data.provisionalReason}</div>
              </div>
            </div>
          )}

          {reportQ.data.report.summary.missingRateCardServiceTypes.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>Missing rate card</strong> for service type(s):{' '}
                {reportQ.data.report.summary.missingRateCardServiceTypes.join(', ')}
                .{' '}<Link to="/admin/rate-cards" className="underline">Add a rate</Link> so these routes count toward revenue.
              </div>
            </div>
          )}

          {/* KPI tiles */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Tile label="Routes run" value={reportQ.data.report.summary.totalRoutes} />
            <Tile label="Packages (planned)" value={reportQ.data.report.summary.totalPackages} />
            <Tile label="Driver-days" value={reportQ.data.report.summary.totalDriverDays} />
            <Tile label="Distinct drivers" value={reportQ.data.report.summary.distinctDriversMonth} />
            <Tile label="Route revenue" value={fmtUsd(reportQ.data.report.summary.routeRevenue)} />
            <Tile label="TOTAL REVENUE" value={fmtUsd(reportQ.data.report.summary.totalRevenue)} highlight />
          </div>

          {reportQ.data.report.summary.excludedRouteCount > 0 && (
            <div className="text-xs text-slate-500">
              {reportQ.data.report.summary.excludedRouteCount} route(s) excluded (CANCELLED, not dispatched, or missing rate card). See <em>By Route</em> table.
            </div>
          )}

          {/* Monthly bonus input */}
          {stationIdNum && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 text-sm font-semibold text-slate-700">Monthly bonus (this station / month)</div>
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Amount (USD)">
                  <input
                    type="number" step="0.01" min="0" value={bonusInput}
                    onChange={(e) => setBonusInput(e.target.value)}
                    className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </Field>
                <Field label="Note (audit log)" className="flex-1 min-w-[240px]">
                  <input
                    type="text" maxLength={300} value={bonusNote}
                    onChange={(e) => setBonusNote(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </Field>
                <button
                  onClick={() => bonusMut.mutate()}
                  disabled={bonusMut.isPending}
                  className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Save size={14} /> Save bonus
                </button>
              </div>
              {bonusError && <div className="mt-1 text-xs text-red-600">{bonusError}</div>}
              {bonusQ.data && (
                <div className="mt-1 text-xs text-slate-500">
                  Last saved: ${bonusQ.data.amount.toFixed(2)} at {new Date(bonusQ.data.updatedAt).toLocaleString()}
                </div>
              )}
            </div>
          )}

          {/* By day */}
          <SectionTable
            title="By day"
            headers={['Date', 'Routes', 'Packages', 'Driver-days', 'Revenue']}
            rows={reportQ.data.report.byDay.map((d) => [
              <span key={d.date} className="font-mono text-xs">{d.date}</span>,
              d.routes,
              d.packages,
              d.driverDays,
              fmtUsd(d.revenue),
            ])}
            emptyMessage="No billable routes in this month yet."
          />

          {/* By service */}
          <SectionTable
            title="By service type"
            headers={['Service type', 'Routes', 'Packages', 'Revenue', 'Rate card?']}
            rows={reportQ.data.report.byService.map((s) => [
              s.serviceTypeName,
              s.routes,
              s.packages,
              fmtUsd(s.revenue),
              s.missingRateCard
                ? <span key="m" className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">MISSING</span>
                : <span key="o" className="text-xs text-green-700">OK</span>,
            ])}
            emptyMessage="No service-type totals to show."
          />

          {/* By route */}
          <SectionTable
            title="By route (detail)"
            headers={['Date', 'Station', 'Route', 'Service', 'Pkgs', 'Rate', 'Adder', 'Revenue', 'Status']}
            rows={reportQ.data.report.byRoute.map((r) => [
              <span key="d" className="font-mono text-xs">{r.operationDate}</span>,
              r.stationCode,
              r.routeCode,
              <span key="s" className="text-xs">{r.serviceTypeName}</span>,
              r.numPackages,
              r.excludedReason ? '—' : fmtUsd(r.routeRate),
              r.excludedReason ? '—' : fmtUsd(r.packageAdder),
              r.excludedReason ? '—' : fmtUsd(r.revenue),
              r.excludedReason
                ? <span key="x" className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{r.excludedReason}</span>
                : <span key="b" className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">BILLABLE</span>,
            ])}
            emptyMessage="No routes for this filter."
          />
        </>
      )}
    </div>
  );
}

function Tile({ label, value, highlight }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${highlight ? 'border-accent bg-accent/5' : 'border-slate-200 bg-white'}`}>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-bold text-slate-900">{value}</div>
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

function SectionTable({
  title, headers, rows, emptyMessage,
}: {
  title: string;
  headers: string[];
  rows: React.ReactNode[][];
  emptyMessage: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
      <div className="border-b border-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">{title}</div>
      {rows.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-slate-500">{emptyMessage}</div>
      ) : (
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>{headers.map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} className="border-t border-slate-100">
                {cells.map((c, j) => <td key={j} className="px-3 py-1.5">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
