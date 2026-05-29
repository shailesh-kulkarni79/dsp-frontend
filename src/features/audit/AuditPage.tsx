/**
 * AuditPage — Sprint 9.
 *
 * Auditor-only screen (server enforces audit.view + audit.export). Filters:
 *   tableName (dropdown from /audit/tables), action (enum), userId (numeric),
 *   dateFrom .. dateTo. Cursor pagination via "Load more". CSV export
 *   honors the same filter set with a 366-day cap (server-side).
 *
 * The row drawer shows old/new JSON. We render JSON via a code block —
 * good-enough for an MVP audit screen; bigger diffs can be copy/pasted out.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, RefreshCw, X, FileText } from 'lucide-react';
import {
  downloadAuditCsv,
  listAudit,
  listAuditTables,
  type AuditFilter,
  type AuditRowDto,
} from './api';

const ACTIONS = ['INSERT', 'UPDATE', 'DELETE'] as const;

function Badge({ children, tone }: { children: React.ReactNode; tone: 'green' | 'amber' | 'red' | 'slate' }) {
  const map: Record<typeof tone, string> = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${map[tone]}`}>
      {children}
    </span>
  );
}

function actionTone(action: string): 'green' | 'amber' | 'red' | 'slate' {
  if (action === 'INSERT') return 'green';
  if (action === 'UPDATE') return 'amber';
  if (action === 'DELETE') return 'red';
  return 'slate';
}

export function AuditPage() {
  const [draftFilter, setDraftFilter] = useState<AuditFilter>({});
  const [appliedFilter, setAppliedFilter] = useState<AuditFilter>({});
  const [pageRows, setPageRows] = useState<AuditRowDto[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [drawerRow, setDrawerRow] = useState<AuditRowDto | null>(null);
  const [exporting, setExporting] = useState(false);

  const tablesQ = useQuery({
    queryKey: ['audit', 'tables'],
    queryFn: listAuditTables,
    staleTime: 5 * 60 * 1000,
  });

  const filterKey = useMemo(() => JSON.stringify(appliedFilter), [appliedFilter]);

  const pageQ = useQuery({
    queryKey: ['audit', 'list', filterKey, cursor],
    queryFn: async () => {
      const res = await listAudit({ ...appliedFilter, cursor: cursor ?? undefined, take: 100 });
      // First page replaces; subsequent pages append.
      setPageRows((prev) => (cursor ? [...prev, ...res.items] : res.items));
      return res;
    },
  });

  const applyFilters = () => {
    setAppliedFilter(draftFilter);
    setCursor(null);
    setPageRows([]);
  };

  const clearFilters = () => {
    setDraftFilter({});
    setAppliedFilter({});
    setCursor(null);
    setPageRows([]);
  };

  const onExport = async () => {
    setExporting(true);
    try {
      await downloadAuditCsv({
        tableName: appliedFilter.tableName,
        action: appliedFilter.action,
        userId: appliedFilter.userId,
        dateFrom: appliedFilter.dateFrom,
        dateTo: appliedFilter.dateTo,
      });
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">Audit log</h1>
        <button
          type="button"
          onClick={onExport}
          disabled={exporting}
          className="focus-ring inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          <FileText size={14} />
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600">Table</span>
            <select
              value={draftFilter.tableName ?? ''}
              onChange={(e) => setDraftFilter({ ...draftFilter, tableName: e.target.value || undefined })}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">All</option>
              {(tablesQ.data ?? []).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600">Action</span>
            <select
              value={draftFilter.action ?? ''}
              onChange={(e) =>
                setDraftFilter({ ...draftFilter, action: (e.target.value || undefined) as AuditFilter['action'] })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">All</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600">User ID</span>
            <input
              type="text"
              inputMode="numeric"
              value={draftFilter.userId ?? ''}
              onChange={(e) => setDraftFilter({ ...draftFilter, userId: e.target.value || undefined })}
              placeholder="e.g. 1"
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600">From</span>
            <input
              type="date"
              value={draftFilter.dateFrom ?? ''}
              onChange={(e) => setDraftFilter({ ...draftFilter, dateFrom: e.target.value || undefined })}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600">To</span>
            <input
              type="date"
              value={draftFilter.dateTo ?? ''}
              onChange={(e) => setDraftFilter({ ...draftFilter, dateTo: e.target.value || undefined })}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            />
          </label>
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={clearFilters}
            className="focus-ring rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={applyFilters}
            className="focus-ring inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Search size={14} />
            Apply
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Table</th>
              <th className="px-3 py-2">Record</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">By</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {pageQ.isLoading && pageRows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">Loading…</td>
              </tr>
            )}
            {pageQ.isError && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-red-600">Failed to load audit log.</td>
              </tr>
            )}
            {pageRows.length === 0 && !pageQ.isLoading && !pageQ.isError && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">No audit entries match the filters.</td>
              </tr>
            )}
            {pageRows.map((r) => (
              <tr key={r.auditLogId} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-2 font-mono text-xs text-slate-600">{new Date(r.changedAt).toLocaleString()}</td>
                <td className="px-3 py-2">{r.tableName}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.recordId}</td>
                <td className="px-3 py-2"><Badge tone={actionTone(r.action)}>{r.action}</Badge></td>
                <td className="px-3 py-2 text-xs text-slate-600">
                  {r.changedByEmail ?? (r.changedByUserId ?? 'system')}
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => setDrawerRow(r)}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-2">
          <div className="text-xs text-slate-500">
            {pageRows.length} row(s) loaded
          </div>
          <button
            type="button"
            onClick={() => setCursor(pageQ.data?.nextCursor ?? null)}
            disabled={!pageQ.data?.nextCursor || pageQ.isFetching}
            className="focus-ring inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <RefreshCw size={12} />
            Load more
          </button>
        </div>
      </div>

      {drawerRow && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30">
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-lg">
            <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">{drawerRow.tableName} · {drawerRow.recordId}</div>
                <div className="text-xs text-slate-500">{new Date(drawerRow.changedAt).toLocaleString()} · {drawerRow.changedByEmail ?? 'system'}</div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDrawerRow(null)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </header>
            <div className="space-y-3 p-4">
              <Badge tone={actionTone(drawerRow.action)}>{drawerRow.action}</Badge>
              <div>
                <div className="mb-1 text-xs font-medium text-slate-600">Old values</div>
                <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
                  {drawerRow.oldValues === null ? '(none)' : JSON.stringify(drawerRow.oldValues, null, 2)}
                </pre>
              </div>
              <div>
                <div className="mb-1 text-xs font-medium text-slate-600">New values</div>
                <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
                  {drawerRow.newValues === null ? '(none)' : JSON.stringify(drawerRow.newValues, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
