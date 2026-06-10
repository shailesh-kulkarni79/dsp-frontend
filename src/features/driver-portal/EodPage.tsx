/**
 * Sprint E — In-app End-of-Day wizard for the driver PWA.
 *
 * Route: /driver/eod  (outside AppLayout — same tier as /driver/home)
 *
 * Flow:
 *   1. Fetch GET /driver/me/signout-status.
 *      - If signout is VERIFIED or SUBMITTED → read-only "Day complete" screen.
 *      - Otherwise → three-step wizard.
 *   2. Step 1 : How was your day? + free notes.
 *   3. Step 2 : Return equipment (pre-populated from reconciliation[]).
 *   4. Step 3 : Required checks + submit.
 *
 * Auth: driver Bearer token from useDriverSession (NOT the dispatcher apiClient).
 * All signout mutations call the existing /api/v1/signouts/* endpoints with
 * the driver's access token explicitly attached. The DRIVER role has
 * `signout.draft-own`, which is sufficient for draft/patch/put/submit.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Package,
  Smartphone,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Send,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DriverShell } from './DriverShell';
import { useDriverSession } from './session';
import {
  getSignoutStatus,
  driverDraftSignout,
  driverPatchHeader,
  driverPutAssets,
  driverPutChecks,
  driverSubmitSignout,
  type HowWasYourDay,
  type EodAssetStatus,
  type EodCheckCode,
  type ReconciliationItem,
} from './api';

// ---------- Static catalogues ----------

const MOOD_OPTIONS: Array<{ value: HowWasYourDay; label: string; icon: React.ReactNode }> = [
  { value: 'GOOD',    label: 'Good',    icon: <ThumbsUp    className="h-6 w-6" /> },
  { value: 'NEUTRAL', label: 'Okay',    icon: <Minus       className="h-6 w-6" /> },
  { value: 'BAD',     label: 'Rough',   icon: <ThumbsDown  className="h-6 w-6" /> },
];

const ASSET_STATUS_OPTIONS: Array<{ value: EodAssetStatus; label: string }> = [
  { value: 'RETURNED',   label: 'Returned'   },
  { value: 'MISSING',    label: 'Missing'    },
  { value: 'DAMAGED',    label: 'Damaged'    },
  { value: 'NOT_ISSUED', label: 'Not issued' },
];

const ASSET_TYPE_LABELS: Record<string, string> = {
  PHONE: 'Phone', DOLLY: 'Dolly', BATTERY_PACK: 'Battery Pack', KEYS: 'Keys', BIN: 'Bin',
};

const REQUIRED_CHECKS: Array<{ code: EodCheckCode; label: string }> = [
  { code: 'DVIC_COMPLETE',       label: 'Completed the Daily Vehicle Inspection (DVIC)' },
  { code: 'FLEX_LOGOUT',         label: 'Signed out of the Flex App'                    },
  { code: 'MENTOR_LOGOUT',       label: 'Signed out of the Mentor App'                  },
  { code: 'BELONGINGS_CLEARED',  label: 'Cleared personal belongings from the van'      },
];

// ---------- Sub-components ----------

function AssetRow({
  item,
  status,
  onChange,
}: {
  item: ReconciliationItem;
  status: EodAssetStatus;
  onChange: (s: EodAssetStatus) => void;
}) {
  const label = ASSET_TYPE_LABELS[item.assetType] ?? item.assetType;
  const display = item.assetRef ? `${label} — ${item.assetRef}` : label;
  const isPhone = item.assetType === 'PHONE';

  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-1.5 min-w-0 flex-1 text-sm font-medium text-slate-800">
        {isPhone
          ? <Smartphone className="h-4 w-4 shrink-0 text-sky-600" aria-hidden />
          : <Package    className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        }
        <span className="truncate">{display}</span>
      </div>
      <select
        value={status}
        onChange={(e) => onChange(e.target.value as EodAssetStatus)}
        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
      >
        {ASSET_STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

function CheckRow({
  code,
  label,
  checked,
  onChange,
}: {
  code: EodCheckCode;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-sky-600"
      />
      <span className="text-sm text-slate-800 leading-snug">{label}</span>
    </label>
  );
}

// ---------- Step-progress indicator ----------

function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={`block h-1.5 w-6 rounded-full transition-colors ${
            i < current ? 'bg-sky-600' : i === current ? 'bg-sky-400' : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}

// ---------- Main page ----------

/**
 * Derive attestation initials from the authenticated driver's name.
 * The PWA driver is already signed in (PIN session), so we don't ask them to
 * re-key initials — their identity is the attestation. "Amit Kumar" -> "AK".
 * Backend accepts 1–4 chars; we cap at 4 and fall back to the first letters
 * of the name if it is a single token.
 */
function deriveInitials(displayName: string | undefined | null): string {
  const name = (displayName ?? '').trim();
  if (!name) return '';
  const parts = name.split(/\s+/).filter(Boolean);
  const letters =
    parts.length > 1
      ? parts.map((p) => p[0]).join('')
      : name.slice(0, 2);
  return letters.toUpperCase().slice(0, 4);
}

export function DriverEodPage() {
  const navigate = useNavigate();
  const accessToken = useDriverSession((s) => s.accessToken);
  const driver = useDriverSession((s) => s.driver);

  // Wizard state
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [mood, setMood] = useState<HowWasYourDay | null>(null);
  const [notes, setNotes] = useState('');
  const [assetStatuses, setAssetStatuses] = useState<Record<string, EodAssetStatus>>({});
  const [checks, setChecks] = useState<Record<EodCheckCode, boolean>>({
    DVIC_COMPLETE: false, FLEX_LOGOUT: false, MENTOR_LOGOUT: false, BELONGINGS_CLEARED: false,
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Fetch signout status on mount
  const statusQuery = useQuery({
    queryKey: ['driver-signout-status'],
    queryFn: () => getSignoutStatus(accessToken as string),
    enabled: !!accessToken,
    staleTime: 30_000,
  });

  // Pre-populate asset statuses from reconciliation when data arrives
  // (only if we haven't set them yet)
  const reconciliation = statusQuery.data?.reconciliation ?? [];
  const assetKey = (r: ReconciliationItem) =>
    `${r.assetType}:${r.assetRef ?? ''}`;

  function initAssetStatuses(items: ReconciliationItem[]) {
    const initial: Record<string, EodAssetStatus> = {};
    for (const r of items) {
      initial[assetKey(r)] = (r.returnStatus as EodAssetStatus) ?? 'RETURNED';
    }
    setAssetStatuses(initial);
  }

  // Run once when data arrives and assetStatuses is still empty
  if (reconciliation.length > 0 && Object.keys(assetStatuses).length === 0) {
    initAssetStatuses(reconciliation);
  }

  // Submit mutation
  const submitMut = useMutation({
    mutationFn: async () => {
      if (!accessToken) throw new Error('Not authenticated.');
      // 1. Get or create draft
      const { signoutId } = await driverDraftSignout(accessToken);
      // 2. Patch header — auto-attest with the signed-in driver's initials so
      //    the authenticated PWA flow doesn't force the driver to re-key them.
      const initials = deriveInitials(driver?.displayName);
      if (!initials) throw new Error('Your session is missing your name. Please sign in again.');
      await driverPatchHeader(accessToken, signoutId, {
        howWasYourDay: mood ?? undefined,
        freeNotes: notes.trim() || undefined,
        driverInitials: initials,
      });
      // 3. Put assets (only if there are claimed items)
      if (reconciliation.length > 0) {
        const rows = reconciliation.map((r) => ({
          assetType: r.assetType,
          ...(r.assetRef ? { assetRef: r.assetRef } : {}),
          status: assetStatuses[assetKey(r)] ?? 'RETURNED',
        }));
        await driverPutAssets(accessToken, signoutId, rows);
      }
      // 4. Put checks
      const checkRows = REQUIRED_CHECKS.map((c) => ({
        checkCode: c.code,
        passed: checks[c.code] ?? false,
      }));
      await driverPutChecks(accessToken, signoutId, checkRows);
      // 5. Submit
      await driverSubmitSignout(accessToken, signoutId);
    },
    onSuccess: () => {
      setSubmitError(null);
      setDone(true);
    },
    onError: (err: unknown) => {
      const e = err as { detail?: string; message?: string };
      setSubmitError(e?.detail ?? e?.message ?? 'Could not submit. Please try again.');
    },
  });

  // Guard: need an access token
  if (!accessToken) {
    return (
      <DriverShell title="End of Day">
        <p className="text-slate-600">Session expired. Please sign in again.</p>
        <Button variant="outline" size="md" className="mt-4" onClick={() => navigate('/driver/unlock')}>
          Back to sign-in
        </Button>
      </DriverShell>
    );
  }

  // Loading
  if (statusQuery.isLoading) {
    return (
      <DriverShell title="End of Day">
        <p className="text-slate-500">Loading…</p>
      </DriverShell>
    );
  }

  // Error fetching status
  if (statusQuery.isError) {
    return (
      <DriverShell title="End of Day">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" aria-hidden /> Couldn't load your sign-out
          </div>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => statusQuery.refetch()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </div>
      </DriverShell>
    );
  }

  const signout = statusQuery.data?.signout;
  const opDate = statusQuery.data?.operationDate ?? '';

  // Already submitted or verified — read-only confirmation
  if (!done && signout && (signout.status === 'SUBMITTED' || signout.status === 'VERIFIED')) {
    return (
      <DriverShell title="End of Day">
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" aria-hidden />
            <p className="mt-2 text-base font-semibold text-emerald-900">
              {signout.status === 'VERIFIED' ? 'Sign-out verified ✓' : 'Sign-out submitted'}
            </p>
            <p className="mt-1 text-sm text-emerald-700">
              {signout.status === 'VERIFIED'
                ? 'Your dispatcher has verified today\'s sign-out.'
                : 'Waiting for dispatcher to verify.'}
            </p>
          </div>
          <Button variant="outline" size="md" className="w-full" onClick={() => navigate('/driver/home')}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Button>
        </div>
      </DriverShell>
    );
  }

  // Done after submit
  if (done) {
    return (
      <DriverShell title="End of Day">
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" aria-hidden />
            <p className="mt-2 text-base font-semibold text-emerald-900">Sign-out submitted!</p>
            <p className="mt-1 text-sm text-emerald-700">
              Your dispatcher will verify this shortly.
            </p>
          </div>
          <Button variant="outline" size="md" className="w-full" onClick={() => navigate('/driver/home')}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Button>
        </div>
      </DriverShell>
    );
  }

  // ---------- Wizard ----------

  return (
    <DriverShell title="End of Day">
      <div className="space-y-4">
        {/* Date + progress */}
        <div>
          <p className="text-sm text-slate-500">{opDate}</p>
          <StepDots current={step} total={3} />
        </div>

        {/* Step 0 — How was your day? */}
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">How was your day?</h2>
            <div className="grid grid-cols-3 gap-3">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMood(m.value)}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors
                    ${mood === m.value
                      ? 'border-sky-500 bg-sky-50 text-sky-800'
                      : 'border-slate-200 bg-white text-slate-700 active:bg-slate-50'}`}
                >
                  {m.icon}
                  {m.label}
                </button>
              ))}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Any notes for the team? <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Traffic on Route 7, handed off 2 packages to station"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => setStep(1)}
            >
              Next <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
            <Button variant="outline" size="md" className="w-full" onClick={() => navigate('/driver/home')}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          </div>
        )}

        {/* Step 1 — Return equipment */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Return equipment</h2>
            {reconciliation.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No equipment was claimed at the start of today — nothing to return.
              </p>
            ) : (
              <div className="space-y-2">
                {reconciliation.map((r) => (
                  <AssetRow
                    key={assetKey(r)}
                    item={r}
                    status={assetStatuses[assetKey(r)] ?? 'RETURNED'}
                    onChange={(s) =>
                      setAssetStatuses((prev) => ({ ...prev, [assetKey(r)]: s }))
                    }
                  />
                ))}
              </div>
            )}
            <div className="flex gap-3">
              <Button variant="outline" size="md" className="flex-1" onClick={() => setStep(0)}>
                <ChevronLeft className="h-4 w-4" /> Back
              </Button>
              <Button variant="primary" size="md" className="flex-1" onClick={() => setStep(2)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2 — Required checks + submit */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Before you go</h2>
            <p className="text-sm text-slate-500">Confirm each item before submitting.</p>
            <div className="space-y-2">
              {REQUIRED_CHECKS.map((c) => (
                <CheckRow
                  key={c.code}
                  code={c.code}
                  label={c.label}
                  checked={checks[c.code]}
                  onChange={(v) => setChecks((prev) => ({ ...prev, [c.code]: v }))}
                />
              ))}
            </div>

            {submitError && (
              <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {submitError}
              </div>
            )}

            <div className="flex gap-3">
              <Button variant="outline" size="md" className="flex-1" onClick={() => setStep(1)}>
                <ChevronLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                variant="danger"
                size="md"
                className="flex-1"
                onClick={() => submitMut.mutate()}
                disabled={submitMut.isPending}
              >
                {submitMut.isPending ? (
                  'Submitting…'
                ) : (
                  <><Send className="h-4 w-4" /> Submit Sign-Out</>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </DriverShell>
  );
}
