import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, EyeOff, Layers, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Card, CopyButton, EmptyState, KeyValue, PageHeader, PayoutStatusPill,
  SectionHeader, Tabs, Tag,
} from '../../components/ui';
import { INTERNAL_STAGE_LABELS, INTERNAL_STAGES, type ChainLeg } from '../../types/internal';
import { formatAmount } from '../../lib/money';
import { formatDateTime } from '../../lib/time';

/**
 * INTERNAL — Pi42 ops only.
 *
 * PRD G2: "Pi42 ops retain the full chain in an internal admin view for
 * investigation." This is that view, and it is the ONLY place in the app where
 * wallet addresses, tx hashes, tokens, networks and OTC fills are rendered.
 *
 * Nothing here is reachable from the partner Console. The route is gated on a
 * @pi42.com identity, and none of these components are imported by any file
 * under `src/pages/console/`.
 */
export default function ChainView() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<'legs' | 'custody' | 'otc'>('legs');

  const isOps = state.currentUserEmail.endsWith('@pi42.com');

  if (!isOps) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <EmptyState
          icon={<EyeOff size={20} />}
          title="Internal view"
          body="This screen is for Pi42 operations only. Partners never see the settlement chain — it is deliberately absent from every Console surface."
          actionLabel="Back to Console"
          actionHref="/console"
        />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-900">
      <div className="p-4 md:p-6 max-w-[1500px] mx-auto">
        <Link to="/console" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-4">
          <ArrowLeft size={15} /> Back to Console
        </Link>

        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 mb-6">
          <p className="text-sm font-bold text-amber-300 mb-0.5">Pi42 internal — settlement chain</p>
          <p className="text-xs text-amber-200/80">
            Everything below is invisible to partners and end users by design. The partner-facing
            <code className="mx-1 font-mono">processing</code> status collapses the four middle stages precisely so
            this layer does not leak. Never paste anything from this screen into a partner conversation.
          </p>
        </div>

        <div className="text-white">
          <PageHeader
            title="Chain view"
            description="Fiat in → USDT → US entity → India → OTC fill → INR out, per payout."
          />
        </div>

        <div className="[&_button]:!text-slate-400 [&_button[aria-selected=true]]:!text-white">
          <Tabs
            tabs={[
              { id: 'legs' as const, label: 'Payout legs', count: state.chainLegs.length },
              { id: 'custody' as const, label: 'Custody wallets', count: state.custodyWallets.length },
              { id: 'otc' as const, label: 'OTC fills', count: state.otcFills.length },
            ]}
            active={tab}
            onChange={setTab}
          />
        </div>

        {tab === 'legs' && <LegsTab />}
        {tab === 'custody' && <CustodyTab />}
        {tab === 'otc' && <OtcTab />}
      </div>
    </div>
  );
}

function LegsTab() {
  const { state } = useApp();
  const [selected, setSelected] = React.useState<string | null>(null);

  if (state.chainLegs.length === 0) {
    return (
      <div className="bg-white rounded-xl">
        <EmptyState icon={<Layers size={20} />} title="No settled legs" body="Legs appear once a payout is funded." />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.chainLegs.map((leg) => (
        <LegCard
          key={leg.payoutId}
          leg={leg}
          expanded={selected === leg.payoutId}
          onToggle={() => setSelected(selected === leg.payoutId ? null : leg.payoutId)}
        />
      ))}
    </div>
  );
}

function LegCard({ leg, expanded, onToggle }: { leg: ChainLeg; expanded: boolean; onToggle: () => void }) {
  const { state } = useApp();
  const payout = state.payouts.find((p) => p.id === leg.payoutId);
  const stageIndex = INTERNAL_STAGES.indexOf(leg.stage);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <button onClick={onToggle} className="w-full text-left px-5 py-4 hover:bg-slate-50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={`/console/payouts/${leg.payoutId}`}
              onClick={(e) => e.stopPropagation()}
              className="font-mono text-sm text-brand-700 hover:underline"
            >
              {leg.payoutId}
            </Link>
            {payout && <PayoutStatusPill status={payout.status} size="sm" />}
            <Tag tone="amber">{leg.token} · {leg.network}</Tag>
          </div>

          <div className="flex items-center gap-6 text-right">
            <div>
              <p className="text-[10px] text-slate-500">Fiat in</p>
              <p className="font-mono text-[13px] tabular-nums text-slate-800">
                {formatAmount(leg.fiatAmount, 'USD')}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Stable</p>
              <p className="font-mono text-[13px] tabular-nums text-slate-800">
                {leg.stableAmount.toFixed(2)} {leg.token}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">OTC fill</p>
              <p className="font-mono text-[13px] tabular-nums text-slate-800">
                ₹{formatAmount(leg.otcFillRate, 'INR', 4)}
              </p>
            </div>
            {payout && (
              <div>
                <p className="text-[10px] text-slate-500">Quoted</p>
                <p className="font-mono text-[13px] tabular-nums text-slate-500">
                  ₹{formatAmount(payout.money.fxRate, 'INR', 4)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Internal stage progression — the four stages `processing` hides. */}
        <div className="flex items-center gap-1 mt-3.5">
          {INTERNAL_STAGES.map((s, i) => (
            <div key={s} className="flex-1 min-w-0" title={INTERNAL_STAGE_LABELS[s]}>
              <div
                className={clsx(
                  'h-1.5 rounded-full',
                  i < stageIndex ? 'bg-emerald-500' : i === stageIndex ? 'bg-amber-500' : 'bg-slate-200',
                )}
              />
              <p className="text-[9px] text-slate-400 mt-1 truncate">{INTERNAL_STAGE_LABELS[s]}</p>
            </div>
          ))}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-1 border-t border-slate-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            <dl className="divide-y divide-slate-100">
              <KeyValue label="Virtual account">{leg.virtualAccountId}</KeyValue>
              <KeyValue label="Fiat-in reference">
                <span className="font-mono text-[13px]">{leg.fiatInReference}</span>
              </KeyValue>
              <KeyValue label="Fiat received">{formatDateTime(leg.fiatInAt, state.timezoneMode)}</KeyValue>
              <KeyValue label="On-ramp conversion rate">
                <span className="font-mono">{leg.onRampConversionRate}</span>
              </KeyValue>
              <KeyValue label="US entity wallet">
                <span className="font-mono text-[11px] break-all">{leg.usEntityWalletAddress}</span>
                <CopyButton value={leg.usEntityWalletAddress} small className="ml-2" />
              </KeyValue>
              <KeyValue label="US entity tx">
                <span className="font-mono text-[11px] break-all">{leg.usEntityTxHash}</span>
                <CopyButton value={leg.usEntityTxHash} small className="ml-2" />
              </KeyValue>
            </dl>

            <dl className="divide-y divide-slate-100">
              <KeyValue label="India entity wallet">
                <span className="font-mono text-[11px] break-all">{leg.indiaEntityWalletAddress}</span>
              </KeyValue>
              <KeyValue label="India transfer tx">
                <span className="font-mono text-[11px] break-all">{leg.indiaTransferTxHash}</span>
                <CopyButton value={leg.indiaTransferTxHash} small className="ml-2" />
              </KeyValue>
              <KeyValue label="Confirmations">{leg.transferConfirmations}</KeyValue>
              <KeyValue label="OTC fill">
                <span className="font-mono">{leg.otcFillId}</span> · {leg.otcCounterparty}
              </KeyValue>
              <KeyValue
                label="Fill vs quoted spread"
                hint="Positive means we filled better than the rate we published to the partner."
              >
                {payout && (
                  <span
                    className={clsx(
                      'font-mono font-semibold',
                      leg.otcFillRate >= payout.money.fxRate ? 'text-emerald-700' : 'text-red-700',
                    )}
                  >
                    {(((leg.otcFillRate - payout.money.fxRate) / payout.money.fxRate) * 100).toFixed(3)}%
                  </span>
                )}
              </KeyValue>
              <KeyValue label="Reconciliation ref">
                <span className="font-mono text-[13px]">{leg.reconciliationRef}</span>
              </KeyValue>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

function CustodyTab() {
  const { state } = useApp();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {state.custodyWallets.map((w) => (
        <Card key={w.id}>
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet size={16} className="text-slate-400" /> {w.label}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {w.custodian} · {w.entity === 'pi42_us' ? 'Pi42 US entity' : 'Pi42 India entity'}
              </p>
            </div>
            <Tag tone="amber">{w.token} · {w.network}</Tag>
          </div>

          <p className="text-2xl font-bold text-slate-900 tabular-nums mb-3">
            {formatAmount(w.balance, 'USD')} <span className="text-sm text-slate-500 font-sans">{w.token}</span>
          </p>

          <dl className="divide-y divide-slate-100">
            <KeyValue label="Address">
              <span className="font-mono text-[11px] break-all">{w.address}</span>
              <CopyButton value={w.address} small className="ml-2" />
            </KeyValue>
            <KeyValue label="Last activity">{formatDateTime(w.lastActivityAt, state.timezoneMode)}</KeyValue>
          </dl>
        </Card>
      ))}
    </div>
  );
}

function OtcTab() {
  const { state } = useApp();

  return (
    <Card padded={false}>
      <div className="px-5 pt-5">
        <SectionHeader
          title="OTC fills"
          description="Our realised fill against the rate we published. This is the desk's spread, and it never leaves this screen."
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-y border-slate-200">
            <tr>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Fill ID</th>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Filled</th>
              <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Counterparty</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Stable</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Fill rate</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Published</th>
              <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Desk margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.otcFills.map((f) => {
              const margin = ((f.fillRate - f.publishedRate) / f.publishedRate) * 100;
              return (
                <tr key={f.id}>
                  <td className="px-5 py-3 font-mono text-[12px] text-slate-700">{f.id}</td>
                  <td className="px-5 py-3 text-[12px] text-slate-600">{formatDateTime(f.filledAt, state.timezoneMode)}</td>
                  <td className="px-5 py-3 text-[13px] text-slate-700">{f.counterparty}</td>
                  <td className="px-5 py-3 text-right font-mono text-[13px] tabular-nums">
                    {f.stableAmount.toFixed(2)} {f.token}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13px] tabular-nums">
                    ₹{formatAmount(f.fillRate, 'INR', 4)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13px] tabular-nums text-slate-500">
                    ₹{formatAmount(f.publishedRate, 'INR', 4)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={clsx('font-mono text-[13px] tabular-nums font-semibold', margin >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                      {margin >= 0 ? '+' : ''}{margin.toFixed(3)}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
