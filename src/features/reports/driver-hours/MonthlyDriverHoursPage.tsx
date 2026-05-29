/**
 * Monthly Driver Hours & OT — Sprint 11.
 *
 * Pay-period type + OT rule come from the company-wide PayPeriodConfig.
 * The page shows one card per pay period whose end-date falls in the selected
 * month; each card lists per-driver regular / OT / total hours and utilization.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useStationsLookup } from '@/lib/lookups/hooks';
import { toAppError } from '@/lib/api/errors';
import { getMonthlyDriverHours, monthlyDriverHoursPdfUrl, monthlyDriverHoursXlsxUrl } from './api';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const now = new Date();

export function MonthlyDriverHoursPage() {
  const stations = useStationsLookup();
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [stationId, setStationId] = useState<string>('');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!stationId && stations.data && stations.data.length > 0) {
      setStationId(stations.data[0]!.stationId);
    }
  }, [stationId, stations.data]);
  const stationIdNum = stationId ? Number(stationId) : undefined;

  const q = useQuery({
    queryKey: ['reports', 'driver-hours', 'monthly', year, month, stationIdNum ?? 'all'],
    queryFn: () => getMonthlyDriverHours({ year, month, stationId: stationIdNum }),
  });

  const yearOptions = useMemo(() => {
    const ys: number[] = [];
    for (let y = now.getUTCFullYear() - 3; y <= now.getUTCFullYear() + 1; y++) ys.push(y);
    return ys;
  }, []);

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
    monthlyDriverHoursXlsxUrl({ year, month, stationId: stationIdNum }),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `driver-hours-${year}-${String(month).padStart(2, '0')}${stationIdNum ? `-stn${stationIdNum}` : ''}.xlsx`,
  );
  const downloadPdf = () => downloadBlob(
    monthlyDriverHoursPdfUrl({ year, month, stationId: stationIdNum }),
    'application/pdf',
    `driver-hours-${year}-${String(month).padStart(2, '0')}${stationIdNum ? `-stn${stationIdNum}` : ''}.pdf`,
  );

  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Monthly Driver Hours & Overtime</h1>
      <p className="text-xs text-slate-500">
        Per-driver hours grouped by pay period. OT computed per company rule. Source: Driver Hours daily entries.
      </p>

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

      {downloadError && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{downloadError}</div>}
      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load: {toAppError(q.error).message}</div>}

      {q.data && (
        <>
          {q.data.isProvisional && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>PROVISIONAL — one or more days in this month are not yet CLOSED. Numbers will move as days finalise.</div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <strong>Config:</strong> {q.data.config.periodType} · OT rule {q.data.config.overtimeRule} · anchor {q.data.config.anchorDate}
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            <Tile label="Drivers" value={q.data.monthTotals.drivers} />
            <Tile label="Regular hours" value={q.data.monthTotals.regularHours} />
            <Tile label="OT hours" value={q.data.monthTotals.overtimeHours} />
            <Tile label="DT hours" value={q.data.monthTotals.doubletimeHours} />
            <Tile label="TOTAL hours" value={q.data.monthTotals.totalHours} highlight />
          </div>

          {q.data.periods.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              No pay periods end in this month. Try a different month.
            </div>
          )}

          {q.data.periods.map((p, i) => (
            <div key={p.periodStart} className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <div className="border-b border-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">
                Period {i + 1}: {p.periodStart} → {p.periodEnd}
              </div>
              {p.rows.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-slate-500">No driver activity in this period.</div>
              ) : (
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Driver</th>
                      <th className="px-3 py-2 text-right">Available days</th>
                      <th className="px-3 py-2 text-right">Worked days</th>
                      <th className="px-3 py-2 text-right">Regular</th>
                      <th className="px-3 py-2 text-right">OT</th>
                      <th className="px-3 py-2 text-right">DT</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2 text-right">Util.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.rows.map((r) => (
                      <tr key={r.driverId} className="border-t border-slate-100">
                        <td className="px-3 py-1.5">{r.driverName}</td>
                        <td className="px-3 py-1.5 text-right">{r.availableDays}</td>
                        <td className="px-3 py-1.5 text-right">{r.workedDays}</td>
                        <td className="px-3 py-1.5 text-right">{r.regularHours.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.overtimeHours.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.doubletimeHours.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold">{r.totalHours.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.utilizationPct === null ? '—' : `${r.utilizationPct}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
