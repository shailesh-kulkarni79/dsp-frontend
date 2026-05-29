/**
 * Reusable station picker dropdown.
 *
 * Renders human-readable "CODE — Station Name" entries; the parent component
 * receives both the numeric stationId AND the stationCode via onChange, so the
 * vehicle filter (and other code-keyed APIs) can be set without a second lookup.
 */
import { useEffect } from 'react';
import { useStationsLookup } from '@/lib/lookups/hooks';
import type { StationLookup } from '@/lib/lookups/api';

interface Props {
  value: string; // stationId as string
  onChange: (next: { stationId: string; stationCode: string; station: StationLookup | null }) => void;
  /** Render an "All stations" sentinel at the top. */
  allowEmpty?: boolean;
  /** Auto-select the first station once the list loads if value is empty. */
  autoSelectFirst?: boolean;
  className?: string;
  id?: string;
  disabled?: boolean;
}

export function StationSelect({
  value,
  onChange,
  allowEmpty = false,
  autoSelectFirst = false,
  className,
  id,
  disabled,
}: Props) {
  const q = useStationsLookup();

  // Auto-select first station when caller opts in and the list arrives.
  useEffect(() => {
    if (!autoSelectFirst) return;
    if (value) return;
    const first = q.data?.[0];
    if (!first) return;
    onChange({ stationId: first.stationId, stationCode: first.stationCode, station: first });
    // We intentionally depend on the data only — onChange is a stable closure
    // in caller code per convention, and including it would cause loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, autoSelectFirst]);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    if (!id) {
      onChange({ stationId: '', stationCode: '', station: null });
      return;
    }
    const st = q.data?.find((s) => s.stationId === id) ?? null;
    onChange({
      stationId: id,
      stationCode: st?.stationCode ?? '',
      station: st,
    });
  }

  const isLoading = q.isLoading;
  const isError = q.isError;

  return (
    <select
      id={id}
      value={value}
      onChange={handleChange}
      disabled={disabled || isLoading || isError}
      className={
        'focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 ' +
        (className ?? '')
      }
    >
      {isLoading && <option value="">Loading stations…</option>}
      {isError && <option value="">Could not load stations</option>}
      {!isLoading && !isError && (
        <>
          {allowEmpty && <option value="">All stations</option>}
          {!allowEmpty && !value && <option value="">Select a station…</option>}
          {q.data?.map((s) => (
            <option key={s.stationId} value={s.stationId}>
              {s.stationCode} — {s.stationName}
            </option>
          ))}
          {q.data?.length === 0 && (
            <option value="" disabled>
              No stations configured
            </option>
          )}
        </>
      )}
    </select>
  );
}
