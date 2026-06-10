/**
 * Sprint B — Dispatcher Equipment Claims panel.
 *
 * Shows all equipment claimed by drivers for a given station + date.
 * Mounted as a tab alongside the sign-out queue in SignoutsPage.
 *
 * Read-only: dispatchers can see claims, not modify them.
 */
import { useQuery } from '@tanstack/react-query';
import { Package, RefreshCw, Smartphone } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api/client';
import { toAppError } from '@/lib/api/errors';

// ---------- Types ----------

interface ClaimDTO {
  driverDayAssetId: string;
  assetType: string;
  assetRef: string | null;
  notes: string | null;
  claimedAt: string;
}

interface DriverClaimGroup {
  driverId: string;
  displayName: string;
  claims: ClaimDTO[];
}

interface DayAssetsResp {
  operationDate: string;
  drivers: DriverClaimGroup[];
}

const ASSET_LABELS: Record<string, string> = {
  PHONE: 'Phone',
  DOLLY: 'Dolly',
  BATTERY_PACK: 'Battery Pack',
  KEYS: 'Keys',
  BIN: 'Bin',
};

// ---------- API ----------

async function fetchDayAssets(params: {
  operationDate?: string;
  stationId?: string;
}): Promise<DayAssetsResp> {
  try {
    const { data } = await apiClient.get<DayAssetsResp>('/driver/day-assets', { params });
    return data;
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Sub-components ----------

function AssetChip({ claim }: { claim: ClaimDTO }) {
  const label = ASSET_LABELS[claim.assetType] ?? claim.assetType;
  const display = claim.assetRef ? `${label} — ${claim.assetRef}` : label;
  const isPhone = claim.assetType === 'PHONE';

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
      {isPhone
        ? <Smartphone className="h-3 w-3 text-sky-600" aria-hidden />
        : <Package className="h-3 w-3 text-slate-400" aria-hidden />
      }
      {display}
    </span>
  );
}

// ---------- Main panel ----------

interface AssetClaimsPanelProps {
  stationId?: string;
  operationDate?: string;
}

export function AssetClaimsPanel({ stationId, operationDate }: AssetClaimsPanelProps) {
  const q = useQuery({
    queryKey: ['day-assets', stationId, operationDate],
    queryFn: () => fetchDayAssets({ stationId, operationDate }),
  });

  const totalClaims = q.data?.drivers.reduce((sum, d) => sum + d.claims.length, 0) ?? 0;
  const totalDrivers = q.data?.drivers.length ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {q.data
            ? `${totalDrivers} driver${totalDrivers === 1 ? '' : 's'} · ${totalClaims} claim${totalClaims === 1 ? '' : 's'}`
            : 'Loading…'}
        </p>
        <Button variant="outline" size="sm" onClick={() => q.refetch()}>
          <RefreshCw size={13} /> Refresh
        </Button>
      </div>

      {q.isError && (
        <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {(q.error as { detail?: string }).detail ?? 'Could not load equipment claims.'}
        </div>
      )}

      {q.data && q.data.drivers.length === 0 && (
        <Card className="p-6 text-center text-sm text-slate-400">
          No equipment claimed yet for this date and station.
        </Card>
      )}

      {q.data && q.data.drivers.map((group) => (
        <Card key={group.driverId} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{group.displayName}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {group.claims.length} item{group.claims.length === 1 ? '' : 's'}
              </p>
            </div>
            <Badge tone="info">{group.claims.length}</Badge>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {group.claims.map((c) => (
              <AssetChip key={c.driverDayAssetId} claim={c} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
