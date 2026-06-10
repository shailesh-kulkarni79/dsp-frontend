/**
 * Dispatcher verification queue — Sprint 8.
 * Sprint B: added "Equipment Claims" tab (AssetClaimsPanel).
 *
 * Route: /signouts  (inside main AppLayout)
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, Send, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, Td, Th } from '@/components/ui/Table';
import { StationSelect } from '@/components/common/StationSelect';
import { useDriversLookup } from '@/lib/lookups/hooks';
import { toast } from '@/lib/toast';
import {
  bulkVerify,
  issueDriverLink,
  listSignouts,
  rejectSignout,
  triageIncident,
  verifySignout,
  type IssuedLink,
  type ListSignoutsQuery,
} from './api';
import type { SignoutDto } from '@/features/signouts-driver/api';
import { AssetClaimsPanel } from './AssetClaimsPanel';

type TabId = 'signouts' | 'equipment';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function SignoutsPage() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabId>('signouts');
  const [stationId, setStationId] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [status, setStatus] = useState<ListSignoutsQuery['status']>('SUBMITTED');
  const [hasIncident, setHasIncident] = useState<boolean | undefined>(undefined);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [issuing, setIssuing] = useState<{ driverId: string; driverName: string } | null>(null);
  const [issuedLink, setIssuedLink] = useState<IssuedLink | null>(null);
  // Sprint 9 follow-up — top-level "Issue magic link" entry point lets dispatchers
  // mint a link for ANY active driver, not just ones who already have a row in the
  // queue. The queue is read-only; this picker is the first-use entry point.
  const [pickingDriver, setPickingDriver] = useState(false);

  const params: ListSignoutsQuery = useMemo(() => ({
    stationId: stationId || undefined,
    operationDate: operationDate || undefined,
    status,
    hasIncident,
    pageSize: 100,
  }), [stationId, operationDate, status, hasIncident]);

  const listQ = useQuery({
    queryKey: ['signouts', params],
    queryFn: () => listSignouts(params),
  });

  function refresh() {
    qc.invalidateQueries({ queryKey: ['signouts'] });
    if (openId) qc.invalidateQueries({ queryKey: ['signout', openId] });
  }

  const bulkM = useMutation({
    mutationFn: () => bulkVerify(Array.from(selected)),
    onSuccess: (out) => {
      toast.success(`Verified ${out.verified.length}; skipped ${out.skipped.length}.`);
      setSelected(new Set());
      refresh();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Bulk verify failed.'),
  });

  const selectable = (listQ.data?.items ?? []).filter((s) => s.status === 'SUBMITTED' && !s.incidents.some((i) => i.occurred));
  const allSelectableSelected = selectable.length > 0 && selectable.every((s) => selected.has(String(s.signoutId)));
  const bulkBlocked = Array.from(selected).some((id) => {
    const item = (listQ.data?.items ?? []).find((s) => String(s.signoutId) === id);
    return item?.incidents.some((i) => i.occurred);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Driver Sign-Outs</h1>
          <p className="text-sm text-slate-500">
            Review submitted sign-outs from drivers at end-of-day. Issue magic links for drivers
            whose phones cannot find the link.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" onClick={() => setPickingDriver(true)}>
            <Send size={14} /> Issue magic link
          </Button>
          <Button variant="outline" onClick={refresh}><RefreshCw size={14} />Refresh</Button>
        </div>
      </div>

      {/* Sprint B — tab toggle */}
      <div className="flex gap-1 border-b border-slate-200">
        {(['signouts', 'equipment'] as TabId[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors
              ${activeTab === tab
                ? 'border-b-2 border-sky-600 text-sky-700'
                : 'text-slate-500 hover:text-slate-800'}`}
          >
            {tab === 'signouts' ? 'Sign-Outs' : 'Equipment Claims'}
          </button>
        ))}
      </div>

      {activeTab === 'equipment' && (
        <AssetClaimsPanel
          stationId={stationId || undefined}
          operationDate={operationDate || undefined}
        />
      )}

      {activeTab === 'signouts' && (
      <>
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Station</label>
            <StationSelect value={stationId} autoSelectFirst onChange={({ stationId }) => setStationId(stationId)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Operation date</label>
            <Input type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
            <select
              className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={status ?? ''}
              onChange={(e) => setStatus((e.target.value || undefined) as ListSignoutsQuery['status'])}
            >
              <option value="">All</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="REOPENED">REOPENED</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Incidents</label>
            <select
              className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={hasIncident === undefined ? '' : hasIncident ? 'true' : 'false'}
              onChange={(e) => setHasIncident(e.target.value === '' ? undefined : e.target.value === 'true')}
            >
              <option value="">Any</option>
              <option value="true">Has incident</option>
              <option value="false">No incident</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-xs text-slate-600">
            {listQ.data ? `${listQ.data.total} sign-out${listQ.data.total === 1 ? '' : 's'}` : 'Loading…'}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={selected.size === 0 || bulkBlocked || bulkM.isPending}
              onClick={() => bulkM.mutate()}
              title={bulkBlocked ? 'Cannot bulk-verify rows with incidents.' : ''}
            >
              <ShieldCheck size={14} />
              {bulkM.isPending ? 'Verifying…' : `Bulk verify (${selected.size})`}
            </Button>
          </div>
        </div>

        {listQ.isError && (
          <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {(listQ.error as { detail?: string }).detail ?? 'Could not load sign-outs.'}
          </div>
        )}

        <Table>
          <thead>
            <tr>
              <Th className="w-8">
                <input
                  type="checkbox"
                  checked={allSelectableSelected}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelected(new Set(selectable.map((s) => String(s.signoutId))));
                    } else {
                      setSelected(new Set());
                    }
                  }}
                  disabled={selectable.length === 0}
                />
              </Th>
              <Th>Driver</Th>
              <Th>Station</Th>
              <Th>Op date</Th>
              <Th>Status</Th>
              <Th>Incidents</Th>
              <Th>Updated</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {(listQ.data?.items ?? []).map((s) => {
              const hasInc = s.incidents.some((i) => i.occurred);
              const id = String(s.signoutId);
              const checked = selected.has(id);
              const driverName = s.driver?.displayName ?? `${s.driver?.firstName ?? ''} ${s.driver?.lastName ?? ''}`.trim();
              return (
                <tr
                  key={id}
                  className={hasInc ? 'border-l-4 border-rose-400' : ''}
                  onClick={() => setOpenId(id)}
                  style={{ cursor: 'pointer' }}
                >
                  <Td onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      disabled={s.status !== 'SUBMITTED' || hasInc}
                      checked={checked}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(id); else next.delete(id);
                        setSelected(next);
                      }}
                    />
                  </Td>
                  <Td>{driverName}</Td>
                  <Td>{s.station?.stationCode}</Td>
                  <Td>{String(s.operationDate).slice(0, 10)}</Td>
                  <Td><StatusBadge status={s.status} /></Td>
                  <Td>
                    {hasInc ? (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <AlertTriangle size={14} /> {s.incidents.filter((i) => i.occurred).length}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {/* updatedAt isn't on SignoutDto by design; createdAt would need to be added */}
                    {(s as unknown as { updatedAt?: string }).updatedAt
                      ? new Date((s as unknown as { updatedAt: string }).updatedAt).toLocaleString()
                      : ''}
                  </Td>
                  <Td onClick={(e) => e.stopPropagation()}>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIssuing({ driverId: String(s.driverId), driverName })}
                      >
                        <Send size={14} /> Issue link
                      </Button>
                      <Link
                        to={`/signouts/proxy/${s.driverId}/${typeof s.operationDate === 'string' ? s.operationDate.slice(0, 10) : new Date(s.operationDate as unknown as string | number | Date).toISOString().slice(0, 10)}`}
                        className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        title="Fill on behalf of the driver"
                      >
                        Fill on behalf
                      </Link>
                    </div>
                  </Td>
                </tr>
              );
            })}
            {!listQ.isLoading && (listQ.data?.items ?? []).length === 0 && (
              <tr>
                <Td colSpan={8} className="py-6 text-center text-sm text-slate-500">
                  No sign-outs match your filters.
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </Card>

      {openId && (
        <SignoutDrawer
          signoutId={openId}
          onClose={() => setOpenId(null)}
          onChanged={refresh}
        />
      )}
      </>
      )}  {/* closes activeTab === 'signouts' */}

      {/* Dialogs render regardless of tab — they overlay the page */}
      {pickingDriver && (
        <PickDriverDialog
          onCancel={() => setPickingDriver(false)}
          onPick={(d) => {
            setPickingDriver(false);
            setIssuing(d);
          }}
        />
      )}

      {issuing && (
        <IssueLinkDialog
          driver={issuing}
          operationDate={operationDate}
          onClose={() => { setIssuing(null); setIssuedLink(null); }}
          onIssued={(link) => setIssuedLink(link)}
          issuedLink={issuedLink}
        />
      )}
    </div>
  );
}

// ---------- Pick a driver to issue a link (first-use entry point) ----------

function PickDriverDialog({
  onCancel,
  onPick,
}: {
  onCancel: () => void;
  onPick: (d: { driverId: string; driverName: string }) => void;
}) {
  const { data: drivers, isLoading, isError } = useDriversLookup();
  const [filter, setFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const filtered = useMemo(() => {
    const list = drivers ?? [];
    if (!filter.trim()) return list;
    const f = filter.trim().toLowerCase();
    return list.filter((d) => d.label.toLowerCase().includes(f));
  }, [drivers, filter]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card className="w-full max-w-md p-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Issue magic link</h3>
            <p className="mt-1 text-sm text-slate-600">Pick the driver who needs a sign-out link.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onCancel} aria-label="Close"><X size={14} /></Button>
        </div>

        <div className="mt-3 space-y-2">
          <Input
            placeholder="Filter drivers by name…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            autoFocus
          />
          <div className="max-h-64 overflow-y-auto rounded-md border border-slate-200">
            {isLoading && (
              <div className="px-3 py-4 text-center text-sm text-slate-500">Loading drivers…</div>
            )}
            {isError && (
              <div className="px-3 py-4 text-center text-sm text-rose-600">Could not load drivers.</div>
            )}
            {!isLoading && !isError && filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-sm text-slate-500">
                No drivers match.{drivers && drivers.length === 0 && ' Import drivers first via Drivers → Import.'}
              </div>
            )}
            {filtered.map((d) => {
              const isSelected = selectedId === d.driverId;
              return (
                <button
                  key={d.driverId}
                  type="button"
                  onClick={() => setSelectedId(d.driverId)}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 ${isSelected ? 'bg-accent/10 font-medium' : ''}`}
                >
                  <span>{d.label}</span>
                  {isSelected && <span className="text-xs text-accent">selected</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button
            onClick={() => {
              const d = (drivers ?? []).find((x) => x.driverId === selectedId);
              if (!d) return;
              onPick({ driverId: d.driverId, driverName: d.label });
            }}
            disabled={!selectedId}
          >
            <Send size={14} /> Continue
          </Button>
        </div>
      </Card>
    </div>
  );
}

// ---------- Detail drawer ----------

function SignoutDrawer({
  signoutId, onClose, onChanged,
}: { signoutId: string; onClose: () => void; onChanged: () => void }) {
  const qc = useQueryClient();
  const sQ = useQuery({
    queryKey: ['signout', signoutId],
    queryFn: () => import('./api').then((m) => m.getSignoutById(signoutId)),
  });

  const verifyM = useMutation({
    mutationFn: () => verifySignout(signoutId),
    onSuccess: () => {
      toast.success('Verified.');
      qc.invalidateQueries({ queryKey: ['signout', signoutId] });
      onChanged();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Verify failed.'),
  });

  const [rejectReason, setRejectReason] = useState('');
  const rejectM = useMutation({
    mutationFn: () => rejectSignout(signoutId, rejectReason.trim()),
    onSuccess: () => {
      toast.success('Rejected — driver notified.');
      setRejectReason('');
      qc.invalidateQueries({ queryKey: ['signout', signoutId] });
      onChanged();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Reject failed.'),
  });

  const triageM = useMutation({
    mutationFn: (args: { incidentId: string; severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' }) =>
      triageIncident(args.incidentId, { severity: args.severity }),
    onSuccess: () => {
      toast.success('Severity set.');
      qc.invalidateQueries({ queryKey: ['signout', signoutId] });
      onChanged();
    },
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Triage failed.'),
  });

  const s = sQ.data;
  const canVerify = s?.status === 'SUBMITTED';
  const untriaged = (s?.incidents ?? []).filter((i) => i.occurred && !i.severity);

  return (
    <div className="fixed inset-0 z-40 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <div className="text-xs text-slate-500">Sign-out #{signoutId}</div>
            <div className="text-base font-semibold text-slate-900">
              {s ? `${s.driver?.firstName} ${s.driver?.lastName}` : 'Loading…'}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}><X size={16} /></Button>
        </header>
        <div className="space-y-4 p-4">
          {sQ.isLoading && <div className="text-sm text-slate-500">Loading…</div>}
          {sQ.isError && <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">Could not load.</div>}
          {s && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={s.status} />
                <Badge tone="neutral">{String(s.operationDate).slice(0, 10)}</Badge>
                <Badge tone="neutral">{s.station?.stationCode}</Badge>
                {s.primaryVehicle && <Badge tone="info">Van {s.primaryVehicle.vehicleCode}</Badge>}
                {s.howWasYourDay && <Badge tone={s.howWasYourDay === 'BAD' ? 'warn' : 'info'}>Mood: {s.howWasYourDay}</Badge>}
              </div>

              <Section title="Required checks">
                <ul className="space-y-1 text-sm">
                  {s.checks.map((c) => (
                    <li key={String(c.signoutCheckId)} className={c.passed ? 'text-emerald-700' : 'text-rose-700'}>
                      {c.passed ? '✓' : '✗'} {c.checkCode} {c.notes ? `— ${c.notes}` : ''}
                    </li>
                  ))}
                  {s.checks.length === 0 && <li className="text-slate-400">No checks recorded.</li>}
                </ul>
              </Section>

              <Section title="Assets">
                <ul className="space-y-1 text-sm">
                  {s.assets.map((a) => (
                    <li key={String(a.signoutAssetId)} className={a.status === 'MISSING' || a.status === 'DAMAGED' ? 'text-rose-700' : 'text-slate-700'}>
                      {a.assetType} · {a.status}{a.notes ? ` — ${a.notes}` : ''}
                    </li>
                  ))}
                  {s.assets.length === 0 && <li className="text-slate-400">No assets recorded.</li>}
                </ul>
              </Section>

              <Section title="Incidents">
                {s.incidents.filter((i) => i.occurred).length === 0
                  ? <p className="text-sm text-slate-400">No incidents reported.</p>
                  : s.incidents.filter((i) => i.occurred).map((i) => (
                    <div key={String(i.signoutIncidentId)} className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-rose-800">{i.incidentType}</span>
                        {i.severity ? <Badge tone="warn">{i.severity}</Badge> : <Badge tone="bad">UNTRIAGED</Badge>}
                      </div>
                      {i.description && <p className="mt-1 text-rose-900">{i.description}</p>}
                      {i.photoUrls.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {i.photoUrls.map((u, idx) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={idx} src={u} alt="incident" className="h-14 w-14 rounded-md object-cover" />
                          ))}
                        </div>
                      )}
                      {!i.severity && (
                        <div className="mt-2 flex gap-1">
                          {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((sev) => (
                            <Button
                              key={sev}
                              size="sm"
                              variant="outline"
                              onClick={() => triageM.mutate({ incidentId: String(i.signoutIncidentId), severity: sev })}
                            >
                              {sev}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
              </Section>

              {s.signatureUrl && (
                <Section title="Signature">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.signatureUrl} alt="signature" className="h-24 w-auto rounded-md border border-slate-200 bg-white p-1" />
                  <p className="mt-1 text-xs text-slate-500">Initials: <strong>{s.driverInitials ?? '—'}</strong></p>
                </Section>
              )}

              {s.freeNotes && (
                <Section title="Driver note">
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{s.freeNotes}</p>
                </Section>
              )}

              {/* Action bar */}
              {canVerify && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={untriaged.length > 0 || verifyM.isPending}
                    onClick={() => verifyM.mutate()}
                  >
                    <ShieldCheck size={16} />
                    {verifyM.isPending ? 'Verifying…' : untriaged.length > 0 ? `Triage ${untriaged.length} incident(s) first` : 'Verify sign-out'}
                  </Button>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600">Reject with reason</label>
                    <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. missing description on incident" />
                    <Button
                      variant="danger"
                      className="w-full"
                      disabled={rejectReason.trim().length < 3 || rejectM.isPending}
                      onClick={() => rejectM.mutate()}
                    >
                      {rejectM.isPending ? 'Rejecting…' : 'Reject — send back to driver'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

// ---------- Issue link dialog ----------

function IssueLinkDialog({
  driver, operationDate, onClose, onIssued, issuedLink,
}: {
  driver: { driverId: string; driverName: string };
  operationDate: string;
  onClose: () => void;
  onIssued: (link: IssuedLink) => void;
  issuedLink: IssuedLink | null;
}) {
  const [ttl, setTtl] = useState(180);
  const m = useMutation({
    mutationFn: () => issueDriverLink({ driverId: driver.driverId, operationDate, ttlMinutes: ttl }),
    onSuccess: (link) => onIssued(link),
    onError: (e) => toast.error((e as { detail?: string }).detail ?? 'Could not issue link.'),
  });

  function copy() {
    if (!issuedLink) return;
    navigator.clipboard?.writeText(issuedLink.url);
    toast.success('Link copied to clipboard.');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card className="w-full max-w-md p-5">
        <h3 className="text-base font-semibold text-slate-900">Issue sign-out link</h3>
        <p className="mt-1 text-sm text-slate-600">
          Driver: <strong>{driver.driverName}</strong> · {operationDate}
        </p>

        {!issuedLink ? (
          <>
            <label className="mt-3 block text-xs font-medium text-slate-600">Expires after (minutes)</label>
            <Input type="number" min={5} max={720} value={ttl} onChange={(e) => setTtl(Number(e.target.value || 180))} />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={() => m.mutate()} disabled={m.isPending}>
                <Send size={14} /> {m.isPending ? 'Issuing…' : 'Issue link'}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="text-slate-600">Magic link (single-use, expires {new Date(issuedLink.expiresAt).toLocaleString()})</div>
              <div className="mt-1 break-all font-mono text-slate-900">{issuedLink.url}</div>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Send this to the driver via SMS / WhatsApp / scan as QR. It's good for one use only.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>Done</Button>
              <Button onClick={copy}>Copy URL</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// ---------- Small helpers ----------

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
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
