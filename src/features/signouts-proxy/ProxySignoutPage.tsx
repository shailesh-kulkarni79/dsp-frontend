/**
 * Proxy sign-out fill — Sprint 13.
 *
 * Route: /signouts/proxy/:driverId/:operationDate
 *
 * Ops Manager / Dispatcher fills the sign-out on behalf of a driver who
 * doesn't have access to the mobile form. Same data shape as the driver
 * mobile form; signature is replaced by a typed attestation; submit either
 * verifies directly (no incidents) or routes to SUBMITTED (incident triage).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle2, Save, Send } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store';
import {
  patchHeader,
  putAssets,
  putChecks,
  putIncidents,
  type AssetStatus,
  type AssetType,
  type CheckCode,
  type IncidentType,
  type SignoutDto,
} from '@/features/signouts-driver/api';
import { createProxyDraft, proxySubmit } from './api';
import { toAppError } from '@/lib/api/errors';

// ---------- Static catalogues (mirrors DriverSignoutPage) ----------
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
const INCIDENT_DEFS: { type: IncidentType; label: string; severeNote: string }[] = [
  { type: 'VAN_DAMAGE_OR_STUCK', label: 'Did the van get damaged or stuck?', severeNote: 'Notifies Ops + Fleet.' },
  { type: 'THIRD_PARTY_PROPERTY', label: 'Did the driver damage any third-party property?', severeNote: 'Notifies Ops + Safety + Legal.' },
  { type: 'DRIVER_INJURY', label: 'Was the driver injured on shift?', severeNote: 'Notifies Safety + HR + Ops.' },
  { type: 'VAN_ISSUE', label: 'Any mechanical issue with the van?', severeNote: 'Opens a maintenance ticket.' },
];

export function ProxySignoutPage() {
  const params = useParams<{ driverId: string; operationDate: string }>();
  const driverId = params.driverId!;
  const operationDate = params.operationDate!;
  const opsUser = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const draftQ = useQuery({
    queryKey: ['proxy-signout', driverId, operationDate],
    queryFn: () => createProxyDraft(driverId, operationDate),
    staleTime: 0,
    retry: false,
  });

  if (draftQ.isLoading) {
    return <Centered><div>Opening sign-out for driver {driverId}…</div></Centered>;
  }
  if (draftQ.isError || !draftQ.data) {
    return (
      <Centered>
        <h2 className="text-base font-semibold text-red-700">Could not open the sign-out</h2>
        <p className="mt-2 text-sm text-slate-600">{toAppError(draftQ.error).message}</p>
        <Link to="/signouts" className="mt-4 inline-block text-sm text-accent underline">Back to queue</Link>
      </Centered>
    );
  }

  return (
    <ProxyForm
      signout={draftQ.data}
      opsUserName={opsUser?.fullName ?? 'Ops User'}
      refetch={() => qc.invalidateQueries({ queryKey: ['proxy-signout', driverId, operationDate] })}
      onDone={() => navigate('/signouts')}
    />
  );
}

function ProxyForm({
  signout, opsUserName, refetch, onDone,
}: {
  signout: SignoutDto;
  opsUserName: string;
  refetch: () => void;
  onDone: () => void;
}) {
  const readonly = signout.status === 'VERIFIED' || signout.status === 'SUBMITTED';
  const driverName =
    signout.driver.displayName ?? `${signout.driver.firstName} ${signout.driver.lastName}`.trim();

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-slate-900 px-6 py-4 text-white">
        <Link to="/signouts" className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white">
          <ArrowLeft size={14} /> Back to sign-out queue
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent font-bold">P</div>
          <div>
            <div className="text-xs opacity-80">Proxy sign-out (filled by ops on behalf of driver)</div>
            <div className="text-base font-semibold">{driverName}</div>
            <div className="text-xs opacity-70">{signout.operationDate} · {signout.station.stationCode}</div>
          </div>
          <div className="ml-auto">
            <span className="rounded-full bg-amber-500/20 px-2 py-1 text-xs font-semibold text-amber-100">PROXY · {signout.status}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        {readonly && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            This sign-out is {signout.status}. Edits are disabled.
          </div>
        )}
        <FeedbackSection signout={signout} disabled={readonly} onSaved={refetch} />
        <AssetsSection signout={signout} disabled={readonly} onSaved={refetch} />
        <ChecksSection signout={signout} disabled={readonly} onSaved={refetch} />
        <IncidentsSection signout={signout} disabled={readonly} onSaved={refetch} />
        {!readonly && (
          <AttestationSection signout={signout} opsUserName={opsUserName} onSubmitted={onDone} />
        )}
      </div>
    </div>
  );
}

// ---------- Sections (desktop-friendly, smaller copies of driver-side) ----------

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function FeedbackSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  const [mood, setMood] = useState(signout.howWasYourDay);
  const [notes, setNotes] = useState(signout.freeNotes ?? '');
  const m = useMutation({
    mutationFn: (body: { howWasYourDay?: 'GOOD' | 'NEUTRAL' | 'BAD'; freeNotes?: string }) =>
      patchHeader(signout.signoutId, body),
    onSuccess: () => onSaved(),
  });
  return (
    <SectionCard title="How was the driver's day?">
      <div className="flex gap-2">
        {(['GOOD', 'NEUTRAL', 'BAD'] as const).map((v) => (
          <button
            key={v}
            type="button"
            disabled={disabled}
            onClick={() => { setMood(v); m.mutate({ howWasYourDay: v }); }}
            className={`focus-ring rounded-md border px-3 py-1.5 text-sm font-medium ${mood === v ? 'border-accent bg-accent/10 text-accent' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            {v === 'GOOD' ? '😊 Good' : v === 'NEUTRAL' ? '😐 OK' : '😞 Tough'}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-xs font-medium text-slate-600">Notes (optional)</label>
      <textarea
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        rows={3}
        disabled={disabled}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => m.mutate({ freeNotes: notes })}
      />
    </SectionCard>
  );
}

function AssetsSection({
  signout, disabled, onSaved,
}: { signout: SignoutDto; disabled: boolean; onSaved: () => void }) {
  type Row = { assetType: AssetType; status: AssetStatus; quantity: number; notes: string };
  const initial = useMemo<Row[]>(() => {
    const byType = new Map(signout.assets.map((a) => [a.assetType, a]));
    return ASSET_TYPES.map(({ type }) => {
      const e = byType.get(type);
      return {
        assetType: type,
        status: e?.status ?? 'RETURNED',
        quantity: e?.quantity ?? (type === 'PACKAGES' ? 0 : 1),
        notes: e?.notes ?? '',
      };
    });
  }, [signout.assets]);
  const [rows, setRows] = useState(initial);
  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putAssets(signout.signoutId, next.map((r) => ({
        assetType: r.assetType, status: r.status, quantity: r.quantity, notes: r.notes.trim() || undefined,
      }))),
    onSuccess: () => onSaved(),
  });
  function update(idx: number, patch: Partial<Row>) {
    setRows((p) => { const n = p.map((r, i) => i === idx ? { ...r, ...patch } : r); m.mutate(n); return n; });
  }
  return (
    <SectionCard title="Asset return">
      <p className="mb-3 text-xs text-slate-500">Notes required for MISSING / DAMAGED items.</p>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {rows.map((r, idx) => {
          const needsNotes = r.status === 'MISSING' || r.status === 'DAMAGED';
          return (
            <div key={r.assetType} className="rounded-md border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium text-slate-900">{ASSET_TYPES.find((a) => a.type === r.assetType)!.label}</div>
                <select
                  value={r.status} disabled={disabled}
                  onChange={(e) => update(idx, { status: e.target.value as AssetStatus })}
                  className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
                >
                  {ASSET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              {needsNotes && (
                <input
                  type="text" disabled={disabled}
                  placeholder="Required — describe what happened"
                  value={r.notes}
                  onChange={(e) => setRows((p) => p.map((x, i) => i === idx ? { ...x, notes: e.target.value } : x))}
                  onBlur={() => m.mutate(rows)}
                  className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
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
  type Row = { code: CheckCode; passed: boolean; touched: boolean };
  const initial = useMemo<Row[]>(() => {
    const byCode = new Map(signout.checks.map((c) => [c.checkCode, c]));
    return REQUIRED_CHECK_DEFS.map(({ code }) => {
      const e = byCode.get(code);
      return { code, passed: e?.passed ?? false, touched: e !== undefined };
    });
  }, [signout.checks]);
  const [rows, setRows] = useState(initial);
  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putChecks(signout.signoutId, next.filter((r) => r.touched).map((r) => ({
        checkCode: r.code, passed: r.passed, attestedVia: 'DISPATCHER_OVERRIDE' as const,
      }))),
    onSuccess: () => onSaved(),
  });
  function set(code: CheckCode, passed: boolean) {
    setRows((p) => { const n = p.map((r) => r.code === code ? { ...r, passed, touched: true } : r); m.mutate(n); return n; });
  }
  return (
    <SectionCard title="Required checks">
      <p className="mb-3 text-xs text-slate-500">All four must be Yes before submitting.</p>
      <div className="space-y-2">
        {REQUIRED_CHECK_DEFS.map(({ code, label }) => {
          const r = rows.find((x) => x.code === code)!;
          const yes = r.touched && r.passed;
          const no = r.touched && !r.passed;
          return (
            <div key={code} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3">
              <div className="text-sm text-slate-900">{label}</div>
              <div className="flex gap-1">
                <button type="button" disabled={disabled} onClick={() => set(code, true)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${yes ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
                >Yes</button>
                <button type="button" disabled={disabled} onClick={() => set(code, false)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${no ? 'bg-red-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
                >No</button>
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
  type Row = { type: IncidentType; occurred: boolean; description: string };
  const initial = useMemo<Row[]>(() => {
    const byType = new Map(signout.incidents.map((i) => [i.incidentType, i]));
    return INCIDENT_DEFS.map(({ type }) => {
      const e = byType.get(type);
      return { type, occurred: e?.occurred ?? false, description: e?.description ?? '' };
    });
  }, [signout.incidents]);
  const [rows, setRows] = useState(initial);
  const m = useMutation({
    mutationFn: (next: Row[]) =>
      putIncidents(signout.signoutId, next.map((r) => ({
        incidentType: r.type, occurred: r.occurred,
        description: r.occurred ? r.description.trim() : undefined, photoUrls: [],
      }))),
    onSuccess: () => onSaved(),
  });
  function update(idx: number, patch: Partial<Row>) {
    setRows((p) => { const n = p.map((r, i) => i === idx ? { ...r, ...patch } : r); m.mutate(n); return n; });
  }
  return (
    <SectionCard title="Incidents">
      <p className="mb-3 text-xs text-slate-500">If any incident is flagged, this sign-out routes to triage instead of auto-verifying.</p>
      <div className="space-y-2">
        {rows.map((r, idx) => {
          const def = INCIDENT_DEFS.find((d) => d.type === r.type)!;
          return (
            <div key={r.type} className="rounded-md border border-slate-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm text-slate-900">{def.label}</div>
                <div className="flex gap-1">
                  <button type="button" disabled={disabled} onClick={() => update(idx, { occurred: true })}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${r.occurred ? 'bg-red-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>Yes</button>
                  <button type="button" disabled={disabled} onClick={() => update(idx, { occurred: false, description: '' })}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${!r.occurred ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>No</button>
                </div>
              </div>
              {r.occurred && (
                <>
                  <div className="mt-2 flex items-center gap-2 text-xs text-amber-700">
                    <AlertTriangle size={14} /> {def.severeNote}
                  </div>
                  <textarea
                    className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                    rows={2} disabled={disabled}
                    placeholder="Required — describe what happened"
                    value={r.description}
                    onChange={(e) => setRows((p) => p.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))}
                    onBlur={() => m.mutate(rows)}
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

function AttestationSection({
  signout, opsUserName, onSubmitted,
}: { signout: SignoutDto; opsUserName: string; onSubmitted: () => void }) {
  const defaultText = `I, ${opsUserName}, attest that the driver verbally confirmed all of the above on ${new Date().toLocaleString()}.`;
  const [attest, setAttest] = useState<string>(defaultText);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => proxySubmit(signout.signoutId, attest),
    onSuccess: (res) => {
      setError(null);
      // If still SUBMITTED (incidents flagged) tell the user to triage; else done.
      onSubmitted();
      void res;
    },
    onError: (e) => setError(toAppError(e).message),
  });
  const requiredOk = REQUIRED_CHECK_DEFS.every(({ code }) => signout.checks.find((c) => c.checkCode === code)?.passed === true);
  const hasIncident = signout.incidents.some((i) => i.occurred);

  return (
    <SectionCard title="Attestation & submit">
      <label className="block text-xs font-medium text-slate-600">Attestation (audit-logged)</label>
      <textarea
        rows={3}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        maxLength={500}
        value={attest}
        onChange={(e) => setAttest(e.target.value)}
      />
      <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox" checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5"
        />
        I confirm the driver verbally provided this information and I am submitting on their behalf.
      </label>
      <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        {hasIncident
          ? <>An incident is flagged — this will go to <strong>SUBMITTED</strong> status for dispatcher triage and Verify.</>
          : <>No incidents flagged — this will <strong>auto-verify</strong> on submit (skips the Verify step).</>}
      </div>
      {!requiredOk && (
        <div className="mt-2 text-xs text-amber-700">All four required checks must be Yes before submit.</div>
      )}
      {error && <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <button
        onClick={() => m.mutate()}
        disabled={!agreed || !requiredOk || m.isPending || attest.trim().length < 5}
        className="focus-ring mt-3 inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
      >
        {hasIncident ? <Send size={14} /> : <CheckCircle2 size={14} />}
        {m.isPending ? 'Submitting…' : (hasIncident ? 'Submit (route to triage)' : 'Submit & auto-verify')}
      </button>
    </SectionCard>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      {children}
    </div>
  );
}

// Silence unused-import warnings for icons referenced only conditionally
void Save;
