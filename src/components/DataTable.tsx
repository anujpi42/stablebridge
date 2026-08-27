import React from 'react';
import clsx from 'clsx';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Columns3, GripVertical } from 'lucide-react';
import { SkeletonRows } from './ui';

// PRD §6.3 — "Infinite scroll is wrong for this screen. Use pagination with a
// jump-to-page and a visible total count." Column visibility and order are
// user-configurable and persist per user.

export interface Column<T> {
  id: string;
  header: string;
  /** Right-align and monospace numeric columns — PRD §8.2. */
  numeric?: boolean;
  width?: string;
  sortable?: boolean;
  /** Columns the user cannot hide. */
  locked?: boolean;
  defaultHidden?: boolean;
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
}

export interface TablePrefs {
  order: string[];
  hidden: string[];
}

const PREFS_KEY = 'pi42_table_prefs';

export function useTablePrefs(tableId: string, columns: Column<unknown>[] | { id: string; defaultHidden?: boolean }[]) {
  const [prefs, setPrefs] = React.useState<TablePrefs>(() => {
    try {
      const all = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Record<string, TablePrefs>;
      if (all[tableId]) return all[tableId];
    } catch {
      // Corrupt prefs — fall through to defaults.
    }
    return {
      order: columns.map((c) => c.id),
      hidden: columns.filter((c) => c.defaultHidden).map((c) => c.id),
    };
  });

  const update = React.useCallback(
    (next: TablePrefs) => {
      setPrefs(next);
      try {
        const all = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Record<string, TablePrefs>;
        all[tableId] = next;
        localStorage.setItem(PREFS_KEY, JSON.stringify(all));
      } catch {
        // Storage unavailable — prefs stay in memory for the session.
      }
    },
    [tableId],
  );

  return [prefs, update] as const;
}

interface DataTableProps<T> {
  tableId: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  empty?: React.ReactNode;
  pageSize?: number;
  /** Bulk selection with bulk actions — PRD §6.3. */
  selectable?: boolean;
  selected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  bulkActions?: React.ReactNode;
  /** Rendered above the table, inside the same card. */
  toolbar?: React.ReactNode;
  dense?: boolean;
}

export function DataTable<T>({
  tableId, columns, rows, rowKey, onRowClick, loading, empty, pageSize = 25,
  selectable, selected = [], onSelectedChange, bulkActions, toolbar, dense,
}: DataTableProps<T>) {
  const [prefs, setPrefs] = useTablePrefs(tableId, columns as unknown as Column<unknown>[]);
  const [page, setPage] = React.useState(1);
  const [sort, setSort] = React.useState<{ id: string; dir: 'asc' | 'desc' } | null>(null);
  const [showColumns, setShowColumns] = React.useState(false);
  const [jump, setJump] = React.useState('');

  // Reset to the first page whenever the underlying set changes size.
  React.useEffect(() => { setPage(1); }, [rows.length]);

  const ordered = React.useMemo(() => {
    const byId = new Map(columns.map((c) => [c.id, c]));
    const inOrder = prefs.order.map((id) => byId.get(id)).filter(Boolean) as Column<T>[];
    // Any column added since the prefs were saved.
    const missing = columns.filter((c) => !prefs.order.includes(c.id));
    return [...inOrder, ...missing].filter((c) => !prefs.hidden.includes(c.id));
  }, [columns, prefs]);

  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.id === sort.id);
    if (!col?.sortValue) return rows;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });
  }, [rows, sort, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.includes(rowKey(r)));

  const toggleAll = () => {
    if (!onSelectedChange) return;
    const ids = pageRows.map(rowKey);
    onSelectedChange(allOnPageSelected ? selected.filter((s) => !ids.includes(s)) : [...new Set([...selected, ...ids])]);
  };

  const toggleOne = (id: string) => {
    if (!onSelectedChange) return;
    onSelectedChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  };

  const toggleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    setSort((s) =>
      s?.id === col.id ? (s.dir === 'asc' ? { id: col.id, dir: 'desc' } : null) : { id: col.id, dir: 'asc' },
    );
  };

  const moveColumn = (id: string, direction: -1 | 1) => {
    const order = [...prefs.order];
    const i = order.indexOf(id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setPrefs({ ...prefs, order });
  };

  const toggleHidden = (id: string) => {
    setPrefs({
      ...prefs,
      hidden: prefs.hidden.includes(id) ? prefs.hidden.filter((h) => h !== id) : [...prefs.hidden, id],
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-card overflow-hidden">
      {(toolbar || selectable) && (
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-0">{toolbar}</div>

          {selected.length > 0 && bulkActions && (
            <div className="flex items-center gap-2 rounded-lg bg-brand-50 border border-brand-200 px-3 py-1.5">
              <span className="text-xs font-semibold text-brand-900">{selected.length} selected</span>
              {bulkActions}
              <button
                onClick={() => onSelectedChange?.([])}
                className="text-xs text-brand-700 hover:text-brand-900 underline"
              >
                Clear
              </button>
            </div>
          )}

          <div className="relative">
            <button
              onClick={() => setShowColumns((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600"
            >
              <Columns3 size={13} /> Columns
            </button>
            {showColumns && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowColumns(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 w-64 rounded-xl border border-slate-200 bg-white shadow-xl p-2">
                  <p className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Columns · saved for you
                  </p>
                  <div className="max-h-72 overflow-y-auto">
                    {prefs.order
                      .map((id) => columns.find((c) => c.id === id))
                      .filter(Boolean)
                      .map((col) => {
                        const c = col as Column<T>;
                        return (
                          <div key={c.id} className="flex items-center gap-1.5 px-1.5 py-1 hover:bg-slate-50 rounded-lg group">
                            <GripVertical size={12} className="text-slate-300 flex-shrink-0" />
                            <label className="flex-1 flex items-center gap-2 text-xs text-slate-700 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={!prefs.hidden.includes(c.id)}
                                disabled={c.locked}
                                onChange={() => toggleHidden(c.id)}
                                className="rounded border-slate-300"
                              />
                              <span className="truncate">{c.header}</span>
                            </label>
                            <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => moveColumn(c.id, -1)} className="p-0.5 text-slate-400 hover:text-slate-700" aria-label="Move up">
                                <ChevronUp size={12} />
                              </button>
                              <button onClick={() => moveColumn(c.id, 1)} className="p-0.5 text-slate-400 hover:text-slate-700" aria-label="Move down">
                                <ChevronDown size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <SkeletonRows rows={8} cols={ordered.length} />
        ) : pageRows.length === 0 ? (
          <div>{empty}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                {selectable && (
                  <th className="w-10 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleAll}
                      aria-label="Select all on page"
                      className="rounded border-slate-300"
                    />
                  </th>
                )}
                {ordered.map((c) => (
                  <th
                    key={c.id}
                    style={{ width: c.width }}
                    className={clsx(
                      'px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap',
                      c.numeric ? 'text-right' : 'text-left',
                      c.sortable && 'cursor-pointer select-none hover:text-slate-800',
                    )}
                    onClick={() => toggleSort(c)}
                    aria-sort={sort?.id === c.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    <span className={clsx('inline-flex items-center gap-1', c.numeric && 'flex-row-reverse')}>
                      {c.header}
                      {c.sortable && sort?.id === c.id && (
                        sort.dir === 'asc' ? <ChevronUp size={11} /> : <ChevronDown size={11} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((row) => {
                const key = rowKey(row);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => { if (e.key === 'Enter') onRowClick(row); }
                        : undefined
                    }
                    className={clsx(
                      'transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-slate-50 focus:bg-slate-50 focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-brand-500',
                      selected.includes(key) && 'bg-brand-50/60',
                    )}
                  >
                    {selectable && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.includes(key)}
                          onChange={() => toggleOne(key)}
                          aria-label={`Select ${key}`}
                          className="rounded border-slate-300"
                        />
                      </td>
                    )}
                    {ordered.map((c) => (
                      <td
                        key={c.id}
                        className={clsx(
                          'px-4 align-middle',
                          dense ? 'py-2' : 'py-3',
                          c.numeric && 'text-right',
                        )}
                      >
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {!loading && sorted.length > 0 && (
        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Showing{' '}
            <strong className="text-slate-700 tabular-nums">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)}
            </strong>{' '}
            of <strong className="text-slate-700 tabular-nums">{sorted.length.toLocaleString('en-IN')}</strong>
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft size={13} /> Prev
            </button>

            <span className="tabular-nums">
              Page {safePage} of {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 disabled:opacity-40 hover:bg-slate-50"
            >
              Next <ChevronRight size={13} />
            </button>

            {totalPages > 3 && (
              <form
                className="flex items-center gap-1.5 ml-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = parseInt(jump, 10);
                  if (!Number.isNaN(n)) setPage(Math.min(totalPages, Math.max(1, n)));
                  setJump('');
                }}
              >
                <label htmlFor={`${tableId}-jump`} className="sr-only">Jump to page</label>
                <input
                  id={`${tableId}-jump`}
                  value={jump}
                  onChange={(e) => setJump(e.target.value)}
                  placeholder="Go to"
                  inputMode="numeric"
                  className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
