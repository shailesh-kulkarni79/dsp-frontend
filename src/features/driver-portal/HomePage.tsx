/**
 * /driver/home — start-of-day view: today's route, vehicle, phone + equipment
 * claim section (Sprint B). Requires an in-memory access token.
 */
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Truck, Map, LogOut, RefreshCw, AlertTriangle, Megaphone, Smartphone, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DriverShell } from './DriverShell';
import { useDriverSession } from './session';
import { getToday, logoutSession } from './api';
import { ClaimsSection } from './ClaimsSection';

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export function DriverHomePage() {
  const navigate = useNavigate();
  const accessToken = useDriverSession((s) => s.accessToken);
  const refreshToken = useDriverSession((s) => s.refreshToken);
  const clearAll = useDriverSession((s) => s.clearAll);

  const query = useQuery({
    queryKey: ['driver-today'],
    queryFn: () => getToday(accessToken as string),
    enabled: !!accessToken,
  });

  // Guard: no live access token in memory.
  if (!accessToken) {
    if (refreshToken) return <Navigate to="/driver/unlock" replace />;
    return (
      <DriverShell title="DSP Driver">
        <Navigate to="/driver/unlock" replace />
      </DriverShell>
    );
  }

  async function onSignOut() {
    if (refreshToken) await logoutSession(refreshToken);
    clearAll();
    navigate('/driver/unlock', { replace: true });
  }

  const data = query.data;
  const a = data?.assignment ?? null;

  return (
    <DriverShell title="Today">
      {query.isLoading && <p className="text-slate-600">Loading your day…</p>}

      {query.isError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" aria-hidden /> Couldn’t load your assignment
          </div>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Retry
          </Button>
        </div>
      )}

      {data && (
        <div className="space-y-4">
          <div>
            <p className="text-lg font-semibold">
              {data.driver.displayName.split(' ')[0]}’s route
            </p>
            <p className="text-sm text-slate-500">{data.operationDate}</p>
          </div>

          {a ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center gap-2 text-slate-900">
                <Truck className="h-5 w-5" aria-hidden />
                <span className="text-xl font-bold">{a.routeCode}</span>
              </div>
              <Row label="Service" value={a.serviceType} />
              <Row label="Wave" value={a.waveTime} />
              <Row label="Staging" value={a.stagingLocation} />
              <Row label="Vehicle" value={a.vehicle?.vehicleCode} />
              {/* Phone — resolved from equipment claims (Sprint B) */}
              {a.phone ? (
                <div className="flex items-baseline justify-between gap-4 py-1.5">
                  <span className="text-sm text-slate-500">Phone</span>
                  <span className="flex items-center gap-1 font-medium">
                    <Smartphone className="h-3.5 w-3.5 text-sky-600" aria-hidden />
                    {a.phone}
                  </span>
                </div>
              ) : null}
              {a.stagingLocation && (
                <div className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                  <Map className="h-3.5 w-3.5" aria-hidden /> Head to staging when you arrive
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-slate-600 shadow-sm">
              No assignment yet for today — check with dispatch.
            </div>
          )}

          {/* Sprint B — equipment claim section */}
          <ClaimsSection
            claims={data.claims ?? []}
            operationDate={data.operationDate}
          />

          <Button
            variant="danger"
            size="lg"
            className="w-full"
            onClick={() => navigate('/driver/report')}
          >
            <Megaphone className="h-4 w-4" aria-hidden /> Report an issue
          </Button>

          {/* Sprint E — EoD in-app */}
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => navigate('/driver/eod')}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden /> End My Day
          </Button>

          <Button variant="outline" size="md" className="w-full" onClick={onSignOut}>
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </div>
      )}
    </DriverShell>
  );
}
