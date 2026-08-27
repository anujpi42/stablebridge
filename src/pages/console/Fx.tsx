import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Clock, Download, History, Info, Lock, Search, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Column, DataTable } from '../../components/DataTable';
import {
  Button, Card, CopyButton, EmptyState, InlineNotice, PageHeader, SectionHeader, Tag,
} from '../../components/ui';
import { CORRIDORS, type Corridor, type FxRate } from '../../types';
import { formatAmount, formatBusinessDate, formatSpread, spreadPercent } from '../../lib/money';
import { rateSeries, todaysRate } from '../../lib/fx';
import { cutOffLabel, formatDateTime } from '../../lib/time';
import { applyFilters } from './Payouts';

/**
 * PRD §6.10 — exists primarily for Rahul, and its most important job is
 * historical lookup: "what rate did we get on 14 March" without opening a
 * ticket. The archive is a compliance artifact, not a convenience feature.
 */
export default function Fx() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const org = state.organisation!;

  const [corridor, setCorridor] = React.useState<Corridor>(
    (params.get('corridor') as Corridor) ?? 'US_IN',
  );
  const [range, setRange] = React.useState<30 | 90 | 365>(30);
  const [search, setSearch] = React.useState(params.get('date') ?? '');
  const highlightDate = params.get('date');

  const meta = CORRIDORS[corridor];
  const today = todaysRate(state.fxArchive, corridor);
  const series = React.useMemo(() => rateSeries(state.fxArchive, corridor, range), [state.fxArchive, corridor, range]);

  const archive = React.useMemo(() => {
    let rows = state.fxArchive.filter((r) => r.corridor === corridor);
    if (search.trim()) {
      rows = rows.filter((r) => r.businessDate.includes(search.trim()));
    }
    return rows;
  }, [state.fxArchive, corridor, search]);

  const setCorridorParam = (c: Corridor) => {
    setCorridor(c);
    const next = new URLSearchParams(params);
    next.set('corridor', c);
    setParams(next, { replace: true });
  };

  const columns: Column<FxRate>[] = [
    {
      id: 'date', header: 'Business day', locked: true, sortable: true, width: '150px',
      sortValue: (r) => r.businessDate,
      render: (r) => (
        <div className="flex items-center gap-2">
          <span
            className={clsx(
              'font-medium',
              highlightDate === r.businessDate ? 'text-brand-800' : 'text-slate-800',
              r.supersededById && 'line-through text-slate-400',
            )}
          >
            {formatBusinessDate(r.businessDate)}
          </span>
          {!r.isBusinessDay && <Tag>non-business day</Tag>}
          {r.supersedesId && <Tag tone="amber">correction</Tag>}
        </div>
      ),
    },
    {
      id: 'rate', header: `Pi42 rate (₹ per ${meta.sendCurrency})`, numeric: true, sortable: true, width: '190px',
      sortValue: (r) => r.rate,
      render: (r) => (
        <span className={clsx('font-mono tabular-nums text-[13px]', r.supersededById ? 'text-slate-400 line-through' : 'text-slate-900 font-semibold')}>
          {formatAmount(r.rate, 'INR', 4)}
        </span>
      ),
    },
    {
      id: 'mid', header: 'Mid-market', numeric: true, sortable: true, width: '140px',
      sortValue: (r) => r.midMarketRate,
      render: (r) => (
        <span className="font-mono tabular-nums text-[13px] text-slate-500">
          {formatAmount(r.midMarketRate, 'INR', 4)}
        </span>
      ),
    },
    {
      id: 'spread', header: 'Spread', numeric: true, width: '90px',
      sortable: true, sortValue: (r) => spreadPercent(r.rate, r.midMarketRate),
      render: (r) => (
        <span className="font-mono tabular-nums text-[12px] text-slate-600">
          {formatSpread(r.rate, r.midMarketRate)}
        </span>
      ),
    },
    {
      id: 'published', header: 'Published', width: '170px',
      sortable: true, sortValue: (r) => r.publishedAt,
      render: (r) => (
        <span className="text-[12px] text-slate-500">{formatDateTime(r.publishedAt, state.timezoneMode)}</span>
      ),
    },
    {
      id: 'payouts', header: 'Payouts priced', numeric: true, width: '130px',
      render: (r) => {
        const count = state.payouts.filter(
          (p) => p.corridor === r.corridor && p.money.fxRateDate === r.businessDate,
        ).length;
        if (!count) return <span className="text-slate-300">—</span>;
        return (
          <Link
            to={`/console/payouts?corridor=${r.corridor}&from=${r.businessDate}&to=${r.businessDate}`}
            className="text-brand-700 hover:underline font-mono text-[13px] tabular-nums"
            onClick={(e) => e.stopPropagation()}
          >
            {count}
          </Link>
        );
      },
    },
    {
      id: 'note', header: 'Note', width: '260px',
      render: (r) => {
        if (r.supersessionNote) {
          return <span className="text-[11px] text-amber-800">{r.supersessionNote}</span>;
        }
        if (r.supersededById) {
          return <span className="text-[11px] text-slate-400">Superseded by a later correction.</span>;
        }
        if (r.carriedFrom) {
          return (
            <span className="text-[11px] text-slate-500">
              Carried from {formatBusinessDate(r.carriedFrom)} — markets closed.
            </span>
          );
        }
        return <span className="text-slate-300">—</span>;
      },
    },
  ];

  const exportArchive = () => {
    const header = ['business_date', 'corridor', 'pi42_rate', 'mid_market_rate', 'spread_pct', 'is_business_day', 'published_at', 'superseded'];
    const lines = archive.map((r) => [
      r.businessDate, r.corridor, r.rate, r.midMarketRate,
      spreadPercent(r.rate, r.midMarketRate).toFixed(4),
      r.isBusinessDay, r.publishedAt, r.supersededById ? 'yes' : 'no',
    ]);
    const csv = [header, ...lines].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pi42-fx-archive-${corridor}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const highlighted = highlightDate ? archive.find((r) => r.businessDate === highlightDate) : undefined;
  const pricedByHighlight = highlightDate
    ? applyFilters(state.payouts, { corridor: [corridor], dateFrom: highlightDate, dateTo: highlightDate })
    : [];

  return (
    <div className="p-4 md:p-6 max-w-[1500px] mx-auto">
      <PageHeader
        title="FX"
        description="One published rate per corridor per business day. Rates are immutable once published — a correction is a new entry, never an edit in place."
        action={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              {org.corridorsEnabled.map((c) => (
                <button
                  key={c}
                  onClick={() => setCorridorParam(c)}
                  className={clsx(
                    'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors',
                    corridor === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  {CORRIDORS[c].originFlag} {CORRIDORS[c].shortLabel}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm" onClick={exportArchive}>
              <Download size={14} /> Export archive
            </Button>
          </>
        }
      />

      {/* ── Deep link from a payout ────────────────────────────────────────── */}
      {highlighted && (
        <div className="mb-5">
          <InlineNotice
            tone="info"
            title={`Rate for ${formatBusinessDate(highlighted.businessDate)}`}
            action={
              <button
                onClick={() => { const n = new URLSearchParams(params); n.delete('date'); setParams(n); }}
                className="text-xs font-semibold underline whitespace-nowrap"
              >
                Clear
              </button>
            }
          >
            ₹{formatAmount(highlighted.rate, 'INR', 4)} per {meta.sendCurrency}, published{' '}
            {formatDateTime(highlighted.publishedAt, state.timezoneMode)} by {highlighted.publishedBy}.{' '}
            {pricedByHighlight.length > 0 && (
              <Link
                to={`/console/payouts?corridor=${corridor}&from=${highlighted.businessDate}&to=${highlighted.businessDate}`}
                className="font-semibold underline"
              >
                {pricedByHighlight.length} payout{pricedByHighlight.length === 1 ? '' : 's'} priced at this rate
              </Link>
            )}
          </InlineNotice>
        </div>
      )}

      {/* ── Today's rate ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <Card className="lg:col-span-1">
          <SectionHeader title="Today's rate" />
          {today ? (
            <>
              <p className="text-3xl font-bold text-slate-900 tabular-nums">
                ₹{formatAmount(today.rate, 'INR', 4)}
              </p>
              <p className="text-sm text-slate-500 mt-1">per 1 {meta.sendCurrency}</p>

              <dl className="mt-4 pt-4 border-t border-slate-100 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Business day</dt>
                  <dd className="font-medium text-slate-800">{formatBusinessDate(today.businessDate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Set at</dt>
                  <dd className="font-medium text-slate-800">{formatDateTime(today.publishedAt, state.timezoneMode)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 inline-flex items-center gap-1"><Clock size={12} /> Cut-off</dt>
                  <dd className="font-medium text-slate-800">{cutOffLabel(corridor)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Mid-market</dt>
                  <dd className="font-mono text-slate-800">₹{formatAmount(today.midMarketRate, 'INR', 4)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Our spread</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {formatSpread(today.rate, today.midMarketRate)}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
                Partners compare our rate to the mid-market rate on Google. We show both for the same date and state
                the spread, so the question is answered before it is asked.
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-400">No rate published for this corridor today.</p>
          )}
        </Card>

        {/* ── Chart ────────────────────────────────────────────────────────── */}
        <Card className="lg:col-span-2">
          <SectionHeader
            title="Rate history"
            description="Our published rate against the mid-market reference."
            action={
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                {([30, 90, 365] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    className={clsx(
                      'px-2.5 py-1 text-xs font-semibold rounded-md transition-colors',
                      range === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                    )}
                  >
                    {r === 365 ? '1y' : `${r}d`}
                  </button>
                ))}
              </div>
            }
          />
          <div className="h-[240px] -ml-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fxFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  minTickGap={40}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tickFormatter={(v: number) => v.toFixed(2)}
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                  formatter={(v: number, name: string) => [
                    `₹${formatAmount(v, 'INR', 4)}`,
                    name === 'rate' ? 'Pi42 rate' : 'Mid-market',
                  ]}
                  labelFormatter={(d: string) => formatBusinessDate(d)}
                />
                <Area type="monotone" dataKey="rate" stroke="#0D9488" strokeWidth={2} fill="url(#fxFill)" />
                <Line type="monotone" dataKey="mid" stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 4" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-600 rounded" /> Pi42 published rate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400" /> Mid-market reference
            </span>
          </div>
        </Card>
      </div>

      {/* ── Immutability note ───────────────────────────────────────────────── */}
      <div className="mb-5">
        <InlineNotice tone="info" title="How this archive behaves">
          Every published rate is retained permanently, one row per corridor per business day. Non-business days are
          shown explicitly with the rate that applied rather than omitted. A rate is never edited in place — if
          treasury corrects one, the correction is published as a new row carrying a supersession note, and the
          original stays visible with a strikethrough. This is what makes the archive defensible to your auditor
          months later.
        </InlineNotice>
      </div>

      {/* ── Archive ─────────────────────────────────────────────────────────── */}
      <DataTable
        tableId="fx-archive"
        columns={columns}
        rows={archive}
        rowKey={(r) => r.id}
        pageSize={20}
        toolbar={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by date, e.g. 2026-03-14"
                aria-label="Search the rate archive by date"
                className="w-64 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <span className="text-xs text-slate-400 inline-flex items-center gap-1.5">
              <Lock size={11} /> Immutable · {archive.length.toLocaleString('en-IN')} entries
            </span>
          </div>
        }
        empty={
          <EmptyState
            icon={<History size={20} />}
            title="No rates match that date"
            body="Try a partial date such as 2026-03 to see a whole month, or clear the search to see the full archive."
            actionLabel="Clear search"
            onAction={() => setSearch('')}
          />
        }
      />

      {/* ── Fee schedule ────────────────────────────────────────────────────── */}
      <Card className="mt-5">
        <SectionHeader title="Your fee schedule" description="Stated plainly, so there is nothing to reconcile against later." />
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500 mb-1">Tier</p>
            <p className="text-sm font-bold text-slate-900 capitalize">{org.tier}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Per-payout fee</p>
            <p className="text-sm font-bold text-slate-900">{org.feeSchedule.tierLabel}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">FX spread</p>
            <p className="text-sm font-bold text-slate-900">
              {today ? formatSpread(today.rate, today.midMarketRate) : '—'} against mid-market
            </p>
          </div>
          <div className="ml-auto">
            <CopyButton value={org.feeSchedule.tierLabel} label="Copy fee terms" small />
          </div>
        </div>
        <p className="text-[11px] text-slate-400 mt-4 inline-flex items-center gap-1.5">
          <ShieldCheck size={12} />
          Because the rate is fixed for the business day, the figure your approver signs off on is the figure that
          executes — provided the batch runs before the cut-off.
        </p>
      </Card>

      <p className="text-[11px] text-slate-400 mt-4 inline-flex items-start gap-1.5 max-w-2xl">
        <Info size={12} className="mt-0.5 flex-shrink-0" />
        We own the INR payout leg, which is why we can publish a firm daily rate your finance team can reconcile
        against months later. Certainty and auditability, not intraday pricing.
      </p>
    </div>
  );
}
