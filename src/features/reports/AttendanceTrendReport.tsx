import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getAttendanceTrend } from './api';
import { Legend, StackedBarChart } from './Chart';

function Tile({ label, value, tone }: { label: string; value: number; tone?: 'amber' | 'red' }) {
  const ring = tone === 'red' ? 'ring-red-200' : tone === 'amber' ? 'ring-amber-200' : 'ring-slate-200';
  return (
    <div className={`rounded-lg bg-white p-3 ring-1 ${ring}`}>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

const KEYS = ['CALL_OFF', 'NO_SHOW', 'STANDBY', 'RESCUE', 'EXTRA', 'REPLACEMENT', 'other'] as const;
const COLORS: Record<string, string> = {
  CALL_OFF: '#f97316',
  NO_SHOW: '#ef4444',
  STANDBY: '#0ea5e9',
  RESCUE: '#10b981',
  EXTRA: '#a855f7',
  REPLACEMENT: '#facc15',
  other: '#94a3b8',
};

export function AttendanceTrendReport() {
  const q = useQuery({ queryKey: ['reports', 'attendance-trend', 'detail'], queryFn: () => getAttendanceTrend() });
  return (
    <div className="space-y-4 p-6">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to reports
      </Link>
      <h1 className="text-xl font-semibold text-slate-800">Attendance trend</h1>
      {q.isLoading && <div className="text-slate-500">Loading…</div>}
      {q.isError && <div className="text-red-600">Failed to load report.</div>}
      {q.data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-7">
            <Tile label="Call-offs" value={q.data.summary.callOff} tone="amber" />
            <Tile label="No-shows" value={q.data.summary.noShow} tone="red" />
            <Tile label="Standby" value={q.data.summary.standby} />
            <Tile label="Rescues" value={q.data.summary.rescue} />
            <Tile label="Extras" value={q.data.summary.extra} />
            <Tile label="Replacements" value={q.data.summary.replacement} />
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
