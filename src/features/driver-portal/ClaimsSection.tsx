/**
 * Sprint B — Equipment Claims section for the driver Home screen.
 *
 * Renders the list of today's claimed assets as removable badges and
 * provides an "Add equipment" bottom-sheet for claiming new ones.
 *
 * Design:
 *  - Optimistic add: badge appears immediately; rolls back on server error.
 *  - Optimistic remove: badge disappears immediately; rolls back on error.
 *  - Bottom sheet: step 1 = pick type, step 2 = enter ref (optional).
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, X, Phone, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useDriverSession } from './session';
import {
  claimAsset,
  removeAsset,
  ASSET_TYPE_LABELS,
  type ClaimDTO,
  type ClaimableAssetType,
} from './api';

const ASSET_TYPES: ClaimableAssetType[] = ['PHONE', 'DOLLY', 'BATTERY_PACK', 'KEYS', 'BIN'];

function assetIcon(type: string) {
  if (type === 'PHONE') return <Smartphone className="h-3.5 w-3.5" aria-hidden />;
  return <Package className="h-3.5 w-3.5" aria-hidden />;
}

interface ClaimBadgeProps {
  claim: ClaimDTO;
  onRemove: (id: string) => void;
  removing: boolean;
}

function ClaimBadge({ claim, onRemove, removing }: ClaimBadgeProps) {
  const label = ASSET_TYPE_LABELS[claim.assetType as ClaimableAssetType] ?? claim.assetType;
  const display = claim.assetRef ? `${label} — ${claim.assetRef}` : label;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium
        ${removing ? 'bg-slate-100 text-slate-400' : 'bg-sky-100 text-sky-900'}`}
    >
      {assetIcon(claim.assetType)}
      {display}
      <button
        aria-label={`Remove ${display}`}
        onClick={() => onRemove(claim.driverDayAssetId)}
        disabled={removing}
        className="ml-1 rounded-full p-0.5 hover:bg-sky-200 disabled:cursor-not-allowed"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

// ---------- Bottom sheet ----------

interface AddSheetProps {
  onClose: () => void;
  onClaim: (type: ClaimableAssetType, ref: string) => void;
  isPending: boolean;
  error: string | null;
}

function AddSheet({ onClose, onClaim, isPending, error }: AddSheetProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedType, setSelectedType] = useState<ClaimableAssetType | null>(null);
  const [ref, setRef] = useState('');

  function pickType(type: ClaimableAssetType) {
    setSelectedType(type);
    setStep(2);
  }

  function submit() {
    if (!selectedType) return;
    onClaim(selectedType, ref.trim());
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-40 bg-black/40"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      {/* Sheet */}
      <div
        className="absolute bottom-0 left-0 right-0 rounded-t-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {step === 1 ? (
          <>
            <h2 className="mb-4 text-base font-semibold text-slate-900">What are you taking?</h2>
            <div className="grid grid-cols-2 gap-3">
              {ASSET_TYPES.map((type) => (
                <button
                  key={type}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800 active:bg-slate-100"
                  onClick={() => pickType(type)}
                >
                  {type === 'PHONE' ? (
                    <Phone className="h-6 w-6 text-sky-600" aria-hidden />
                  ) : (
                    <Package className="h-6 w-6 text-slate-500" aria-hidden />
                  )}
                  {ASSET_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
            <Button variant="outline" size="md" className="mt-4 w-full" onClick={onClose}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-base font-semibold text-slate-900">
              {selectedType && ASSET_TYPE_LABELS[selectedType]} — unit number?
            </h2>
            <p className="mb-3 text-sm text-slate-500">
              Enter the number on the label (optional — tap Confirm to skip).
            </p>
            <input
              autoFocus
              type="text"
              inputMode="text"
              placeholder="e.g. DOLLY-1 or 3"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              maxLength={64}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
            {error && (
              <p className="mt-2 text-sm text-rose-600">{error}</p>
            )}
            <div className="mt-4 flex gap-3">
              <Button
                variant="outline"
                size="md"
                className="flex-1"
                onClick={() => { setStep(1); setRef(''); }}
              >
                Back
              </Button>
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                onClick={submit}
                disabled={isPending}
              >
                {isPending ? 'Saving…' : 'Confirm'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Main component ----------

interface ClaimsSectionProps {
  claims: ClaimDTO[];
  operationDate: string;
}

export function ClaimsSection({ claims, operationDate }: ClaimsSectionProps) {
  const accessToken = useDriverSession((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());

  const claimMutation = useMutation({
    mutationFn: ({ type, ref }: { type: ClaimableAssetType; ref: string }) =>
      claimAsset(accessToken!, { assetType: type, assetRef: ref || undefined, operationDate }),
    onSuccess: () => {
      setSheetOpen(false);
      setClaimError(null);
      queryClient.invalidateQueries({ queryKey: ['driver-today'] });
    },
    onError: (err: unknown) => {
      const e = err as { meta?: { reason?: string }; detail?: string; message?: string };
      if (e?.meta?.reason === 'ALREADY_CLAIMED') {
        setClaimError('You already claimed this unit today. Pick a different one or skip the reference.');
      } else {
        setClaimError(e?.detail ?? e?.message ?? 'Could not save. Try again.');
      }
    },
  });

  function handleRemove(id: string) {
    if (!accessToken) return;
    setRemovingIds((prev) => new Set(prev).add(id));
    removeAsset(accessToken, id)
      .then(() => queryClient.invalidateQueries({ queryKey: ['driver-today'] }))
      .catch(() => setRemovingIds((prev) => { const s = new Set(prev); s.delete(id); return s; }));
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
          <Package className="h-4 w-4" aria-hidden />
          Equipment I'm taking today
        </span>
        <button
          onClick={() => { setClaimError(null); setSheetOpen(true); }}
          className="flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1 text-xs font-medium text-white active:bg-sky-700"
          aria-label="Add equipment"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> Add
        </button>
      </div>

      {claims.length === 0 ? (
        <p className="text-sm text-slate-400">Nothing claimed yet. Tap Add if you picked something up.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {claims.map((c) => (
            <ClaimBadge
              key={c.driverDayAssetId}
              claim={c}
              onRemove={handleRemove}
              removing={removingIds.has(c.driverDayAssetId)}
            />
          ))}
        </div>
      )}

      {sheetOpen && (
        <AddSheet
          onClose={() => setSheetOpen(false)}
          onClaim={(type, ref) => claimMutation.mutate({ type, ref })}
          isPending={claimMutation.isPending}
          error={claimError}
        />
      )}
    </div>
  );
}
