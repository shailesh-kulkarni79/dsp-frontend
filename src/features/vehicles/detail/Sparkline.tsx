interface Point { x: number; y: number }

interface SparklineProps {
  values: number[];
  height?: number;
  width?: number;
  min?: number;
  max?: number;
}

/**
 * Inline SVG sparkline — no chart library.
 * Renders a smooth line over the supplied values.
 */
export function Sparkline({ values, height = 40, width = 160, min, max }: SparklineProps) {
  if (values.length === 0) return <span className="text-xs text-slate-400">no data</span>;
  const lo = min ?? Math.min(...values);
  const hi = max ?? Math.max(...values);
  const range = hi - lo || 1;

  const points: Point[] = values.map((v, i) => ({
    x: (i / Math.max(values.length - 1, 1)) * width,
    y: height - ((v - lo) / range) * height,
  }));

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible">
      <path d={path} fill="none" stroke="#1D4ED8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={1.8} fill="#1D4ED8" />
      ))}
    </svg>
  );
}
