import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowLeftRight, Bookmark, BookmarkPlus, Check, Download, Filter, Link2, Plus,
  RotateCcw, Search, Tag as TagIcon, X, XCircle,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import { Column, DataTable } from '../../components/DataTable';
import {
  Button, Card, CopyButton, EmptyState, Field, Input, Money, PageHeader,
  PayoutStatusPill, Select, Tag,
} from '../../components/ui';
import {
  CORRIDORS, PAYOUT_TYPES, type Corridor, type Payout, type PayoutFilters,
  type PayoutStatus, type PayoutType, type Rail,
} from '../../types';
import { PAYOUT_STATUS } from '../../lib/status';
import { formatAmount } from '../../lib/money';
import { formatDateTime, relativeTime } from '../../lib/time';
import { can } from '../../lib/permissions';
import { id as makeId } from '../../lib/ids';

const ALL_STATUSES = Object.keys(PAYOUT_STATUS) as PayoutStatus[];

// PRD §6.3 — filters are URL-encoded so a filtered view can be shared as a
// link. Ops teams paste these into Slack constantly.
function filtersFromParams(params: URLSearchParams): PayoutFilters {
  const list = (key: string) => params.get(key)?.split(',').filter(Boolean);
  const num = (key: string) => {
    const v = params.get(key);
    return v ? Number(v) : undefined;
  };
  return {
    status: list('status') as PayoutStatus[] | undefined,
    corridor: list('corridor') as Corridor[] | undefined,
    type: list('type') as PayoutType[] | undefined,
    rail: list('rail') as Rail[] | undefined,
    tags: list('tags'),
    senderId: params.get('sender') ?? undefined,
    beneficiaryId: params.get('beneficiary') ?? undefined,
    dateFrom: params.get('from') ?? undefined,
    dateTo: params.get('to') ?? undefined,
    amountMin: num('min'),
    amountMax: num('max'),
    q: params.get('q') ?? undefined,
  };
}

function paramsFromFilters(f: PayoutFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.status?.length) p.set('status', f.status.join(','));
  if (f.corridor?.length) p.set('corridor', f.corridor.join(','));
  if (f.type?.length) p.set('type', f.type.join(','));
  if (f.rail?.length) p.set('rail', f.rail.join(','));
  if (f.tags?.length) p.set('tags', f.tags.join(','));
  if (f.senderId) p.set('sender', f.senderId);
  if (f.beneficiaryId) p.set('beneficiary', f.beneficiaryId);
  if (f.dateFrom) p.set('from', f.dateFrom);
  if (f.dateTo) p.set('to', f.dateTo);
  if (f.amountMin !== undefined) p.set('min', String(f.amountMin));
  if (f.amountMax !== undefined) p.set('max', String(f.amountMax));
  if (f.q) p.set('q', f.q);
  return p;
}

function countActive(f: PayoutFilters): number {
  return Object.values(f).filter((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '')).length;
}

/**
 * PRD §6.3 — "Search that accepts a payout ID, a partner reference, a
 * beneficiary name, or an account number and works out which one it got."
 */
function matchesSearch(p: Payout, raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  if (/^po_/i.test(q)) return p.id.toLowerCase().includes(q);
  if (/^\d{4,}$/.test(q)) return p.beneficiaryAccountLast4.includes(q.slice(-4)) || (p.utr?.includes(q) ?? false);
  return (
    p.id.toLowerCase().includes(q) ||
    (p.partnerRef?.toLowerCase().includes(q) ?? false) ||
    p.beneficiaryName.toLowerCase().includes(q) ||
    p.senderName.toLowerCase().includes(q) ||
    (p.utr?.toLowerCase().includes(q) ?? false) ||
    (p.invoiceRef?.toLowerCase().includes(q) ?? false)
  );
}

export function applyFilters(payouts: Payout[], f: PayoutFilters): Payout[] {
  return payouts.filter((p) => {
    if (f.status?.length && !f.status.includes(p.status)) return false;
    if (f.corridor?.length && !f.corridor.includes(p.corridor)) return false;
    if (f.type?.length && !f.type.includes(p.type)) return false;
    if (f.rail?.length && !f.rail.includes(p.rail)) return false;
    if (f.tags?.length && !f.tags.some((t) => p.tags.includes(t))) return false;
    if (f.senderId && p.senderId !== f.senderId) return false;
    if (f.beneficiaryId && p.beneficiaryId !== f.beneficiaryId) return false;
    if (f.dateFrom && p.createdAt < f.dateFrom) return false;
    if (f.dateTo && p.createdAt > `${f.dateTo}T23:59:59Z`) return false;
    if (f.amountMin !== undefined && p.money.sendAmount < f.amountMin) return false;
    if (f.amountMax !== undefined && p.money.sendAmount > f.amountMax) return false;
    if (f.q && !matchesSearch(p, f.q)) return false;
    return true;
  });
}

export default function Payouts() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const filters = React.useMemo(() => filtersFromParams(params), [params]);
  const [search, setSearch] = React.useState(filters.q ?? '');
  const [showFilters, setShowFilters] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [savingView, setSavingView] = React.useState(false);
  const [viewName, setViewName] = React.useState('');

  React.useEffect(() => { setSearch(filters.q ?? ''); }, [filters.q]);

  const setFilters = (next: PayoutFilters) => {
    setParams(paramsFromFilters(next), { replace: false });
    setSelected([]);
  };

  const rows = React.useMemo(() => applyFilters(state.payouts, filters), [state.payouts, filters]);
  const activeCount = countActive(filters);

  const allTags = React.useMemo(
    () => [...new Set(state.payouts.flatMap((p) => p.tags))],
    [state.payouts],
  );

  const columns: Column<Payout>[] = [
    {
      id: 'id', header: 'Payout ID', locked: true, sortable: true, width: '150px',
      sortValue: (p) => p.id,
      render: (p) => <span className="font-mono text-[12px] text-slate-700">{p.id}</span>,
    },
    {
      id: 'created', header: 'Created', sortable: true, width: '110px',
      sortValue: (p) => p.createdAt,
      render: (p) => (
        <span className="text-[12px] text-slate-500" title={formatDateTime(p.createdAt, state.timezoneMode)}>
          {relativeTime(p.createdAt)}
        </span>
      ),
    },
    {
      id: 'sender', header: 'Sender', sortable: true,
      sortValue: (p) => p.senderName,
      render: (p) => <span className="text-slate-800 truncate block max-w-[170px]">{p.senderName}</span>,
    },
    {
      id: 'beneficiary', header: 'Beneficiary', sortable: true,
      sortValue: (p) => p.beneficiaryName,
      render: (p) => (
        <div className="min-w-0">
          <p className="text-slate-800 truncate max-w-[180px]">{p.beneficiaryName}</p>
          <p className="text-[11px] text-slate-400 font-mono">••••{p.beneficiaryAccountLast4}</p>
        </div>
      ),
    },
    {
      id: 'send', header: 'Send amount', numeric: true, sortable: true, width: '130px',
      sortValue: (p) => p.money.sendAmount,
      render: (p) => <Money amount={p.money.sendAmount} currency={p.money.sendCurrency} />,
    },
    {
      id: 'receive', header: 'Receive amount', numeric: true, sortable: true, width: '140px',
      sortValue: (p) => p.money.netInr,
      render: (p) => <Money amount={p.money.netInr} currency="INR" />,
    },
    {
      id: 'rate', header: 'Rate', numeric: true, width: '120px',
      sortValue: (p) => p.money.fxRate,
      sortable: true,
      render: (p) => (
        <Link
          to={`/console/fx?date=${p.money.fxRateDate}&corridor=${p.corridor}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono text-[12px] text-brand-700 hover:underline"
          title={`Published rate for ${p.money.fxRateDate}`}
        >
          {formatAmount(p.money.fxRate, 'INR', 4)}
        </Link>
      ),
    },
    {
      id: 'status', header: 'Status', locked: true, sortable: true, width: '145px',
      sortValue: (p) => p.status,
      render: (p) => <PayoutStatusPill status={p.status} size="sm" />,
    },
    {
      id: 'rail', header: 'Rail', width: '80px', sortable: true,
      sortValue: (p) => p.rail,
      render: (p) => (
        <span className="text-[11px] font-semibold text-slate-600">
          {p.rail}
          {p.railOverridden && <span className="text-amber-600 ml-0.5" title="Manually overridden">*</span>}
        </span>
      ),
    },
    {
      id: 'reference', header: 'Reference', width: '150px',
      render: (p) => (
        <span className="text-[11px] text-slate-500 font-mono truncate block max-w-[140px]">
          {p.partnerRef ?? p.invoiceRef ?? '—'}
        </span>
      ),
    },
    {
      id: 'corridor', header: 'Corridor', width: '90px', defaultHidden: true,
      sortable: true, sortValue: (p) => p.corridor,
      render: (p) => <span className="text-[11px] text-slate-600">{CORRIDORS[p.corridor].shortLabel}</span>,
    },
    {
      id: 'type', header: 'Type', width: '110px', defaultHidden: true,
      sortable: true, sortValue: (p) => p.type,
      render: (p) => <span className="text-[11px] text-slate-600">{PAYOUT_TYPES[p.type].label}</span>,
    },
    {
      id: 'utr', header: 'UTR', width: '160px', defaultHidden: true,
      render: (p) => (
        p.utr
          ? <span className="font-mono text-[11px] text-slate-600">{p.utr}</span>
          : <span className="text-slate-300">—</span>
      ),
    },
    {
      id: 'tags', header: 'Tags', width: '110px', defaultHidden: true,
      render: (p) =>
        p.tags.length ? (
          <div className="flex gap-1 flex-wrap">{p.tags.map((t) => <Tag key={t} tone="teal">{t}</Tag>)}</div>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
  ];

  const bulkRetry = () => {
    const retryable = selected.filter((sid) => {
      const p = state.payouts.find((x) => x.id === sid);
      return p && ['failed', 'returned'].includes(p.status);
    });
    retryable.forEach((sid) => {
      dispatch({ type: 'UPDATE_PAYOUT', id: sid, patch: { status: 'processing', failureReason: undefined } });
    });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(state, 'payout.bulk_retried', 'payout', 'payout', retryable.join(','), `Retried ${retryable.length} payout(s) in bulk`),
    });
    setSelected([]);
  };

  const bulkCancel = () => {
    const cancellable = selected.filter((sid) => {
      const p = state.payouts.find((x) => x.id === sid);
      return p && ['created', 'awaiting_funds'].includes(p.status);
    });
    cancellable.forEach((sid) => dispatch({ type: 'UPDATE_PAYOUT', id: sid, patch: { status: 'cancelled' } }));
    setSelected([]);
  };

  const exportCsv = () => {
    // Export respects the current filters — PRD §6.3.
    const header = ['payout_id', 'created', 'sender', 'beneficiary', 'send_amount', 'send_currency', 'net_inr', 'fx_rate', 'fx_rate_date', 'status', 'rail', 'utr', 'reference'];
    const lines = rows.map((p) => [
      p.id, p.createdAt, p.senderName, p.beneficiaryName, p.money.sendAmount,
      p.money.sendCurrency, p.money.netInr, p.money.fxRate, p.money.fxRateDate,
      p.status, p.rail, p.utr ?? '', p.partnerRef ?? '',
    ]);
    const csv = [header, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pi42-payouts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveView = () => {
    if (!viewName.trim()) return;
    dispatch({
      type: 'ADD_SAVED_VIEW',
      view: {
        id: makeId('sv'),
        name: viewName.trim(),
        filters,
        createdBy: state.currentUserEmail,
        createdAt: new Date().toISOString(),
        shared: false,
      },
    });
    setViewName('');
    setSavingView(false);
  };

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Payouts"
        description="Every transfer, with the rate applied and the reference your beneficiary's bank will ask for."
        action={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <Download size={14} /> Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() => navigate('/console/payouts/new')}
              disabled={!can(state.currentRole, 'payouts.create')}
              disabledReason={`Your role (${state.currentRole}) cannot create payouts.`}
            >
              <Plus size={14} /> New payout
            </Button>
          </>
        }
      />

      {/* ── Saved views ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">Views</span>
        <button
          onClick={() => setFilters({})}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
            activeCount === 0 ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
          )}
        >
          All payouts
        </button>
        {state.savedViews.map((v) => {
          const active = paramsFromFilters(v.filters).toString() === params.toString();
          return (
            <button
              key={v.id}
              onClick={() => setFilters(v.filters)}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors group',
                active ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <Bookmark size={11} className={active ? 'fill-brand-700' : ''} />
              {v.name}
              {v.shared && <span className="text-[9px] text-slate-400">shared</span>}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); dispatch({ type: 'REMOVE_SAVED_VIEW', id: v.id }); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); dispatch({ type: 'REMOVE_SAVED_VIEW', id: v.id }); } }}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 ml-0.5"
                aria-label={`Delete view ${v.name}`}
              >
                <X size={11} />
              </span>
            </button>
          );
        })}
        {activeCount > 0 && (
          savingView ? (
            <div className="inline-flex items-center gap-1.5">
              <Input
                autoFocus
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') saveView(); if (e.key === 'Escape') setSavingView(false); }}
                placeholder="View name"
                className="!py-1 !text-xs !w-36"
              />
              <button onClick={saveView} className="text-emerald-600 hover:text-emerald-800 p-1" aria-label="Save view">
                <Check size={14} />
              </button>
              <button onClick={() => setSavingView(false)} className="text-slate-400 hover:text-slate-600 p-1" aria-label="Cancel">
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setSavingView(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-brand-400 hover:text-brand-700"
            >
              <BookmarkPlus size={11} /> Save this view
            </button>
          )
        )}
      </div>

      <DataTable
        tableId="payouts"
        columns={columns}
        rows={rows}
        rowKey={(p) => p.id}
        onRowClick={(p) => navigate(`/console/payouts/${p.id}`)}
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        pageSize={25}
        bulkActions={
          <>
            <button onClick={bulkRetry} className="text-xs font-semibold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1">
              <RotateCcw size={11} /> Retry
            </button>
            <button onClick={bulkCancel} className="text-xs font-semibold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1">
              <XCircle size={11} /> Cancel
            </button>
            <button onClick={exportCsv} className="text-xs font-semibold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1">
              <Download size={11} /> Export
            </button>
          </>
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <form
              className="relative"
              onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, q: search || undefined }); }}
            >
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Payout ID, reference, name, account…"
                aria-label="Search payouts"
                className="w-64 md:w-80 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </form>

            <button
              onClick={() => setShowFilters((v) => !v)}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                activeCount > 0 ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <Filter size={13} /> Filters
              {activeCount > 0 && (
                <span className="bg-brand-700 text-white rounded-full px-1.5 text-[10px] font-bold">{activeCount}</span>
              )}
            </button>

            {activeCount > 0 && (
              <>
                <button onClick={() => setFilters({})} className="text-xs text-slate-500 hover:text-slate-800 underline">
                  Clear
                </button>
                <CopyButton value={window.location.href} label="Copy link to this view" small />
              </>
            )}
          </div>
        }
        empty={
          <EmptyState
            icon={<ArrowLeftRight size={20} />}
            title={activeCount > 0 ? 'No payouts match these filters' : 'No payouts yet'}
            body={
              activeCount > 0
                ? 'Nothing matched. Widen the date range or clear a filter — the current view is encoded in the URL, so you can share it either way.'
                : 'Create your first payout, or send one through the API. Anything doable here is doable via the API.'
            }
            actionLabel={activeCount > 0 ? 'Clear filters' : 'New payout'}
            onAction={activeCount > 0 ? () => setFilters({}) : () => navigate('/console/payouts/new')}
          />
        }
      />

      {/* ── Filter panel ─────────────────────────────────────────────────────── */}
      {showFilters && (
        <Card className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <Filter size={14} /> Filters
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                <Link2 size={11} /> Encoded in the URL — shareable
              </span>
              <button onClick={() => setShowFilters(false)} className="text-slate-400 hover:text-slate-600" aria-label="Close filters">
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <p className="text-xs font-semibold text-slate-700 mb-2">Status</p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_STATUSES.map((s) => {
                  const on = filters.status?.includes(s) ?? false;
                  return (
                    <button
                      key={s}
                      onClick={() =>
                        setFilters({
                          ...filters,
                          status: on
                            ? filters.status!.filter((x) => x !== s)
                            : [...(filters.status ?? []), s],
                        })
                      }
                      className={clsx(
                        'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        on ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-200 text-slate-500 hover:border-slate-300',
                      )}
                    >
                      {PAYOUT_STATUS[s].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Corridor">
              <Select
                value={filters.corridor?.[0] ?? ''}
                onChange={(e) => setFilters({ ...filters, corridor: e.target.value ? [e.target.value as Corridor] : undefined })}
              >
                <option value="">All corridors</option>
                {Object.values(CORRIDORS).map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </Select>
            </Field>

            <Field label="Use case type">
              <Select
                value={filters.type?.[0] ?? ''}
                onChange={(e) => setFilters({ ...filters, type: e.target.value ? [e.target.value as PayoutType] : undefined })}
              >
                <option value="">All types</option>
                {Object.values(PAYOUT_TYPES).map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </Select>
            </Field>

            <Field label="Rail">
              <Select
                value={filters.rail?.[0] ?? ''}
                onChange={(e) => setFilters({ ...filters, rail: e.target.value ? [e.target.value as Rail] : undefined })}
              >
                <option value="">All rails</option>
                <option value="IMPS">IMPS</option>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
              </Select>
            </Field>

            <Field label="Sender">
              <Select
                value={filters.senderId ?? ''}
                onChange={(e) => setFilters({ ...filters, senderId: e.target.value || undefined })}
              >
                <option value="">All senders</option>
                {state.senders.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>

            <Field label="Beneficiary">
              <Select
                value={filters.beneficiaryId ?? ''}
                onChange={(e) => setFilters({ ...filters, beneficiaryId: e.target.value || undefined })}
              >
                <option value="">All beneficiaries</option>
                {state.beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>

            <Field label="Created from">
              <Input type="date" value={filters.dateFrom ?? ''} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value || undefined })} />
            </Field>

            <Field label="Created to">
              <Input type="date" value={filters.dateTo ?? ''} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value || undefined })} />
            </Field>

            <Field label="Min send amount">
              <Input
                type="number" inputMode="decimal" value={filters.amountMin ?? ''}
                onChange={(e) => setFilters({ ...filters, amountMin: e.target.value ? Number(e.target.value) : undefined })}
              />
            </Field>

            <Field label="Max send amount">
              <Input
                type="number" inputMode="decimal" value={filters.amountMax ?? ''}
                onChange={(e) => setFilters({ ...filters, amountMax: e.target.value ? Number(e.target.value) : undefined })}
              />
            </Field>

            {allTags.length > 0 && (
              <div className="md:col-span-2">
                <p className="text-xs font-semibold text-slate-700 mb-2 inline-flex items-center gap-1">
                  <TagIcon size={11} /> Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((t) => {
                    const on = filters.tags?.includes(t) ?? false;
                    return (
                      <button
                        key={t}
                        onClick={() =>
                          setFilters({
                            ...filters,
                            tags: on ? filters.tags!.filter((x) => x !== t) : [...(filters.tags ?? []), t],
                          })
                        }
                        className={clsx(
                          'rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                          on ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-500',
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
