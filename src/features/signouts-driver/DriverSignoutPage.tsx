/**
 * Driver mobile sign-out page — Sprint 8.
 *
 * Route: /driver/signout/:token  (rendered OUTSIDE the dispatcher AppLayout)
 *
 * Flow:
 *   1. Mount → exchange URL token for an access JWT (axios direct call, no Bearer).
 *   2. Store JWT in the shared auth store so apiClient picks it up.
 *   3. GET-or-create the driver's DRAFT sign-out for today.
 *   4. Render single-column sections: How was your day → Assets → Required Checks
 *      → Incidents (conditional photo capture) → Signature + initials → Submit.
 *   5. Each section saves on blur / on change to its dedicated endpoint, so
 *      losing battery mid-form doesn't lose data (server-side DRAFT lives).
 *   6. Submit posts /signouts/:id/submit with an Idempotency-Key.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, Send, Truck, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/features/auth/store';
import { SignaturePad } from './SignaturePad';
import {
  exchangeToken,
  getOrCreateDraft,
  getSignout,
  patchHeader,
  putAssets,
  putChecks,
  putIncidents,
  submitSignout,
  type AssetStatus,
  type AssetType,
  type CheckCode,
  type IncidentType,
  type SignoutDto,
} from './api';

// ---------- Static catalogues ----------

const ASSET_TYPES: { type: AssetType; label: string }[] = [
  { type: 'PHONE', label: 'Phone' },
  { type: 'BATTERY_PACK', label: 'Battery pack' },
  { type: 'KEYS', label: 'Van keys' },
  { type: 'DOLLY', label: 'Dolly' },
  { type: 'BIN', label: 'Bin' },
  { type: 'PACKAGES', label: 'Undelivered packages' },
];

const ASSET_STATUSES: { value: AssetStatus; label: string }[] = [
  { value: 'RETURNED', label: 'Returned' },
  { value: 'MISSING', label: 'Missing' },
  { value: 'DAMAGED', label: 'Damaged' },
  { value: 'NOT_ISSUED', label: 'Not issued' },
];

const REQUIRED_CHECK_DEFS: { code: CheckCode; label: string }[] = [
  { code: 'DVIC_COMPLETE', label: 'DVIC (Daily Vehicle Inspection) completed' },
  { code: 'FLEX_LOGOUT', label: 'Signed out of Flex App' },
  { code: 'MENTOR_LOGOUT', label: 'Signed out of Mentor App' },
  { code: 'BELONGINGS_CLEARED', label: 'Cleared personal belongings from the van' },
];

const OPTIONAL_CHECK_DEFS: { code: CheckCode; label: string }[] = [
  { code: 'RESCUE_PERFORMED', label: 'Did you rescue another driver today?' },
  { code: 'PACKAGES_RETURNED', label: 'Did you return any undelivered packages?' },
];

const INCIDENT_DEFS: { type: IncidentType; label: string; severeNote: string }[] = [
  { type: 'VAN_DAMAGE_OR_STUCK', label: 'Did the van get damaged or stuck?', severeNote: 'Notifies Ops + Fleet.' },
  { type: 'THIRD_PARTY_PROPERTY', label: 'Did you damage any third-party property?', severeNote: 'Notifies Ops + Safety + Legal.' },
  { type: 'DRIVER_INJURY', label: 'Did you get injured while on shift?', severeNote: 'Notifies Safety + HR + Ops.' },
  { type: 'VAN_ISSUE', label: 'Any mechanical issue with the van?', severeNote: 'Opens a maintenance ticket.' },
];

// ---------- Page ----------

export function DriverSignoutPage() {
  const { token } = useParams<{ token: string }>();
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clear);

  const [exchanged, setExchanged] = useState(false);
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const [driverName, setDriverName] = useState<string>('');
  const [operationDate, setOperationDate] = useState<string>('');

  // Per-component guard: even though `exchangeToken` is deduped at module
  // level, this prevents the second StrictMode mount from running the
  // post-exchange side effects twice (clearSession, setSession etc.).
  const exchangedForTokenRef = useRef<string | null>(null);

  // (1) Exchange the URL token for a real JWT.
  //
  // Note on React StrictMode: in dev, the effect mounts → cleans up → mounts
  // again. We deliberately do NOT use a "cancelled" flag inside the success
  // branch because doing so kills the first mount's resolved exchange while
  // the second mount returns early via the ref guard — net effect: page hangs
  // on "Opening your sign-out…" forever even though the exchange succeeded.
  //
  // Safety relies on:
  //   - `exchangedForTokenRef` per-mount: prevents the same effect re-running
  //     the exchange on a remount that shares this component instance.
  //   - Module-level `inflight` + `resolved` cache in api.ts: prevents a
  //     concurrent second HTTP call from being made even if the ref guard
  //     misses (e.g. token prop changes momentarily).
  //   - Token is single-use server-side; sessionStorage caches the response so
  //     a refresh in the same tab doesn't burn the link.
  useEffect(() => {
    async function run() {
      if (!token) {
        setExchangeError('Missing magic-link token in URL.');
        return;
      }
      if (exchangedForTokenRef.current === token) {
        return;
      }
      exchangedForTokenRef.current = token;
      // Clear any stale dispatcher token in this browser tab first — we don't
      // want to send dispatcher creds to /draft.
      clearSession();
      try {
        const out = await exchangeToken(token);
        setSession({
          accessToken: out.accessToken,
          refreshToken: '', // magic-link sessions don't refresh
          user: {
            id: out.driver.id,
            email: '',
            fullName: out.driver.name,
            roles: ['DRIVER'],
            permissions: ['signout.draft-own'],
          },
        });
        setDriverName(out.driver.name);
        setOperationDate(out.operationDate);
        setExchanged(true);
      } catch (e) {
        const msg = (e as { message?: string }).message
          ?? 'Could not open this sign-out link.';
        setExchangeError(msg);
        // Allow a manual retry if the user wants — clear the ref guard.
        exchangedForTokenRef.current = null;
      }
    }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (exchangeError) {
    return <CenteredMessage tone="error" title="Sign-out link invalid" body={exchangeError} />;
  }
  if (!exchanged) {
    return <CenteredMessage tone="info" title="Opening your sign-out…" body="Please hold on." />;
  }

  return <DraftForm driverName={driverName} operationDate={operationDate} />;
}

// ---------- Draft form ----------

function DraftForm({ driverName, operationDate }: { driverName: string; operationDate: string }) {
  const qc = useQueryClient();

  // Initial draft fetch-or-create
  const draftQ = useQuery({
    queryKey: ['driver-signout-draft'],
    queryFn: getOrCreateDraft,
    staleTime: 0,
  });

  if (draftQ.isLoading) {
    return <CenteredMessage tone="info" title="Loading your form…" body="" />;
  }
  if (draftQ.isError || !draftQ.data) {
    const msg = (draftQ.error as { detail?: string; message?: string } | null)?.detail
      ?? (draftQ.error as Error | null)?.message
      ?? 'Could not load your sign-out.';
    return <CenteredMessage tone="error" title="Could not start your sign-out" body={msg} />;
  }
  const signout = draftQ.data;

  const readonly = signout.status === 'SUBMITTED' || signout.status === 'VERIFIED';

  function refetch() {
    qc.invalidateQueries({ queryKey: ['driver-signout-draft'] });
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <div className="bg-slate-900 px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent font-bold">D</div>
          <div>
            <div className="text-sm opacity-80">End-of-day sign-out</div>
            <div className="text-base font-semibold">{driverName}</div>
            <div className="text-xs opacity-70">{operationDate}</div>
          </div>
          <div className="ml-auto"><StatusBadge status={signout.status} /></div>
        </div>
        {signout.station && (
          <div className="mt-2 flex items-center gap-1 text-xs opacity-80">
            <Truck size={14} /> {signout.station.stationCode} {signout.station.stationName ? `· ${signout.station.stationName}` : ''}
            {signout.primaryVehicle ? ` · Van ${signout.primaryVehicle.vehicleCode}` : ''}
          </div>
        )}
        {signout.status === 'REJECTED' && signout.rejectionReason && (
          <div className="mt-3 rounded-md bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
            <strong>Rejected by dispatcher:</strong> {signout.rejectionReason} — please update and resubmit.
          </div>
        )}
        {signout.status === 'REOPENED' && (
          <div className="mt-3 rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            Your sign-out was reopened by a manager. Make any required updates and resubmit.
          </div>
        )}
      </div>

      <div className="mx-auto max-w-xl space-y-4 px-4 py-4">
        <FeedbackSection signout={signout} disabled={readonly} onSaved={refetch} />
        <AssetsSection signout={signout} disabled={readonly} onSaved={refetch} />
        <ChecksSection signout={signout} disabled={readonly} onSaved={refetch} />
        <IncidentsSection signout={signout} disabled={readonly} onSaved={refetch} />
        <SignatureSection signout={signout} disabled={readonly} onSaved={refetch} />
        {!readonly && <SubmitBar signout={signout} onSubmitted={refetch} />}
        {signout.status === 'SUBMITTED' && (
          <CenteredMessage
            tone="info"
            title="Submitted — awaiting dispatcher verification"
            body="Your dispatcher will review this shortly. You can close this page."
          />
        )}
        {signout.status === 'VERIFIED' && (
          <CenteredMessage
            tone="success"
            title="Verified by dispatcher"
            body="All set for the day."
          />
        )}
      </div>
    </div>
  );
}

// ---------- Sections ----------

function FeedbackSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  const [howWasYourDay, setHowWasYourDay] = useState(signout.howWasYourDay);
  const [freeNotes, setFreeNotes] = useState(signout.freeNotes ?? '');

  const m = useMutation({
    mutationFn: (body: { howWasYourDay?: 'GOOD' | 'NEUTRAL' | 'BAD'; freeNotes?: string }) =>
      patchHeader(signout.signoutId, body),
    onSuccess: () => onSaved(),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not save feedback.'),
  });

  return (
    <SectionCard title="How was your day?">
      <div className="flex gap-2">
        {(['GOOD', 'NEUTRAL', 'BAD'] as const).map((mood) => (
          <Button
            key={mood}
            type="button"
            variant={howWasYourDay === mood ? 'primary' : 'outline'}
            size="md"
            disabled={disabled}
            onClick={() => {
              setHowWasYourDay(mood);
              m.mutate({ howWasYourDay: mood });
            }}
          >
            {mood === 'GOOD' ? '😊 Good' : mood === 'NEUTRAL' ? '😐 OK' : '😞 Tough'}
          </Button>
        ))}
      </div>
      <label className="mt-3 block text-xs font-medium text-slate-600">Anything else to tell us?</label>
      <textarea
        className="focus-ring mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        rows={3}
        disabled={disabled}
        value={freeNotes}
        onChange={(e) => setFreeNotes(e.target.value)}
        onBlur={() => m.mutate({ freeNotes })}
        placeholder="Optional notes"
      />
    </SectionCard>
  );
}

function AssetsSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  type Row = {
    assetType: AssetType;
    status: AssetStatus;
    quantity: number;
    notes: string;
  };

  const initial = useMemo<Row[]>(() => {
    const byType = new Map(signout.assets.map((a) => [a.assetType, a]));
    return ASSET_TYPES.map(({ type }) => {
      const existing = byType.get(type);
      return {
        assetType: type,
        status: existing?.status ?? 'RETURNED',
        quantity: existing?.quantity ?? (type === 'PACKAGES' ? 0 : 1),
        notes: existing?.notes ?? '',
      };
    });
  }, [signout.assets]);

  const [rows, setRows] = useState(initial);

  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putAssets(
        signout.signoutId,
        next.map((r) => ({
          assetType: r.assetType,
          status: r.status,
          quantity: r.quantity,
          notes: r.notes.trim() || undefined,
        })),
      ),
    onSuccess: () => onSaved(),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not save assets.'),
  });

  function updateRow(idx: number, patch: Partial<Row>) {
    setRows((prev) => {
      const next = prev.map((r, i) => (i === idx ? { ...r, ...patch } : r));
      m.mutate(next);
      return next;
    });
  }

  return (
    <SectionCard title="Asset return">
      <p className="mb-3 text-xs text-slate-500">Mark each asset returned, missing, damaged, or not issued. Notes are required for missing or damaged items.</p>
      <div className="space-y-2">
        {rows.map((r, idx) => {
          const def = ASSET_TYPES.find((a) => a.type === r.assetType)!;
          const needsNotes = r.status === 'MISSING' || r.status === 'DAMAGED';
          return (
            <div key={r.assetType} className="rounded-md border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium text-slate-900">{def.label}</div>
                <select
                  className="focus-ring h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
                  value={r.status}
                  disabled={disabled}
                  onChange={(e) => updateRow(idx, { status: e.target.value as AssetStatus })}
                >
                  {ASSET_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              {r.assetType === 'PACKAGES' && (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                  <span>How many?</span>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    className="h-9 w-24"
                    disabled={disabled}
                    value={r.quantity}
                    onChange={(e) => updateRow(idx, { quantity: Math.max(0, Number(e.target.value || 0)) })}
                  />
                </div>
              )}
              {needsNotes && (
                <Input
                  className="mt-2"
                  placeholder="Required — describe what happened"
                  disabled={disabled}
                  value={r.notes}
                  onChange={(e) => setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, notes: e.target.value } : p)))}
                  onBlur={() => m.mutate(rows)}
                />
              )}
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

function ChecksSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  type Row = { checkCode: CheckCode; passed: boolean; touched: boolean };

  const initial = useMemo<Row[]>(() => {
    const byCode = new Map(signout.checks.map((c) => [c.checkCode, c]));
    return [...REQUIRED_CHECK_DEFS, ...OPTIONAL_CHECK_DEFS].map(({ code }) => {
      const existing = byCode.get(code);
      return {
        checkCode: code,
        passed: existing?.passed ?? false,
        touched: existing !== undefined,
      };
    });
  }, [signout.checks]);

  const [rows, setRows] = useState(initial);

  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putChecks(
        signout.signoutId,
        next
          .filter((r) => r.touched)
          .map((r) => ({ checkCode: r.checkCode, passed: r.passed, attestedVia: 'DRIVER_SELF' as const })),
      ),
    onSuccess: () => onSaved(),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not save checks.'),
  });

  function setPassed(code: CheckCode, passed: boolean) {
    setRows((prev) => {
      const next = prev.map((r) => (r.checkCode === code ? { ...r, passed, touched: true } : r));
      m.mutate(next);
      return next;
    });
  }

  return (
    <SectionCard title="Required checks">
      <p className="mb-3 text-xs text-slate-500">All four are required before submitting.</p>
      <div className="space-y-2">
        {REQUIRED_CHECK_DEFS.map(({ code, label }) => {
          const r = rows.find((x) => x.checkCode === code)!;
          const yes = r.touched && r.passed;
          const no = r.touched && !r.passed;
          return (
            <div key={code} className="flex items-start justify-between gap-3 rounded-md border border-slate-200 p-3">
              <div className="text-sm text-slate-900">{label}</div>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant={yes ? 'primary' : 'outline'} disabled={disabled} onClick={() => setPassed(code, true)}>
                  Yes
                </Button>
                <Button type="button" size="sm" variant={no ? 'danger' : 'outline'} disabled={disabled} onClick={() => setPassed(code, false)}>
                  No
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 mb-2 text-xs font-medium text-slate-600">Optional</p>
      <div className="space-y-2">
        {OPTIONAL_CHECK_DEFS.map(({ code, label }) => {
          const r = rows.find((x) => x.checkCode === code)!;
          const yes = r.touched && r.passed;
          const no = r.touched && !r.passed;
          return (
            <div key={code} className="flex items-start justify-between gap-3 rounded-md border border-slate-200 p-3">
              <div className="text-sm text-slate-900">{label}</div>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant={yes ? 'primary' : 'outline'} disabled={disabled} onClick={() => setPassed(code, true)}>Yes</Button>
                <Button type="button" size="sm" variant={no ? 'secondary' : 'outline'} disabled={disabled} onClick={() => setPassed(code, false)}>No</Button>
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

function IncidentsSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  type Row = { incidentType: IncidentType; occurred: boolean; description: string; photoUrls: string[] };

  const initial = useMemo<Row[]>(() => {
    const byType = new Map(signout.incidents.map((i) => [i.incidentType, i]));
    return INCIDENT_DEFS.map(({ type }) => {
      const existing = byType.get(type);
      return {
        incidentType: type,
        occurred: existing?.occurred ?? false,
        description: existing?.description ?? '',
        photoUrls: existing?.photoUrls ?? [],
      };
    });
  }, [signout.incidents]);

  const [rows, setRows] = useState(initial);

  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putIncidents(
        signout.signoutId,
        next.map((r) => ({
          incidentType: r.incidentType,
          occurred: r.occurred,
          description: r.occurred ? r.description.trim() : undefined,
          photoUrls: r.photoUrls,
        })),
      ),
    onSuccess: () => onSaved(),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not save incidents.'),
  });

  function update(idx: number, patch: Partial<Row>) {
    setRows((prev) => {
      const next = prev.map((r, i) => (i === idx ? { ...r, ...patch } : r));
      m.mutate(next);
      return next;
    });
  }

  return (
    <SectionCard title="Incidents">
      <p className="mb-3 text-xs text-slate-500">Tell us about anything that went wrong today. We escalate the moment you submit.</p>
      <div className="space-y-2">
        {rows.map((r, idx) => {
          const def = INCIDENT_DEFS.find((d) => d.type === r.incidentType)!;
          return (
            <div key={r.incidentType} className="rounded-md border border-slate-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm text-slate-900">{def.label}</div>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={r.occurred ? 'danger' : 'outline'}
                    disabled={disabled}
                    onClick={() => update(idx, { occurred: true })}
                  >
                    Yes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={!r.occurred ? 'primary' : 'outline'}
                    disabled={disabled}
                    onClick={() => update(idx, { occurred: false, description: '', photoUrls: [] })}
                  >
                    No
                  </Button>
                </div>
              </div>
              {r.occurred && (
                <>
                  <div className="mt-2 flex items-center gap-2 text-xs text-amber-700">
                    <AlertTriangle size={14} /> {def.severeNote}
                  </div>
                  <textarea
                    className="focus-ring mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    rows={3}
                    placeholder="Required — describe what happened"
                    disabled={disabled}
                    value={r.description}
                    onChange={(e) => setRows((prev) => prev.map((p, i) => (i === idx ? { ...p, description: e.target.value } : p)))}
                    onBlur={() => m.mutate(rows)}
                  />
                  <PhotoUploader
                    disabled={disabled}
                    urls={r.photoUrls}
                    onChange={(urls) => update(idx, { photoUrls: urls })}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

function PhotoUploader({
  urls, onChange, disabled,
}: { urls: string[]; onChange: (next: string[]) => void; disabled: boolean }) {
  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, 10 - urls.length));
    if (files.length === 0) return;
    // MVP: dataURLs. Sprint 9 swaps in S3 signed-upload.
    Promise.all(
      files.map(
        (f) =>
          new Promise<string>((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result));
            r.onerror = rej;
            r.readAsDataURL(f);
          }),
      ),
    ).then((dataUrls) => onChange([...urls, ...dataUrls]));
    e.target.value = '';
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        {urls.map((u, i) => (
          <div key={i} className="relative h-16 w-16 overflow-hidden rounded-md border border-slate-300">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`incident ${i + 1}`} className="h-full w-full object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(urls.filter((_, idx) => idx !== i))}
                className="absolute right-0 top-0 rounded-bl-md bg-black/70 p-0.5 text-white"
                aria-label="Remove photo"
              >
                <X size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
      {!disabled && urls.length < 10 && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
          <UploadCloud size={14} /> Add photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={pick}
          />
        </label>
      )}
    </div>
  );
}

function SignatureSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  const [sig, setSig] = useState<string | null>(signout.signatureUrl);
  const [initials, setInitials] = useState(signout.driverInitials ?? '');

  const m = useMutation({
    mutationFn: (body: { signatureUrl?: string; driverInitials?: string }) => patchHeader(signout.signoutId, body),
    onSuccess: () => onSaved(),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not save signature.'),
  });

  return (
    <SectionCard title="Sign &amp; submit">
      <SignaturePad
        value={sig}
        onChange={(dataUrl) => {
          setSig(dataUrl);
          if (dataUrl) m.mutate({ signatureUrl: dataUrl });
        }}
      />
      <label className="mt-3 block text-xs font-medium text-slate-600">Initials</label>
      <Input
        maxLength={4}
        className="mt-1 w-24 text-center text-base uppercase tracking-widest"
        disabled={disabled}
        value={initials}
        onChange={(e) => setInitials(e.target.value.toUpperCase())}
        onBlur={() => initials && m.mutate({ driverInitials: initials })}
      />
    </SectionCard>
  );
}

function SubmitBar({ signout, onSubmitted }: { signout: SignoutDto; onSubmitted: () => void }) {
  const m = useMutation({
    mutationFn: () => submitSignout(signout.signoutId),
    onSuccess: () => {
      toast.success('Submitted to dispatcher.');
      onSubmitted();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not submit.'),
  });

  const requiredChecksPassing = REQUIRED_CHECK_DEFS.every(({ code }) => {
    const c = signout.checks.find((x) => x.checkCode === code);
    return c?.passed === true;
  });
  const ready = requiredChecksPassing && signout.signatureUrl && signout.driverInitials;
  const why =
    !signout.signatureUrl ? 'Sign above to enable submit.'
      : !signout.driverInitials ? 'Enter your initials.'
      : !requiredChecksPassing ? 'All four required checks must be Yes.'
      : '';

  return (
    <div className="sticky bottom-0 left-0 right-0 -mx-4 border-t border-slate-200 bg-white p-3 shadow-sm">
      <Button
        type="button"
        variant="primary"
        size="lg"
        className="w-full"
        disabled={!ready || m.isPending}
        onClick={() => m.mutate()}
      >
        <Send size={16} />
        {m.isPending ? 'Submitting…' : 'Submit to dispatcher'}
      </Button>
      {why && <p className="mt-2 text-center text-xs text-slate-500">{why}</p>}
    </div>
  );
}

// ---------- Helpers ----------

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <h2 className="mb-2 text-sm font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function StatusBadge({ status }: { status: SignoutDto['status'] }) {
  const tone =
    status === 'VERIFIED' ? 'ok'
      : status === 'SUBMITTED' ? 'info'
      : status === 'REJECTED' ? 'bad'
      : status === 'REOPENED' ? 'warn'
      : 'neutral';
  return <Badge tone={tone}>{status}</Badge>;
}

function CenteredMessage({
  tone, title, body,
}: { tone: 'info' | 'success' | 'error'; title: string; body: string }) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertTriangle : RefreshCw;
  const color = tone === 'success' ? 'text-emerald-700' : tone === 'error' ? 'text-rose-700' : 'text-slate-700';
  return (
    <div className={`flex min-h-screen flex-col items-center justify-center px-6 text-center ${color}`}>
      <Icon size={32} />
      <h2 className="mt-3 text-base font-semibold">{title}</h2>
      {body && <p className="mt-1 max-w-sm text-sm text-slate-600">{body}</p>}
    </div>
  );
}
