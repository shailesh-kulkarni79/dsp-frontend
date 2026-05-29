import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getDispatchReadiness } from './api';
import { LineChart, Legend } from './Chart';

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

export function DispatchReadinessReport() {
  const q = useQuery({ queryKey: ['reports', 'dispatch-readiness', 'detail'], queryFn: () => getDispatchReadiness() });

  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Dispatch readiness</h1>
      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load report.</div>}
      {q.data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile label="Date" value={q.data.operationDate} />
            <Tile label="Routes assigned" value={`${q.data.assignedRoutes} / ${q.data.totalRoutes}`} />
            <Tile label="Drivers available" value={q.data.availableDrivers} />
            <Tile label="Vans available" value={q.data.vansAvailable} />
            <Tile label="Closure" value={q.data.closureStatus} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile label="Draft" value={q.data.signoutSummary.draft} />
            <Tile label="Submitted" value={q.data.signoutSummary.submitted} />
            <Tile label="Verified" value={q.data.signoutSummary.verified} />
            <Tile label="Rejected" value={q.data.signoutSummary.rejected} />
            <Tile label="Reopened" value={q.data.signoutSummary.reopened} />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 text-sm font-medium text-slate-700">Assignments — rolling 14 days</div>
            <LineChart
              series={q.data.series.map((p) => ({ date: p.date, value: p.assigned }))}
              yLabel="assigned"
              color="#10b981"
            />
            <Legend items={[{ label: 'Assigned routes per day', color: '#10b981' }]} />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Assigned</th>
                  <th className="px-3 py-2">Unassigned</th>
                </tr>
              </thead>
              <tbody>
                {q.data.series.map((r) => (
                  <tr key={r.date} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-mono text-xs">{r.date}</td>
                    <td className="px-3 py-1.5">{r.total}</td>
                    <td className="px-3 py-1.5 text-emerald-700">{r.assigned}</td>
                    <td className="px-3 py-1.5 text-amber-700">{r.unassigned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
