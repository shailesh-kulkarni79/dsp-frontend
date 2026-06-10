import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Save } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, Th, Td } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { masterDataApi } from './api';
import { toast } from '@/lib/toast';
import { toAppError } from '@/lib/api/errors';
import { cn } from '@/lib/cn';

type FieldType = 'text' | 'boolean' | 'select';
interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: Array<{ value: string; label: string }>;
  upper?: boolean;
  width?: string;
}

interface TabDef {
  path: string;
  label: string;
  idKey: string;
  fields: FieldDef[];
}

const TABS: TabDef[] = [
  {
    path: 'stations', label: 'Stations', idKey: 'stationId',
    fields: [
      { key: 'stationCode', label: 'Code', type: 'text', upper: true, width: 'w-32' },
      { key: 'stationName', label: 'Name', type: 'text' },
      { key: 'timezone', label: 'Timezone', type: 'text', width: 'w-56' },
    ],
  },
  {
    path: 'cycles', label: 'Cycles', idKey: 'cycleId',
    fields: [
      { key: 'stationId', label: 'Station ID', type: 'text', width: 'w-28' },
      { key: 'cycleCode', label: 'Code', type: 'text', upper: true, width: 'w-32' },
      { key: 'cycleName', label: 'Name', type: 'text' },
    ],
  },
  {
    path: 'vehicle-types', label: 'Vehicle Types', idKey: 'vehicleTypeId',
    fields: [
      { key: 'vehicleTypeCode', label: 'Code', type: 'text', upper: true, width: 'w-32' },
      { key: 'vehicleTypeName', label: 'Name', type: 'text' },
      { key: 'isActive', label: 'Active', type: 'boolean', width: 'w-24' },
    ],
  },
  {
    path: 'capability-types', label: 'Capabilities', idKey: 'capabilityTypeId',
    fields: [
      { key: 'capabilityCode', label: 'Code', type: 'text', upper: true, width: 'w-32' },
      { key: 'capabilityName', label: 'Name', type: 'text' },
    ],
  },
  {
    path: 'adjustment-types', label: 'Adjustment Types', idKey: 'adjustmentTypeId',
    fields: [
      { key: 'adjustmentCode', label: 'Code', type: 'text', upper: true, width: 'w-40' },
      { key: 'description', label: 'Description', type: 'text' },
      { key: 'isActive', label: 'Active', type: 'boolean', width: 'w-24' },
    ],
  },
  {
    path: 'pay-codes', label: 'Pay Codes', idKey: 'payCodeId',
    fields: [
      { key: 'code', label: 'Code', type: 'text', upper: true, width: 'w-32' },
      { key: 'name', label: 'Name', type: 'text' },
      { key: 'isActive', label: 'Active', type: 'boolean', width: 'w-24' },
    ],
  },
];

type Row = Record<string, unknown>;
function emptyRow(fields: FieldDef[]): Row {
  const r: Row = {};
  fields.forEach((f) => { r[f.key] = f.type === 'boolean' ? true : ''; });
  return r;
}

/** Build a request body containing ONLY the editable fields for this tab.
 *  The backend Zod schemas are `.strict()`, so extra keys carried over from
 *  the API row (e.g. the primary-key `*Id`, or included relations like
 *  `station`) cause an "unrecognized key" validation failure on save. */
function toPayload(row: Row, fields: FieldDef[]): Row {
  const body: Row = {};
  fields.forEach((f) => { body[f.key] = row[f.key]; });
  return body;
}

function MasterTable({ tab }: { tab: TabDef }) {
  const qc = useQueryClient();
  const queryKey = ['master-data', tab.path];
  const listQ = useQuery({
    queryKey,
    queryFn: () => masterDataApi.list<Row>(tab.path),
  });

  const [draft, setDraft] = useState<Row>(emptyRow(tab.fields));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Row>({});

  const createMut = useMutation({
    mutationFn: (body: Row) => masterDataApi.create<Row>(tab.path, body),
    onSuccess: () => {
      toast.success(`${tab.label.replace(/s$/, '')} added.`);
      setDraft(emptyRow(tab.fields));
      void qc.invalidateQueries({ queryKey });
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Row }) => masterDataApi.update<Row>(tab.path, id, body),
    onSuccess: () => {
      toast.success('Saved.');
      setEditingId(null);
      void qc.invalidateQueries({ queryKey });
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => masterDataApi.remove(tab.path, id),
    onSuccess: () => {
      toast.success('Removed.');
      void qc.invalidateQueries({ queryKey });
    },
    onError: (e) => {
      const err = toAppError(e);
      toast.error(err.detail ?? err.title);
    },
  });

  const renderInput = (field: FieldDef, value: unknown, onChange: (v: unknown) => void, autoFocus = false) => {
    if (field.type === 'boolean') {
      return (
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4"
        />
      );
    }
    return (
      <Input
        value={String(value ?? '')}
        autoFocus={autoFocus}
        onChange={(e) => onChange(field.upper ? e.target.value.toUpperCase() : e.target.value)}
      />
    );
  };

  return (
    <Card>
      {listQ.isLoading && <div className="p-6 text-sm text-slate-500">Loading…</div>}
      {listQ.isError && <div className="p-6 text-sm text-rose-600">Could not load {tab.label}.</div>}
      {listQ.data && (
        <Table>
          <thead>
            <tr>
              {tab.fields.map((f) => <Th key={f.key} className={f.width}>{f.label}</Th>)}
              <Th className="w-32 text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {/* Existing rows */}
            {listQ.data.map((row) => {
              const id = String(row[tab.idKey] ?? '');
              const isEditing = editingId === id;
              return (
                <tr key={id} className="hover:bg-slate-50">
                  {tab.fields.map((f) => (
                    <Td key={f.key} className={f.width}>
                      {isEditing
                        ? renderInput(f, editDraft[f.key], (v) => setEditDraft((d) => ({ ...d, [f.key]: v })))
                        : f.type === 'boolean'
                          ? <Badge tone={row[f.key] ? 'ok' : 'neutral'}>{row[f.key] ? 'YES' : 'NO'}</Badge>
                          : String(row[f.key] ?? '—')}
                    </Td>
                  ))}
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      {isEditing ? (
                        <>
                          <Button size="sm" onClick={() => updateMut.mutate({ id, body: toPayload(editDraft, tab.fields) })} disabled={updateMut.isPending}>
                            <Save size={14} /> Save
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="outline" onClick={() => { setEditingId(id); setEditDraft({ ...row }); }}>Edit</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm(`Delete this ${tab.label.replace(/s$/, '')}?`)) deleteMut.mutate(id);
                            }}
                            aria-label="Delete"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </>
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}

            {/* New-row entry */}
            <tr className={cn('bg-slate-50/60')}>
              {tab.fields.map((f, i) => (
                <Td key={f.key} className={f.width}>
                  {renderInput(f, draft[f.key], (v) => setDraft((d) => ({ ...d, [f.key]: v })), i === 0)}
                </Td>
              ))}
              <Td className="text-right">
                <Button size="sm" onClick={() => createMut.mutate(toPayload(draft, tab.fields))} disabled={createMut.isPending}>
                  <Plus size={14} /> Add
                </Button>
              </Td>
            </tr>
          </tbody>
        </Table>
      )}
    </Card>
  );
}

export function MasterDataPage() {
  const [tabPath, setTabPath] = useState(TABS[0].path);
  const tab = useMemo(() => TABS.find((t) => t.path === tabPath)!, [tabPath]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Master Data</h1>
        <p className="text-sm text-slate-500">Reference data used across the app. Changes are audited.</p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.path}
            onClick={() => setTabPath(t.path)}
            className={cn(
              'focus-ring -mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              tabPath === t.path
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-600 hover:text-slate-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <MasterTable tab={tab} />
    </div>
  );
}
