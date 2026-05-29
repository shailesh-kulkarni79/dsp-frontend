/**
 * Tiny inline SVG charts — Sprint 9.
 *
 * Avoids the recharts dependency for MVP (we can swap later). Two primitives:
 *   <LineChart points={[{x,y}]} />     — single-series line, fixed 14-day x axis
 *   <StackedBarChart bars={[[{key,value}]]} />  — categorical stacks per bar
 *
 * Both are viewport-scaled SVG; the parent decides width/height via CSS.
 */
import { useMemo } from 'react';

const PADDING = { top: 8, right: 8, bottom: 22, left: 32 };
const WIDTH = 600;
const HEIGHT = 200;

export function LineChart({
  series,
  yLabel,
  color = '#0ea5e9',
}: {
  series: { date: string; value: number }[];
  yLabel?: string;
  color?: string;
}) {
  const { path, max, points, xTicks } = useMemo(() => {
    if (series.length === 0) return { path: '', max: 1, points: [], xTicks: [] as { x: number; label: string }[] };
    const max = Math.max(1, ...series.map((s) => s.value));
    const innerW = WIDTH - PADDING.left - PADDING.right;
    const innerH = HEIGHT - PADDING.top - PADDING.bottom;
    const step = series.length > 1 ? innerW / (series.length - 1) : 0;
    const points = series.map((s, i) => ({
      x: PADDING.left + i * step,
      y: PADDING.top + innerH - (s.value / max) * innerH,
      label: s.date,
      value: s.value,
    }));
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const tickEvery = Math.max(1, Math.ceil(series.length / 7));
    const xTicks = series
      .map((s, i) => ({ x: PADDING.left + i * step, label: s.date.slice(5) }))
      .filter((_, i) => i % tickEvery === 0);
    return { path, max, points, xTicks };
  }, [series]);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label={yLabel ?? 'chart'}>
      {/* Y axis */}
      <line x1={PADDING.left} y1={PADDING.top} x2={PADDING.left} y2={HEIGHT - PADDING.bottom} stroke="#cbd5e1" />
      {/* X axis */}
      <line x1={PADDING.left} y1={HEIGHT - PADDING.bottom} x2={WIDTH - PADDING.right} y2={HEIGHT - PADDING.bottom} stroke="#cbd5e1" />
      {/* Gridlines + Y ticks */}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = PADDING.top + (HEIGHT - PADDING.top - PADDING.bottom) * (1 - f);
        const val = Math.round(max * f);
        return (
          <g key={f}>
            <line x1={PADDING.left} y1={y} x2={WIDTH - PADDING.right} y2={y} stroke="#e2e8f0" strokeDasharray="2 3" />
            <text x={PADDING.left - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b">{val}</text>
          </g>
        );
      })}
      {/* X ticks */}
      {xTicks.map((t) => (
        <text key={t.x} x={t.x} y={HEIGHT - PADDING.bottom + 14} textAnchor="middle" fontSize="10" fill="#64748b">{t.label}</text>
      ))}
      {/* Line */}
      <path d={path} fill="none" stroke={color} strokeWidth={2} />
      {/* Points */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={2.5} fill={color} />
          <title>{`${p.label}: ${p.value}`}</title>
        </g>
      ))}
    </svg>
  );
}

export function StackedBarChart<T extends { date: string }>({
  series,
  keys,
  colors,
}: {
  // Generic over the row type so concrete DTOs flow through unchanged. The
  // chart reads only `date` plus the named numeric keys you pass in `keys`.
  series: ReadonlyArray<T>;
  keys: ReadonlyArray<keyof T & string>;
  colors: Record<string, string>;
}) {
  const readNum = (row: T, k: string): number => {
    const v = (row as Record<string, unknown>)[k];
    return typeof v === 'number' ? v : Number(v) || 0;
  };
  const { bars, max, xTicks } = useMemo(() => {
    if (series.length === 0) return { bars: [], max: 1, xTicks: [] as { x: number; label: string }[] };
    const max = Math.max(
      1,
      ...series.map((s) => keys.reduce((acc, k) => acc + readNum(s, k), 0)),
    );
    const innerW = WIDTH - PADDING.left - PADDING.right;
    const innerH = HEIGHT - PADDING.top - PADDING.bottom;
    const slot = innerW / series.length;
    const barW = Math.max(4, slot * 0.7);
    const bars = series.map((s, i) => {
      const x = PADDING.left + i * slot + (slot - barW) / 2;
      let yCursor = PADDING.top + innerH;
      const stacks: { key: string; y: number; h: number; value: number }[] = [];
      for (const k of keys) {
        const v = readNum(s, k);
        if (v === 0) continue;
        const h = (v / max) * innerH;
        yCursor -= h;
        stacks.push({ key: k, y: yCursor, h, value: v });
      }
      return { x, barW, stacks, label: s.date };
    });
    const tickEvery = Math.max(1, Math.ceil(series.length / 7));
    const xTicks = series
      .map((s, i) => ({ x: PADDING.left + i * slot + slot / 2, label: s.date.slice(5) }))
      .filter((_, i) => i % tickEvery === 0);
    return { bars, max, xTicks };
  }, [series, keys]);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img">
      <line x1={PADDING.left} y1={PADDING.top} x2={PADDING.left} y2={HEIGHT - PADDING.bottom} stroke="#cbd5e1" />
      <line x1={PADDING.left} y1={HEIGHT - PADDING.bottom} x2={WIDTH - PADDING.right} y2={HEIGHT - PADDING.bottom} stroke="#cbd5e1" />
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = PADDING.top + (HEIGHT - PADDING.top - PADDING.bottom) * (1 - f);
        const val = Math.round(max * f);
        return (
          <g key={f}>
            <line x1={PADDING.left} y1={y} x2={WIDTH - PADDING.right} y2={y} stroke="#e2e8f0" strokeDasharray="2 3" />
            <text x={PADDING.left - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#64748b">{val}</text>
          </g>
        );
      })}
      {xTicks.map((t) => (
        <text key={t.x} x={t.x} y={HEIGHT - PADDING.bottom + 14} textAnchor="middle" fontSize="10" fill="#64748b">{t.label}</text>
      ))}
      {bars.map((b) => (
        <g key={b.label}>
          {b.stacks.map((s) => (
            <rect key={s.key} x={b.x} y={s.y} width={b.barW} height={s.h} fill={colors[s.key] ?? '#94a3b8'}>
              <title>{`${b.label} · ${s.key}: ${s.value}`}</title>
            </rect>
          ))}
        </g>
      ))}
    </svg>
  );
}

export function Legend({ items }: { items: Array<{ label: string; color: string }> }) {
  return (
    <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
