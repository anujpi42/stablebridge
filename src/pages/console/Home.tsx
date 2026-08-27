import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowRight, CheckCircle2, ChevronRight, Info, Plus, TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, EmptyState, Money, PageHeader, PayoutStatusPill, SectionHeader } from '../../components/ui';
import { CORRIDORS, PAYOUT_FLOW, type Corridor, type PayoutStatus } from '../../types';
import { PAYOUT_STATUS } from '../../lib/status';
import { formatMoneyShort, formatAmount, formatSpread, formatBusinessDate } from '../../lib/money';
import { todaysRate } from '../../lib/fx';
import { cutOffLabel, effectiveBusinessDay, relativeTime, formatDateTime } from '../../lib/time';

export default function Home() {
  const { state, alerts } = useApp();
  const navigate = useNavigate();
  const org = state.organisation!;

  const [corridor, setCorridor] = React.useState<Corridor>('US_IN');

  // ── Empty state: a guided checklist, not a blank dashboard (PRD §6.2) ──────
  if (state.payouts.length === 0) {
    return <GuidedChecklist />;
  }

  const funnel = PAYOUT_FLOW.map((status) => ({
    status,
    count: state.payouts.filter((p) => p.status === status).length,
  }));

  const settledToday = state.payouts.filter(
    (p) => p.status === 'paid' && Date.now() - new Date(p.updatedAt).getTime() < 86_400_000,
  );

  const rate = todaysRate(state.fxArchive, corridor);
  const holiday = effectiveBusinessDay(new Date(), corridor);
  const recent = state.payouts.slice(0, 10);

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title={`Good ${greeting()}, ${org.displayName}`}
        description="Is anything broken, and where is my money?"
        action={
          <Link to="/console/payouts/new" className="btn-primary text-sm py-2 px-4 inline-flex items-center gap-2">
            <Plus size={15} /> New payout
          </Link>
        }
      />

      {/* ── Alert strip. Each alert links to the screen that resolves it. ───── */}
      {alerts.length > 0 && (
        <div className="mb-6 space-y-2">
          {alerts.map((a) => (
            <Link
              key={a.id}
              to={a.href}
              className={clsx(
                'flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors group',
                a.severity === 'critical'
                  ? 'bg-red-50 border-red-200 hover:bg-red-100/70'
                  : a.severity === 'warning'
                  ? 'bg-amber-50 border-amber-200 hover:bg-amber-100/70'
                  : 'bg-blue-50 border-blue-200 hover:bg-blue-100/70',
              )}
            >
              <span
                className={clsx(
                  'flex-shrink-0',
                  a.severity === 'critical' ? 'text-red-600' : a.severity === 'warning' ? 'text-amber-600' : 'text-blue-600',
                )}
              >
                {a.severity === 'info' ? <Info size={17} /> : <AlertTriangle size={17} />}
              </span>
              <div className="flex-1 min-w-0">
                <p
                  className={clsx(
                    'text-sm font-semibold',
                    a.severity === 'critical' ? 'text-red-900' : a.severity === 'warning' ? 'text-amber-900' : 'text-blue-900',
                  )}
                >
                  {a.title}
                </p>
                <p
                  className={clsx(
                    'text-xs mt-0.5',
                    a.severity === 'critical' ? 'text-red-700' : a.severity === 'warning' ? 'text-amber-800' : 'text-blue-800',
                  )}
                >
                  {a.detail}
                </p>
              </div>
              <span
                className={clsx(
                  'flex-shrink-0 text-xs font-semibold inline-flex items-center gap-1',
                  a.severity === 'critical' ? 'text-red-700' : a.severity === 'warning' ? 'text-amber-800' : 'text-blue-800',
                )}
              >
                {a.actionLabel}
                <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* ── Balance cards: available, in-flight, settled today, per currency ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {state.balances.map((b) => (
          <Card key={b.currency}>
            <div className="flex items-start justify-between mb-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {b.currency} available
              </p>
              <span className="text-base">{CORRIDORS[b.corridor!].originFlag}</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatMoneyShort(b.available, b.currency)}
            </p>
            <dl className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">In flight</dt>
                <dd className="tabular-nums font-mono text-slate-700">{formatAmount(b.inFlight, b.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Pending</dt>
                <dd className="tabular-nums font-mono text-slate-700">{formatAmount(b.pending, b.currency)}</dd>
              </div>
              {/* PRD §6.9 — what can I actually send right now. */}
              <div className="flex justify-between pt-1 border-t border-slate-100">
                <dt className="text-slate-600 font-semibold">Sendable now</dt>
                <dd className="tabular-nums font-mono font-semibold text-emerald-700">
                  {formatAmount(Math.max(0, b.available - b.reserved), b.currency)}
                </dd>
              </div>
            </dl>
          </Card>
        ))}

        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Settled today</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            ₹{formatAmount(settledToday.reduce((s, p) => s + p.money.netInr, 0), 'INR', 0)}
          </p>
          <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            {settledToday.length} payout{settledToday.length === 1 ? '' : 's'} credited to beneficiaries
          </p>
        </Card>

        {/* ── Today's rate: value, date it belongs to, and the cut-off ─────── */}
        <Card>
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Today's rate</p>
            <select
              value={corridor}
              onChange={(e) => setCorridor(e.target.value as Corridor)}
              className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-500"
              aria-label="Corridor"
            >
              {org.corridorsEnabled.map((c) => (
                <option key={c} value={c}>{CORRIDORS[c].shortLabel}</option>
              ))}
            </select>
          </div>
          {rate ? (
            <>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                ₹{formatAmount(rate.rate, 'INR', 4)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                per 1 {CORRIDORS[corridor].sendCurrency} · {formatBusinessDate(rate.businessDate)}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Mid-market</span>
                  <span className="tabular-nums font-mono text-slate-700">
                    ₹{formatAmount(rate.midMarketRate, 'INR', 4)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Spread</span>
                  <span className="tabular-nums font-mono text-slate-700">
                    {formatSpread(rate.rate, rate.midMarketRate)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 pt-1">
                  {holiday.isBusinessDay
                    ? `Applies until ${cutOffLabel(corridor)}.`
                    : `Today is ${holiday.reason}. The rate from ${formatBusinessDate(holiday.effectiveDate)} applies.`}
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-400 mt-2">No rate published yet for this corridor.</p>
          )}
        </Card>
      </div>

      {/* ── In-flight funnel. Clicking a stage filters the payouts table. ──── */}
      <Card className="mb-6">
        <SectionHeader
          title="In flight"
          description="Counts at each customer-visible stage. Click any stage to filter the payouts table."
        />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {funnel.map(({ status, count }, i) => (
            <button
              key={status}
              onClick={() => navigate(`/console/payouts?status=${status}`)}
              className={clsx(
                'relative text-left rounded-xl border px-3.5 py-3 transition-all group',
                count > 0
                  ? 'border-slate-200 bg-white hover:border-brand-400 hover:shadow-card-hover'
                  : 'border-slate-100 bg-slate-50/60',
              )}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-[10px] text-slate-400" aria-hidden>{PAYOUT_STATUS[status].glyph}</span>
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide truncate">
                  {PAYOUT_STATUS[status].label}
                </span>
              </div>
              <p className={clsx('text-2xl font-bold tabular-nums', count > 0 ? 'text-slate-900' : 'text-slate-300')}>
                {count}
              </p>
              {i < funnel.length - 1 && (
                <ChevronRight
                  size={14}
                  className="hidden md:block absolute -right-[9px] top-1/2 -translate-y-1/2 text-slate-300 z-10"
                />
              )}
            </button>
          ))}
        </div>
      </Card>

      {/* ── Recent activity ─────────────────────────────────────────────────── */}
      <Card padded={false}>
        <div className="px-5 pt-5">
          <SectionHeader
            title="Recent activity"
            description="The last 10 payouts across every corridor."
            action={
              <Link to="/console/payouts" className="text-xs font-semibold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1">
                View all <ArrowRight size={12} />
              </Link>
            }
          />
        </div>
        <div className="divide-y divide-slate-100">
          {recent.map((p) => (
            <Link
              key={p.id}
              to={`/console/payouts/${p.id}`}
              className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] text-slate-500">{p.id}</span>
                  <span className="text-[11px] text-slate-400">{CORRIDORS[p.corridor].shortLabel}</span>
                </div>
                <p className="text-sm text-slate-900 truncate mt-0.5">
                  {p.senderName} <span className="text-slate-400">→</span> {p.beneficiaryName}
                </p>
              </div>
              <div className="text-right hidden sm:block">
                <Money amount={p.money.sendAmount} currency={p.money.sendCurrency} />
                <p className="text-[11px] text-slate-400 mt-0.5">
                  → <span className="font-mono">₹{formatAmount(p.money.netInr, 'INR')}</span>
                </p>
              </div>
              <div className="w-32 flex-shrink-0 flex justify-end">
                <PayoutStatusPill status={p.status} size="sm" />
              </div>
              <span
                className="text-[11px] text-slate-400 w-20 text-right hidden md:block"
                title={formatDateTime(p.createdAt, state.timezoneMode)}
              >
                {relativeTime(p.createdAt)}
              </span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

/** PRD §6.2 — "Empty state for a new partner is a guided checklist." */
function GuidedChecklist() {
  const { state } = useApp();
  const org = state.organisation!;

  const steps = [
    {
      label: 'Sandbox keys issued',
      body: 'Your test keys are live. Start integrating immediately.',
      done: state.apiKeys.some((k) => k.environment === 'sandbox'),
      href: '/console/developers',
      cta: 'View keys',
    },
    {
      label: 'Add your first beneficiary',
      body: 'IFSC lookup fills the bank and branch, then penny-drop confirms the account.',
      done: state.beneficiaries.length > 0,
      href: '/console/beneficiaries',
      cta: 'Add beneficiary',
    },
    {
      label: 'Create a sandbox payout',
      body: 'Run one of each type you intend to use — it is part of the production go-live gate.',
      done: state.payouts.length > 0,
      href: '/console/payouts/new',
      cta: 'New payout',
    },
    {
      label: 'Complete KYB',
      body: 'Runs in parallel. Production keys are issued when it is approved.',
      done: org.kybStatus === 'approved',
      href: '/console/settings',
      cta: 'Continue KYB',
    },
  ];

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <PageHeader
        title={`Welcome, ${org.displayName}`}
        description="Four steps to your first live payout. Sandbox works right now — KYB runs in the background."
      />
      <Card padded={false}>
        <ul className="divide-y divide-slate-100">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-start gap-4 px-5 py-4">
              <div
                className={clsx(
                  'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold',
                  s.done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500',
                )}
              >
                {s.done ? <CheckCircle2 size={15} /> : i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className={clsx('text-sm font-semibold', s.done ? 'text-slate-500 line-through' : 'text-slate-900')}>
                  {s.label}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{s.body}</p>
              </div>
              {!s.done && (
                <Link to={s.href} className="btn-secondary text-xs py-1.5 px-3 flex-shrink-0">
                  {s.cta}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-4">
        <EmptyState
          icon={<TrendingUp size={20} />}
          title="No payouts yet"
          body="Once you create your first payout, this screen becomes your command centre — balances, alerts, the in-flight funnel and today's published rate."
          actionLabel="Create your first payout"
          actionHref="/console/payouts/new"
        />
      </div>
    </div>
  );
}

export type { PayoutStatus };
