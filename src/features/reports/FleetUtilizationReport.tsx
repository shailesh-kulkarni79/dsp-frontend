import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getFleetUtilization } from './api';
import { LineChart, Legend } from './Chart';

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

export function FleetUtilizationReport() {
  const q = useQuery({ queryKey: ['reports', 'fleet-utilization', 'detail'], queryFn: () => getFleetUtilization() });
  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Fleet utilization</h1>
      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load report.</div>}
      {q.data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Active / spare vans" value={q.data.summary.totalActiveOrSpare} />
            <Tile label="Average utilization" value={`${q.data.summary.avgUtilizationPct}%`} />
            <Tile label="Window" value={`${q.data.summary.days} days`} />
            <Tile label="Today" value={q.data.series[q.data.series.length - 1]?.used ?? 0} />
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 text-sm font-medium text-slate-700">Vehicles used per day</div>
            <LineChart
              series={q.data.series.map((p) => ({ date: p.date, value: p.used }))}
              color="#3b82f6"
            />
            <Legend items={[{ label: 'Vehicles used', color: '#3b82f6' }]} />
          </div>
          <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Used</th>
                  <th className="px-3 py-2">Available</th>
                  <th className="px-3 py-2">Util.</th>
                </tr>
              </thead>
              <tbody>
                {q.data.series.map((r) => (
                  <tr key={r.date} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-mono text-xs">{r.date}</td>
                    <td className="px-3 py-1.5">{r.used}</td>
                    <td className="px-3 py-1.5">{r.available}</td>
                    <td className="px-3 py-1.5">{r.utilizationPct}%</td>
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
