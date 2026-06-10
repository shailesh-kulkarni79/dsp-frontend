/**
 * /driver/enroll/:token — one-time bootstrap from a dispatcher magic link.
 * Exchanges the token, then has the driver set a device PIN. On success the
 * device holds a persistent (refresh-token) session and lands on Home.
 */
import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { KeyRound, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DriverShell } from './DriverShell';
import { useDriverSession } from './session';
import { exchangeToken, enrollDevice, asDriverError } from './api';

type Phase = 'exchanging' | 'set-pin' | 'submitting' | 'failed';

const PIN_RE = /^\d{4,6}$/;

export function DriverEnrollPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const setBootstrap = useDriverSession((s) => s.setBootstrap);
  const setEnrolled = useDriverSession((s) => s.setEnrolled);

  const [phase, setPhase] = useState<Phase>('exchanging');
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    if (!token) {
      setError('This link is missing its token.');
      setPhase('failed');
      return;
    }
    exchangeToken(token)
      .then((r) => {
        setBootstrap({
          accessToken: r.accessToken,
          driver: { driverId: r.driver.id, displayName: r.driver.name },
        });
        setPhase('set-pin');
      })
      .catch((err) => {
        setError(asDriverError(err).detail ?? 'This link is invalid, expired, or already used.');
        setPhase('failed');
      });
  }, [token, setBootstrap]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!PIN_RE.test(pin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    if (pin !== confirm) {
      setError('PINs do not match.');
      return;
    }
    const { accessToken, deviceId } = useDriverSession.getState();
    if (!accessToken) {
      setError('Your link session expired. Ask dispatch for a new link.');
      return;
    }
    setPhase('submitting');
    try {
      const r = await enrollDevice(accessToken, { pin, deviceId });
      setEnrolled({ accessToken: r.accessToken, refreshToken: r.refreshToken, driver: r.driver });
      navigate('/driver/home', { replace: true });
    } catch (err) {
      setPhase('set-pin');
      setError(asDriverError(err).detail ?? asDriverError(err).message);
    }
  }

  return (
    <DriverShell title="Set up DSP Driver">
      {phase === 'exchanging' && <p className="text-slate-600">Opening your link…</p>}

      {phase === 'failed' && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            Couldn’t open this link
          </div>
          <p className="mt-2 text-sm">{error}</p>
        </div>
      )}

      {(phase === 'set-pin' || phase === 'submitting') && (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="flex items-center gap-2 text-slate-700">
            <KeyRound className="h-5 w-5" aria-hidden />
            <p className="text-sm">Create a PIN to open the app each day on this phone.</p>
          </div>

          <div className="space-y-1">
            <label htmlFor="pin" className="text-sm font-medium">
              New PIN (4–6 digits)
            </label>
            <Input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="confirm" className="text-sm font-medium">
              Confirm PIN
            </label>
            <Input
              id="confirm"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))}
            />
          </div>

          {error && <p className="text-sm text-rose-700">{error}</p>}

          <Button type="submit" size="lg" className="w-full" disabled={phase === 'submitting'}>
            {phase === 'submitting' ? 'Saving…' : 'Save PIN & continue'}
          </Button>
        </form>
      )}
    </DriverShell>
  );
}
