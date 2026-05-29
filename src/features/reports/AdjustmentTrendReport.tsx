import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getAdjustmentTrend } from './api';
import { Legend, StackedBarChart } from './Chart';

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

const KEYS = ['CANCELLED', 'REDUCED', 'ADDITIONAL', 'DROPPED', 'VEHICLE_SWAP', 'DRIVER_REPLACEMENT', 'CALL_OFF', 'other'] as const;
const COLORS: Record<string, string> = {
  CANCELLED: '#ef4444',
  REDUCED: '#f97316',
  ADDITIONAL: '#10b981',
  DROPPED: '#facc15',
  VEHICLE_SWAP: '#0ea5e9',
  DRIVER_REPLACEMENT: '#a855f7',
  CALL_OFF: '#ec4899',
  other: '#94a3b8',
};

export function AdjustmentTrendReport() {
  const q = useQuery({ queryKey: ['reports', 'adjustment-trend', 'detail'], queryFn: () => getAdjustmentTrend() });
  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Adjustment trend</h1>
      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load report.</div>}
      {q.data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-8">
            <Tile label="Cancelled" value={q.data.summary.cancelled} />
            <Tile label="Reduced" value={q.data.summary.reduced} />
            <Tile label="Additional" value={q.data.summary.additional} />
            <Tile label="Dropped" value={q.data.summary.dropped} />
            <Tile label="Vehicle swap" value={q.data.summary.vehicleSwap} />
            <Tile label="Driver repl." value={q.data.summary.driverReplacement} />
            <Tile label="Call-off" value={q.data.summary.callOff} />
            <Tile label="Other" value={q.data.summary.other} />
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 text-sm font-medium text-slate-700">By day (last {q.data.summary.days})</div>
            <StackedBarChart series={q.data.series} keys={KEYS} colors={COLORS} />
            <Legend items={KEYS.map((k) => ({ label: k, color: COLORS[k] }))} />
          </div>
        </>
      )}
    </div>
  );
}
