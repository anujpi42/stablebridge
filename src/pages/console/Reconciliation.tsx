import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { CheckCircle2, Download, Link2, Scale, Sparkles } from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, EmptyState, InlineNotice, Money, PageHeader, SectionHeader, Tabs, Tag,
} from '../../components/ui';
import { CORRIDORS, type ReconItem, type SettlementBatch } from '../../types';
import { formatAmount } from '../../lib/money';
import { formatDateTime } from '../../lib/time';

/** PRD §6.12 — built for Rahul at month end. */
export default function Reconciliation() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<'batches' | 'unmatched' | 'fees'>('batches');
  const [selected, setSelected] = React.useState<string | null>(null);

  const unmatched = state.reconItems.filter((i) => i.status === 'unmatched');

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Reconciliation"
        description="Settlement batches, what did not match, and whether we charged you what we contracted."
        action={<Button variant="secondary" size="sm"><Download size={14} /> Download reconciliation pack</Button>}
      />

      <Tabs
        tabs={[
          { id: 'batches' as const, label: 'Settlement batches', count: state.settlements.length },
          { id: 'unmatched' as const, label: 'Unmatched items', count: unmatched.length },
          { id: 'fees' as const, label: 'Fee reconciliation' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'batches' && (
        <div className="space-y-4">
          {state.settlements.map((s) => (
            <SettlementCard
              key={s.id}
              settlement={s}
              expanded={selected === s.id}
              onToggle={() => setSelected(selected === s.id ? null : s.id)}
            />
          ))}
        </div>
      )}

      {tab === 'unmatched' && <UnmatchedTab />}
      {tab === 'fees' && <FeesTab />}
    </div>
  );
}

function SettlementCard({
  settlement, expanded, onToggle,
}: { settlement: SettlementBatch; expanded: boolean; onToggle: () => void }) {
  const { state } = useApp();
  const items = state.reconItems.filter((i) => i.settlementBatchId === settlement.id);
  const variance = settlement.actualAmount - settlement.expectedAmount;

  return (
    <Card>
      <button onClick={onToggle} className="w-full text-left">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <h3 className="text-base font-bold text-slate-900">{settlement.period}</h3>
              <Tag>{CORRIDORS[settlement.corridor].shortLabel}</Tag>
              <span
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize',
                  settlement.status === 'balanced' || settlement.status === 'closed'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : settlement.status === 'discrepancy'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200',
                )}
              >
                {settlement.status}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Settled {formatDateTime(settlement.settledAt, state.timezoneMode)} ·{' '}
              {settlement.matchedCount} matched
              {settlement.unmatchedCount > 0 && (
                <span className="text-amber-700 font-semibold"> · {settlement.unmatchedCount} unmatched</span>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 text-right">
            <div>
              <p className="text-[11px] text-slate-500 mb-0.5">Expected</p>
              <p className="text-sm font-mono tabular-nums font-semibold text-slate-800">
                {formatAmount(settlement.expectedAmount, settlement.currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 mb-0.5">Actual</p>
              <p className="text-sm font-mono tabular-nums font-semibold text-slate-800">
                {formatAmount(settlement.actualAmount, settlement.currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 mb-0.5">Variance</p>
              <p
                className={clsx(
                  'text-sm font-mono tabular-nums font-bold',
                  variance === 0 ? 'text-emerald-700' : 'text-amber-700',
                )}
              >
                {variance > 0 ? '+' : ''}{formatAmount(variance, settlement.currency)}
              </p>
            </div>
          </div>
        </div>
      </button>

      {expanded && items.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs font-bold text-slate-700 mb-3">Items in this batch</p>
          <ul className="space-y-2">
            {items.map((i) => <ReconItemRow key={i.id} item={i} />)}
          </ul>
        </div>
      )}
    </Card>
  );
}

function UnmatchedTab() {
  const { state } = useApp();
  const unmatched = state.reconItems.filter((i) => i.status !== 'matched');

  if (unmatched.length === 0) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={20} />}
        title="Everything reconciles"
        body="Every inbound credit is matched to a payout and every payout to a credit. Nothing needs your attention."
      />
    );
  }

  return (
    <div className="space-y-4">
      <InlineNotice tone="info" title="Why items land here">
        Push collection removes return risk, but it does introduce reconciliation cases: a virtual account funded
        with an unexpected amount, a credit that quotes no reference, or a payout created but never funded. Each
        one needs a decision.
      </InlineNotice>

      <ul className="space-y-3">
        {unmatched.map((i) => <ReconItemRow key={i.id} item={i} detailed />)}
      </ul>
    </div>
  );
}

function ReconItemRow({ item, detailed }: { item: ReconItem; detailed?: boolean }) {
  const { state, dispatch } = useApp();
  const delta = item.actual - item.expected;

  return (
    <li className={clsx('rounded-xl border p-4', detailed ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50/50')}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Tag tone={item.kind === 'fee' ? 'amber' : 'slate'}>{item.kind}</Tag>
            <span className="font-mono text-[12px] text-slate-600">{item.reference}</span>
            {item.status === 'manually_matched' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <CheckCircle2 size={10} /> manually matched
              </span>
            )}
          </div>
          <p className="text-sm text-slate-800">{item.description}</p>

          {item.suggestedMatchLabel && item.status === 'unmatched' && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2">
              <Sparkles size={13} className="text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-blue-900">Suggested match</p>
                <p className="text-xs text-blue-800">{item.suggestedMatchLabel}</p>
              </div>
            </div>
          )}

          {item.matchedBy && (
            <p className="text-[11px] text-slate-400 mt-1.5">
              Matched by {item.matchedBy} · {formatDateTime(item.matchedAt!, state.timezoneMode)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-6">
          <div className="grid grid-cols-3 gap-5 text-right">
            <div>
              <p className="text-[10px] text-slate-500 mb-0.5">Expected</p>
              <Money amount={item.expected} currency={item.currency} showCode={false} />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 mb-0.5">Actual</p>
              <Money amount={item.actual} currency={item.currency} showCode={false} />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 mb-0.5">Delta</p>
              <span
                className={clsx(
                  'font-mono text-[13px] tabular-nums font-semibold',
                  delta === 0 ? 'text-slate-500' : delta > 0 ? 'text-blue-700' : 'text-amber-700',
                )}
              >
                {delta > 0 ? '+' : ''}{formatAmount(delta, item.currency)}
              </span>
            </div>
          </div>

          {item.status === 'unmatched' && item.suggestedMatchId && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                dispatch({ type: 'MATCH_RECON_ITEM', id: item.id, by: state.currentUserEmail });
                dispatch({
                  type: 'ADD_AUDIT',
                  entry: auditEntry(
                    state, 'recon.manually_matched', 'payout', 'recon_item', item.id,
                    `Manually matched ${item.reference} to ${item.suggestedMatchId}`,
                    { status: 'unmatched' }, { status: 'manually_matched' },
                  ),
                });
              }}
            >
              <Link2 size={12} /> Match
            </Button>
          )}
        </div>
      </div>

      {item.payoutId && (
        <Link
          to={`/console/payouts/${item.payoutId}`}
          className="mt-2 inline-block text-[11px] font-semibold text-brand-700 hover:text-brand-900"
        >
          View payout →
        </Link>
      )}
    </li>
  );
}

function FeesTab() {
  const { state } = useApp();

  if (state.feeRecon.length === 0) {
    return (
      <EmptyState
        icon={<Scale size={20} />}
        title="No fee data yet"
        body="Once you have a full settlement period, this compares what we charged against what your contract says."
      />
    );
  }

  const totalVariance = state.feeRecon.reduce((s, l) => s + l.variance, 0);

  return (
    <div className="space-y-4">
      <Card padded={false}>
        <div className="px-5 pt-5">
          <SectionHeader
            title="What we charged vs what we contracted"
            description="Any variance is ours to explain, not yours to chase."
          />
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-y border-slate-200">
            <tr>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Period</th>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Line</th>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Contracted rate</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Contracted</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Charged</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.feeRecon.map((l) => (
              <tr key={l.id}>
                <td className="px-5 py-3 text-slate-600 text-[13px]">{l.period}</td>
                <td className="px-5 py-3 text-slate-900">{l.description}</td>
                <td className="px-5 py-3 text-slate-600 text-[13px]">{l.contractedRate}</td>
                <td className="px-5 py-3 text-right"><Money amount={l.contractedAmount} currency={l.currency} showCode={false} /></td>
                <td className="px-5 py-3 text-right"><Money amount={l.chargedAmount} currency={l.currency} showCode={false} /></td>
                <td className="px-5 py-3 text-right">
                  <span
                    className={clsx(
                      'font-mono text-[13px] tabular-nums font-semibold',
                      l.variance === 0 ? 'text-emerald-700' : 'text-amber-700',
                    )}
                  >
                    {l.variance > 0 ? '+' : ''}{formatAmount(l.variance, l.currency)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 border-t border-slate-200">
            <tr>
              <td colSpan={5} className="px-5 py-3 text-right text-sm font-bold text-slate-900">Total variance</td>
              <td className="px-5 py-3 text-right">
                <span className={clsx('font-mono text-sm tabular-nums font-bold', totalVariance === 0 ? 'text-emerald-700' : 'text-amber-700')}>
                  {totalVariance > 0 ? '+' : ''}{formatAmount(totalVariance, 'USD')} USD
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </Card>

      {totalVariance !== 0 && (
        <InlineNotice tone="warning" title="There is a variance to resolve">
          We charged {formatAmount(Math.abs(totalVariance), 'USD')} USD more than your contracted schedule for the
          period. Raise it with your account manager and it will be credited on the next invoice.
        </InlineNotice>
      )}
    </div>
  );
}
