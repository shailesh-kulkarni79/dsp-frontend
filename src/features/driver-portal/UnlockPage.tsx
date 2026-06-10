/**
 * /driver/unlock — cold-open PIN gate. The device already holds a refresh
 * token (from enrolment); the PIN mints a fresh access token for this session.
 */
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DriverShell, RequestLinkNotice } from './DriverShell';
import { useDriverSession } from './session';
import { unlockSession, asDriverError } from './api';

const PIN_RE = /^\d{4,6}$/;

export function DriverUnlockPage() {
  const navigate = useNavigate();
  const refreshToken = useDriverSession((s) => s.refreshToken);
  const deviceId = useDriverSession((s) => s.deviceId);
  const driver = useDriverSession((s) => s.driver);
  const setUnlocked = useDriverSession((s) => s.setUnlocked);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);

  // No enrolment on this device → nothing to unlock.
  if (!refreshToken) {
    return (
      <DriverShell title="DSP Driver">
        <RequestLinkNotice />
      </DriverShell>
    );
  }

  if (locked) {
    return (
      <DriverShell title="DSP Driver">
        <RequestLinkNotice reason="Too many incorrect PINs" />
      </DriverShell>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!PIN_RE.test(pin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    setBusy(true);
    try {
      const r = await unlockSession({ pin, deviceId, refreshToken: refreshToken! });
      setUnlocked({ accessToken: r.accessToken, refreshToken: r.refreshToken });
      navigate('/driver/home', { replace: true });
    } catch (err) {
      const de = asDriverError(err);
      if (de.status === 423) {
        setLocked(true);
      } else if (de.status === 401 && typeof de.attemptsRemaining === 'number') {
        setError(`Incorrect PIN. ${de.attemptsRemaining} attempt(s) left.`);
      } else {
        setError(de.detail ?? de.message);
      }
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <DriverShell title="DSP Driver">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <p className="text-lg font-semibold">
            {driver ? `Welcome back, ${driver.displayName.split(' ')[0]}` : 'Welcome back'}
          </p>
          <p className="text-sm text-slate-600">Enter your PIN to start.</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="pin" className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="h-4 w-4" aria-hidden /> PIN
          </label>
          <Input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
        </div>

        {error && <p className="text-sm text-rose-700">{error}</p>}

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? 'Checking…' : 'Unlock'}
        </Button>
      </form>
    </DriverShell>
  );
}
