import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Truck,
  User,
  UserCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Can } from '@/components/common/Can';
import { StationSelect } from '@/components/common/StationSelect';
import {
  approveRoster,
  ensureRoster,
  getRoster,
  listDriversForPanel,
  listVehiclesForPanel,
  updateAssignment,
} from './api';
import type { RosterAssignment } from './types';
import { AutoAssignDialog } from './AutoAssignDialog';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Station is chosen from a dropdown populated by `useStationsLookup` (see
// `StationSelect`). The dropdown auto-selects the first station so a freshly
// mounted page is immediately usable on a single-station setup.
// The vehicle filter's stationCode is derived from the selected row — no
// separate input.
export function RosteringPage() {
  const qc = useQueryClient();
  const [stationId, setStationId] = useState('');
  const [stationCode, setStationCode] = useState('');
  const [operationDate, setOperationDate] = useState(todayIso());
  const [rosterId, setRosterId] = useState<string | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);

  // Driver / vehicle picker panel state (keyboard accessible — selecting an
  // assignment row + clicking a driver/vehicle assigns it).
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [driverFilter, setDriverFilter] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');

  const ensureM = useMutation({
    mutationFn: () =>
      ensureRoster({
        stationId: Number(stationId),
        operationDate,
      }),
    onSuccess: (r) => setRosterId(r.rosterId),
  });

  const rosterQ = useQuery({
    queryKey: ['roster', rosterId],
    queryFn: () => getRoster(rosterId!),
    enabled: !!rosterId,
  });

  const driversQ = useQuery({ queryKey: ['drivers-pool'], queryFn: listDriversForPanel });
  const vehiclesQ = useQuery({
    queryKey: ['vehicles-pool', stationCode],
    queryFn: () => listVehiclesForPanel(stationCode),
  });

  const updateM = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { driverId?: number | null; vehicleId?: number | null } }) =>
      updateAssignment(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roster', rosterId] }),
  });

  const approveM = useMutation({
    mutationFn: () => approveRoster(rosterId!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roster', rosterId] }),
  });

  // Group assignments by wave time for the wave bands.
  const wavesGrouped = useMemo(() => {
    const r = rosterQ.data;
    if (!r) return [];
    const byWave = new Map<string, RosterAssignment[]>();
    for (const a of r.assignments) {
      const w = a.dailyRoutePlan.waveTime || '— Unscheduled —';
      if (!byWave.has(w)) byWave.set(w, []);
      byWave.get(w)!.push(a);
    }
    // Sort waves by time when possible
    return [...byWave.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rosterQ.data]);

  const counts = useMemo(() => {
    const r = rosterQ.data;
    if (!r) return { total: 0, assigned: 0, conflicts: 0 };
    const assigned = r.assignments.filter((a) => a.driverId && a.vehicleId).length;
    // Only BLOCKING (error-severity) flags count toward the conflicts stat that
    // gates the Approve button. Advisory warnings (e.g. vehicle-type mismatch)
    // are shown on the row but never block approval. Missing severity = error.
    const conflicts = r.assignments.filter(
      (a) => Array.isArray(a.conflictFlags) && a.conflictFlags.some((f) => (f.severity ?? 'error') !== 'warning'),
    ).length;
    return { total: r.assignments.length, assigned, conflicts };
  }, [rosterQ.data]);

  function assignDriverToSelected(driverId: string) {
    if (!selectedAssignmentId) return;
    updateM.mutate({ id: selectedAssignmentId, body: { driverId: Number(driverId) } });
  }
  function assignVehicleToSelected(vehicleId: string) {
    if (!selectedAssignmentId) return;
    updateM.mutate({ id: selectedAssignmentId, body: { vehicleId: Number(vehicleId) } });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Rostering Board</h1>
          <p className="text-sm text-slate-500">
            Build the day's roster: assign a driver and vehicle to each route plan.
          </p>
        </div>
        {rosterQ.data && (
          <div className="flex items-center gap-2">
            <Badge tone={rosterQ.data.status === 'APPROVED' ? 'ok' : rosterQ.data.status === 'LOCKED' ? 'bad' : 'neutral'}>
              {rosterQ.data.status}
            </Badge>
            <Can permission="rostering.edit">
              <Button variant="outline" onClick={() => setAutoOpen(true)} disabled={rosterQ.data.status === 'LOCKED'}>
                <RefreshCw size={16} /> Auto-Assign
              </Button>
            </Can>
            <Can permission="rostering.approve">
              <Button
                onClick={() => approveM.mutate()}
                disabled={
                  approveM.isPending ||
                  rosterQ.data.status !== 'DRAFT' ||
                  counts.assigned !== counts.total ||
                  counts.conflicts > 0
                }
              >
                <ShieldCheck size={16} /> Approve Roster
              </Button>
            </Can>
          </div>
        )}
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="roster-station">
              Station
            </label>
            <StationSelect
              id="roster-station"
              value={stationId}
              autoSelectFirst
              onChange={({ stationId, stationCode }) => {
                setStationId(stationId);
                setStationCode(stationCode);
                // Reset any roster currently in view — the picker now points elsewhere.
                setRosterId(null);
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Operation date</label>
            <Input type="date" value={operationDate} onChange={(e) => setOperationDate(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button
              onClick={() => ensureM.mutate()}
              disabled={ensureM.isPending || !stationId || !operationDate}
            >
              {ensureM.isPending ? 'Loading…' : 'Open Roster'}
            </Button>
          </div>
        </div>
        {ensureM.error && (
          <p className="mt-2 text-sm text-status-bad">Could not open roster. Check station and date.</p>
        )}
        {rosterQ.data && (
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Stat label="Slots" value={counts.total} />
            <Stat label="Assigned" value={`${counts.assigned} / ${counts.total}`} />
            <Stat
              label="Conflicts"
              value={counts.conflicts}
              tone={counts.conflicts > 0 ? 'bad' : 'ok'}
            />
          </div>
        )}
      </Card>

      {!rosterQ.data && !ensureM.isPending && (
        <Card className="p-8 text-center text-sm text-slate-500">
          Pick a station + date above and click "Open Roster" to start.
        </Card>
      )}

      {rosterQ.data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
          {/* Board */}
          <div className="space-y-4">
            {wavesGrouped.length === 0 && (
              <Card className="p-6 text-center text-sm text-slate-500">
                <p className="font-medium text-slate-700">
                  No route plans for {stationCode || 'this station'} on {operationDate}.
                </p>
                <p className="mt-1">
                  The roster was created but it has zero slots — meaning the Day-of-Ops file for
                  this station and date has not been imported yet. Go to{' '}
                  <span className="font-medium">Routes → Import Day-of-Ops</span>, upload for{' '}
                  station <span className="font-mono">{stationCode || '—'}</span> on{' '}
                  <span className="font-mono">{operationDate}</span>, then click{' '}
                  <span className="font-medium">Open Roster</span> again.
                </p>
              </Card>
            )}
            {wavesGrouped.map(([wave, rows]) => (
              <WaveBand
                key={wave}
                wave={wave}
                rows={rows}
                selectedAssignmentId={selectedAssignmentId}
                onSelect={setSelectedAssignmentId}
                onClearDriver={(id) => updateM.mutate({ id, body: { driverId: null } })}
                onClearVehicle={(id) => updateM.mutate({ id, body: { vehicleId: null } })}
                locked={rosterQ.data!.status === 'LOCKED'}
              />
            ))}
          </div>

          {/* Picker panel */}
          <div className="space-y-4">
            <Card className="p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Drivers</h3>
              <Input
                placeholder="Filter…"
                value={driverFilter}
                onChange={(e) => setDriverFilter(e.target.value)}
                className="mb-2"
              />
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {(driversQ.data ?? [])
                  .filter((d) => {
                    const t = `${d.firstName} ${d.lastName}`.toLowerCase();
                    return !driverFilter || t.includes(driverFilter.toLowerCase());
                  })
                  .slice(0, 60)
                  .map((d) => (
                    <button
                      key={d.driverId}
                      onClick={() => assignDriverToSelected(d.driverId)}
                      disabled={!selectedAssignmentId || rosterQ.data!.status === 'LOCKED'}
                      className="focus-ring flex w-full items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <User size={14} className="text-slate-400" />
                      <span className="truncate">
                        {d.firstName} {d.lastName}
                      </span>
                    </button>
                  ))}
                {driversQ.data && driversQ.data.length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-400">No drivers found.</p>
                )}
              </div>
            </Card>

            <Card className="p-3">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Vehicles</h3>
              <Input
                placeholder="Filter…"
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value)}
                className="mb-2"
              />
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {(vehiclesQ.data ?? [])
                  .filter((v) => !vehicleFilter || v.vehicleCode.toLowerCase().includes(vehicleFilter.toLowerCase()))
                  .slice(0, 60)
                  .map((v) => (
                    <button
                      key={v.vehicleId}
                      onClick={() => assignVehicleToSelected(v.vehicleId)}
                      disabled={!selectedAssignmentId || rosterQ.data!.status === 'LOCKED'}
                      className="focus-ring flex w-full items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Truck size={14} className="text-slate-400" />
                      <span className="font-mono">{v.vehicleCode}</span>
                      <span className="ml-auto text-xs text-slate-400">{v.status}</span>
                    </button>
                  ))}
                {vehiclesQ.data && vehiclesQ.data.length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-400">No vehicles found.</p>
                )}
              </div>
            </Card>

            <p className="px-1 text-xs text-slate-500">
              Tip: click a row in the board, then click a driver or vehicle to assign. Use Tab/Enter
              for keyboard-only operation.
            </p>
          </div>
        </div>
      )}

      {rosterId && (
        <AutoAssignDialog
          open={autoOpen}
          onClose={() => setAutoOpen(false)}
          rosterId={rosterId}
        />
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'ok' | 'bad' }) {
  return (
    <div className="rounded-md border border-slate-200 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p
        className={
          'text-lg font-semibold ' +
          (tone === 'bad' ? 'text-rose-600' : tone === 'ok' ? 'text-emerald-600' : 'text-slate-900')
        }
      >
        {value}
      </p>
    </div>
  );
}

interface WaveBandProps {
  wave: string;
  rows: RosterAssignment[];
  selectedAssignmentId: string | null;
  onSelect: (id: string) => void;
  onClearDriver: (id: string) => void;
  onClearVehicle: (id: string) => void;
  locked: boolean;
}

function WaveBand({ wave, rows, selectedAssignmentId, onSelect, onClearDriver, onClearVehicle, locked }: WaveBandProps) {
  const [expanded, setExpanded] = useState(true);
  const sorted = [...rows].sort((a, b) =>
    a.dailyRoutePlan.route.routeCode.localeCompare(b.dailyRoutePlan.route.routeCode),
  );
  return (
    <Card className="overflow-hidden">
      <button
        onClick={() => setExpanded((p) => !p)}
        className="focus-ring flex w-full items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2 text-left"
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span className="font-semibold text-slate-800">Wave {wave}</span>
          <Badge tone="neutral">{rows.length} routes</Badge>
        </div>
        <span className="text-xs text-slate-500">
          {rows.filter((r) => r.driverId && r.vehicleId).length} / {rows.length} assigned
        </span>
      </button>
      {expanded && (
        <div>
          {sorted.map((a) => {
            const conflicts = (a.conflictFlags ?? []) as Array<{ code: string; message: string; severity?: 'error' | 'warning' }>;
            const blocking = conflicts.filter((c) => (c.severity ?? 'error') !== 'warning');
            const isSelected = selectedAssignmentId === a.rosterAssignmentId;
            return (
              <div
                key={a.rosterAssignmentId}
                onClick={() => !locked && onSelect(a.rosterAssignmentId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!locked) onSelect(a.rosterAssignmentId);
                  }
                }}
                role="button"
                tabIndex={locked ? -1 : 0}
                aria-pressed={isSelected}
                className={
                  'focus-ring grid grid-cols-12 items-center gap-2 border-b border-slate-100 px-4 py-2 text-sm last:border-b-0 ' +
                  (isSelected ? 'bg-blue-50' : 'hover:bg-slate-50') +
                  (locked ? ' cursor-not-allowed opacity-70' : ' cursor-pointer')
                }
              >
                <div className="col-span-2 font-mono text-xs">{a.dailyRoutePlan.route.routeCode}</div>
                <div className="col-span-2 text-xs text-slate-500">
                  {a.dailyRoutePlan.serviceType?.serviceTypeName ?? '—'}
                </div>
                <div className="col-span-1 text-xs text-slate-500">
                  {a.dailyRoutePlan.numPackages ?? '—'} pkg
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <User size={14} className="text-slate-400" />
                  {a.driver ? (
                    <>
                      <span className="truncate">
                        {a.driver.firstName} {a.driver.lastName}
                      </span>
                      {!locked && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onClearDriver(a.rosterAssignmentId);
                          }}
                          aria-label="Clear driver"
                          className="ml-auto text-xs text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-xs italic text-slate-400">unassigned</span>
                  )}
                </div>
                <div className="col-span-2 flex items-center gap-2">
                  <Truck size={14} className="text-slate-400" />
                  {a.vehicle ? (
                    <>
                      <span className="font-mono">{a.vehicle.vehicleCode}</span>
                      {!locked && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onClearVehicle(a.rosterAssignmentId);
                          }}
                          aria-label="Clear vehicle"
                          className="ml-auto text-xs text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-xs italic text-slate-400">unassigned</span>
                  )}
                </div>
                <div className="col-span-2 flex flex-wrap items-center justify-end gap-1">
                  {blocking.length === 0 && a.driverId && a.vehicleId && (
                    <Badge tone="ok">
                      <UserCheck size={11} className="mr-1" /> ready
                    </Badge>
                  )}
                  {conflicts.map((c, i) => {
                    const isWarning = (c.severity ?? 'error') === 'warning';
                    return (
                      <Badge key={i} tone={isWarning ? 'warn' : 'bad'} title={c.message}>
                        <ShieldOff size={11} className="mr-1" /> {c.code.replace(/_/g, ' ').toLowerCase()}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
