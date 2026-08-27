import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Building, Download, Info, Landmark, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Column, DataTable } from '../../components/DataTable';
import {
  Card, CopyButton, EmptyState, InlineNotice, Money, PageHeader, SectionHeader, Tabs,
} from '../../components/ui';
import { CORRIDORS, type Balance, type StatementEntry, type VirtualAccount } from '../../types';
import { formatAmount } from '../../lib/money';
import { formatDateTime } from '../../lib/time';

export default function Balances() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<'balances' | 'funding' | 'statement'>('balances');

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Balances & treasury"
        description="What you hold, what is committed, and how much you can actually send right now."
      />

      <Tabs
        tabs={[
          { id: 'balances' as const, label: 'Balances' },
          { id: 'funding' as const, label: 'Funding instructions' },
          { id: 'statement' as const, label: 'Statement', count: state.statement.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'balances' && <BalancesTab />}
      {tab === 'funding' && <FundingTab />}
      {tab === 'statement' && <StatementTab />}
    </div>
  );
}

function BalancesTab() {
  const { state } = useApp();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.balances.map((b) => <BalanceCard key={b.currency} balance={b} />)}
      </div>

      <InlineNotice tone="info" title="How “sendable now” is calculated">
        Available balance minus anything reserved against pending instructions. In-flight value is money already
        committed to payouts that have not yet settled — it has left your available balance but not yet reached a
        beneficiary. Pending is inbound funding we have seen but not yet confirmed.
      </InlineNotice>
    </div>
  );
}

function BalanceCard({ balance }: { balance: Balance }) {
  const { state } = useApp();
  const corridor = balance.corridor ? CORRIDORS[balance.corridor] : null;
  const sendable = Math.max(0, balance.available - balance.reserved);

  const threshold = balance.inFlight * 2;
  const low = balance.available < threshold;

  const inFlightPayouts = state.payouts.filter(
    (p) => p.corridor === balance.corridor && !['paid', 'failed', 'cancelled', 'refunded', 'returned'].includes(p.status),
  );

  return (
    <Card>
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {corridor && <span className="text-lg">{corridor.originFlag}</span>}
            <h3 className="text-base font-bold text-slate-900">{balance.currency}</h3>
          </div>
          {corridor && <p className="text-xs text-slate-500">{corridor.label}</p>}
        </div>
        <Wallet size={18} className="text-slate-300" />
      </div>

      <div className="mb-4">
        <p className="text-xs text-slate-500 mb-1">Sendable right now</p>
        <p className={clsx('text-3xl font-bold tabular-nums', low ? 'text-amber-700' : 'text-slate-900')}>
          {formatAmount(sendable, balance.currency)}
          <span className="text-base text-slate-500 ml-1.5 font-sans font-semibold">{balance.currency}</span>
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-4 border-t border-slate-100 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-500">Available</dt>
          <dd className="font-mono tabular-nums text-slate-800">{formatAmount(balance.available, balance.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Pending</dt>
          <dd className="font-mono tabular-nums text-slate-800">{formatAmount(balance.pending, balance.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Reserved</dt>
          <dd className="font-mono tabular-nums text-slate-800">{formatAmount(balance.reserved, balance.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">In flight</dt>
          <dd className="font-mono tabular-nums text-slate-800">{formatAmount(balance.inFlight, balance.currency)}</dd>
        </div>
      </dl>

      {inFlightPayouts.length > 0 && (
        <Link
          to={`/console/payouts?corridor=${balance.corridor}`}
          className="mt-4 block text-xs font-semibold text-brand-700 hover:text-brand-900"
        >
          {inFlightPayouts.length} payout{inFlightPayouts.length === 1 ? '' : 's'} in flight →
        </Link>
      )}

      {low && (
        <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5">
          <p className="text-xs font-semibold text-amber-900">Balance is running low</p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            Available is under twice your in-flight commitments. Fund the virtual account to avoid rejections.
          </p>
        </div>
      )}
    </Card>
  );
}

function FundingTab() {
  const { state } = useApp();

  if (state.virtualAccounts.length === 0) {
    return (
      <EmptyState
        icon={<Landmark size={20} />}
        title="No virtual accounts issued yet"
        body="Virtual accounts are issued per corridor once KYB is approved. Your senders push funds into these — we never pull from their accounts."
      />
    );
  }

  return (
    <div className="space-y-5">
      <InlineNotice tone="info" title="Collection is push-only">
        Your senders are issued a virtual account and push funds into it. We never initiate a pull against a
        consumer's account. That means there is no return-risk window and no provisional-credit state to model —
        funds are either received or they are not.
      </InlineNotice>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.virtualAccounts.map((va) => <VirtualAccountCard key={va.id} account={va} />)}
      </div>
    </div>
  );
}

function VirtualAccountCard({ account }: { account: VirtualAccount }) {
  const corridor = CORRIDORS[account.corridor];

  const fields: [string, string | undefined][] = [
    ['Account name', account.accountName],
    ['Account number', account.accountNumber],
    ['Routing number (ABA)', account.routingNumber],
    ['IBAN', account.iban],
    ['SWIFT / BIC', account.swift],
    ['Bank', account.bankName],
    ['Bank address', account.bankAddress],
    ['Reference to quote', account.reference],
  ];

  const allDetails = fields
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

  return (
    <Card>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span>{corridor.originFlag}</span> {account.currency} funding
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{corridor.label}</p>
        </div>
        <CopyButton value={allDetails} label="Copy all" small />
      </div>

      <dl className="divide-y divide-slate-100">
        {fields.map(([label, value]) =>
          value ? (
            <div key={label} className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-xs text-slate-500 flex-shrink-0 w-36">{label}</dt>
              <dd className="text-sm text-slate-900 text-right flex items-center gap-2 min-w-0">
                <span className={clsx('truncate', label !== 'Bank address' && label !== 'Account name' && label !== 'Bank' && 'font-mono text-[13px]')}>
                  {value}
                </span>
                <CopyButton value={value} small />
              </dd>
            </div>
          ) : null,
        )}
      </dl>

      <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3">
        <p className="text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
          <Info size={12} /> Always quote the reference
        </p>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          An inbound credit without <span className="font-mono">{account.reference}</span> lands in
          reconciliation as an unmatched item and delays the payout it was meant to fund.
        </p>
      </div>
    </Card>
  );
}

function StatementTab() {
  const { state } = useApp();

  const columns: Column<StatementEntry>[] = [
    {
      id: 'at', header: 'Date', locked: true, sortable: true, width: '180px',
      sortValue: (e) => e.at,
      render: (e) => <span className="text-[12px] text-slate-600">{formatDateTime(e.at, state.timezoneMode)}</span>,
    },
    {
      id: 'description', header: 'Description', locked: true,
      render: (e) => (
        <div className="min-w-0">
          <p className="text-slate-900 truncate">{e.description}</p>
          {e.payoutId && (
            <Link
              to={`/console/payouts/${e.payoutId}`}
              onClick={(ev) => ev.stopPropagation()}
              className="text-[11px] font-mono text-brand-700 hover:underline"
            >
              {e.payoutId}
            </Link>
          )}
        </div>
      ),
    },
    {
      id: 'reference', header: 'Reference', width: '170px',
      render: (e) => <span className="font-mono text-[11px] text-slate-500">{e.reference}</span>,
    },
    {
      id: 'credit', header: 'Credit', numeric: true, width: '130px',
      render: (e) =>
        e.direction === 'credit'
          ? <Money amount={e.amount} currency={e.currency} showCode={false} className="text-emerald-700" />
          : <span className="text-slate-300">—</span>,
    },
    {
      id: 'debit', header: 'Debit', numeric: true, width: '130px',
      render: (e) =>
        e.direction === 'debit'
          ? <Money amount={e.amount} currency={e.currency} showCode={false} className="text-slate-700" />
          : <span className="text-slate-300">—</span>,
    },
    {
      id: 'balance', header: 'Running balance', numeric: true, width: '160px',
      render: (e) => (
        <span className="font-mono text-[13px] tabular-nums font-semibold text-slate-900">
          {formatAmount(e.runningBalance, e.currency)}
          <span className="ml-1 text-[10px] text-slate-400 font-sans">{e.currency}</span>
        </span>
      ),
    },
  ];

  const exportStatement = () => {
    const header = ['date', 'description', 'reference', 'direction', 'amount', 'currency', 'running_balance', 'payout_id'];
    const lines = state.statement.map((e) => [
      e.at, e.description, e.reference, e.direction, e.amount, e.currency, e.runningBalance, e.payoutId ?? '',
    ]);
    const csv = [header, ...lines].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pi42-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DataTable
      tableId="statement"
      columns={columns}
      rows={state.statement}
      rowKey={(e) => e.id}
      pageSize={25}
      toolbar={
        <div className="flex items-center justify-between w-full">
          <p className="text-xs text-slate-500">
            Every credit and debit with a running balance, newest first.
          </p>
          <button
            onClick={exportStatement}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600"
          >
            <Download size={13} /> Export
          </button>
        </div>
      }
      empty={
        <EmptyState
          icon={<Building size={20} />}
          title="No statement entries yet"
          body="Once you fund a virtual account and create your first payout, every movement appears here with a running balance."
        />
      }
    />
  );
}
