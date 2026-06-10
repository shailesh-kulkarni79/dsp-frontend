/**
 * /driver/report — driver raises an escalation ("Report an issue").
 * Category + short title + optional detail. On success, routes back to Home.
 */
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DriverShell } from './DriverShell';
import { useDriverSession } from './session';
import { raiseEscalation, asDriverError, type EscalationCategory, type VehicleSubType } from './api';

const CATEGORIES: { value: EscalationCategory; label: string; hint: string }[] = [
  { value: 'VEHICLE', label: 'Vehicle / equipment', hint: 'e.g. brakes, AC, flat, broken step' },
  { value: 'SCHEDULE', label: 'Schedule / shift', hint: 'e.g. can’t work a day, swap request' },
  { value: 'OTHER', label: 'Something else', hint: 'anything else dispatch should know' },
];

// Driver-facing labels for the structured vehicle sub-type. The SERVER maps
// these to a severity — the driver is classifying the problem, not its urgency.
const VEHICLE_SUBTYPES: { value: VehicleSubType; label: string }[] = [
  { value: 'BRAKES', label: 'Brakes' },
  { value: 'STEERING', label: 'Steering' },
  { value: 'TYRES', label: 'Tyres / wheels' },
  { value: 'COLLISION', label: 'Collision or damage' },
  { value: 'FIRE_SMOKE', label: 'Smoke or fire' },
  { value: 'STUCK_IN_TRAFFIC', label: 'Stuck in live traffic' },
  { value: 'WARNING_LIGHT', label: 'Dashboard warning light' },
  { value: 'MECHANICAL', label: 'Mechanical (engine, transmission…)' },
  { value: 'COSMETIC', label: 'Cosmetic / comfort (AC, seat…)' },
  { value: 'OTHER', label: 'Something else' },
];

export function DriverReportPage() {
  const navigate = useNavigate();
  const accessToken = useDriverSession((s) => s.accessToken);
  const refreshToken = useDriverSession((s) => s.refreshToken);

  const [category, setCategory] = useState<EscalationCategory>('VEHICLE');
  const [vehicleSubType, setVehicleSubType] = useState<VehicleSubType | ''>('');
  const [injuryReported, setInjuryReported] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // Must be unlocked (in-memory token) to report.
  if (!accessToken) {
    return <Navigate to={refreshToken ? '/driver/unlock' : '/driver/home'} replace />;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError('Please describe the issue in a few words.');
      return;
    }
    setBusy(true);
    try {
      await raiseEscalation(accessToken as string, {
        category,
        title: title.trim(),
        description: description.trim() || undefined,
        vehicleSubType: category === 'VEHICLE' && vehicleSubType ? vehicleSubType : undefined,
        injuryReported: injuryReported || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(asDriverError(err).detail ?? asDriverError(err).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <DriverShell title="Reported">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5" aria-hidden /> Sent to dispatch
          </div>
          <p className="mt-2 text-sm">
            The right people have been notified. You’ll be told when it’s actioned.
          </p>
        </div>
        <Button size="lg" className="mt-4 w-full" onClick={() => navigate('/driver/home', { replace: true })}>
          Back to today
        </Button>
      </DriverShell>
    );
  }

  return (
    <DriverShell title="Report an issue">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategory(c.value)}
              className={
                'w-full rounded-lg border p-3 text-left ' +
                (category === c.value
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-900')
              }
            >
              <div className="font-medium">{c.label}</div>
              <div className={'text-xs ' + (category === c.value ? 'text-slate-300' : 'text-slate-500')}>
                {c.hint}
              </div>
            </button>
          ))}
        </div>

        {category === 'VEHICLE' && (
          <div className="space-y-1">
            <label htmlFor="subtype" className="text-sm font-medium">
              What kind of vehicle issue?
            </label>
            <select
              id="subtype"
              className="focus-ring h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={vehicleSubType}
              onChange={(e) => setVehicleSubType(e.target.value as VehicleSubType)}
            >
              <option value="">Select the closest match…</option>
              {VEHICLE_SUBTYPES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <p className="text-xs text-slate-500">
              This helps us route safety-critical issues immediately.
            </p>
          </div>
        )}

        <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <input
            type="checkbox"
            checked={injuryReported}
            onChange={(e) => setInjuryReported(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-rose-600"
          />
          <span className="text-sm text-slate-800">
            Was anyone injured?
            <span className="block text-xs text-slate-500">Tick this if you or anyone else was hurt — it’s treated as a top priority.</span>
          </span>
        </label>

        <div className="space-y-1">
          <label htmlFor="title" className="text-sm font-medium">
            What’s the issue?
          </label>
          <Input
            id="title"
            maxLength={200}
            placeholder="e.g. Brakes feel soft on the step van"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="desc" className="text-sm font-medium">
            More detail (optional)
          </label>
          <textarea
            id="desc"
            rows={3}
            maxLength={1000}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus-ring"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {error && (
          <p className="flex items-center gap-1 text-sm text-rose-700">
            <AlertTriangle className="h-4 w-4" aria-hidden /> {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          <Send className="h-4 w-4" aria-hidden /> {busy ? 'Sending…' : 'Send to dispatch'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          className="w-full"
          onClick={() => navigate('/driver/home')}
        >
          Cancel
        </Button>
      </form>
    </DriverShell>
  );
}
