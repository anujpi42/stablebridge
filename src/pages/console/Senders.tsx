import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Download, Eye, FileText, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import { Column, DataTable } from '../../components/DataTable';
import {
  Button, Card, Drawer, EmptyState, InlineNotice, KeyValue, MaskedValue, Money,
  PageHeader, PayoutStatusPill, KycStatusPill, SectionHeader, Tag,
} from '../../components/ui';
import { CORRIDORS, type KycStatus, type Sender } from '../../types';
import { KYC_STATUS } from '../../lib/status';
import { formatAmount } from '../../lib/money';
import { formatDateTime, relativeTime } from '../../lib/time';

/**
 * PRD §6.8 — end users or sending entities with KYC status. Identity data is
 * masked by default and revealed with an explicit action that is logged.
 */
export default function Senders() {
  const { state, dispatch } = useApp();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = React.useState('');
  const [kycFilter, setKycFilter] = React.useState<KycStatus | 'all'>('all');

  const selectedId = params.get('id');
  const selected = state.senders.find((s) => s.id === selectedId) ?? null;

  const rows = React.useMemo(() => {
    let base = state.senders;
    if (kycFilter !== 'all') base = base.filter((s) => s.kycStatus === kycFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      base = base.filter((s) =>
        `${s.name} ${s.email} ${s.partnerRef ?? ''}`.toLowerCase().includes(q),
      );
    }
    return base;
  }, [state.senders, search, kycFilter]);

  const columns: Column<Sender>[] = [
    {
      id: 'name', header: 'Sender', locked: true, sortable: true,
      sortValue: (s) => s.name,
      render: (s) => (
        <div className="min-w-0">
          <p className="font-medium text-slate-900 truncate">{s.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{s.email}</p>
        </div>
      ),
    },
    {
      id: 'corridor', header: 'Corridor', width: '110px',
      sortable: true, sortValue: (s) => s.corridor,
      render: (s) => (
        <span className="text-[12px] text-slate-600">
          {CORRIDORS[s.corridor].originFlag} {CORRIDORS[s.corridor].shortLabel}
        </span>
      ),
    },
    {
      id: 'entity', header: 'Type', width: '100px',
      sortable: true, sortValue: (s) => s.entityType,
      render: (s) => (
        <span className="text-[12px] text-slate-600 capitalize">{s.entityType}</span>
      ),
    },
    {
      id: 'kyc', header: 'KYC status', width: '150px',
      sortable: true, sortValue: (s) => s.kycStatus,
      render: (s) => <KycStatusPill status={s.kycStatus} />,
    },
    {
      id: 'path', header: 'KYC path', width: '140px',
      sortable: true, sortValue: (s) => s.kycPath,
      render: (s) => (
        <Tag tone={s.kycPath === 'embed' ? 'teal' : 'amber'}>
          {s.kycPath === 'embed' ? 'Pi42 Embed' : 'KYC sharing'}
        </Tag>
      ),
    },
    {
      id: 'sent', header: 'Total sent', numeric: true, width: '140px',
      sortable: true, sortValue: (s) => s.totalSent,
      render: (s) => <Money amount={s.totalSent} currency={s.limits.currency} />,
    },
    {
      id: 'count', header: 'Payouts', numeric: true, width: '90px',
      sortable: true, sortValue: (s) => s.payoutCount,
      render: (s) => <span className="font-mono text-[13px] tabular-nums text-slate-600">{s.payoutCount}</span>,
    },
    {
      id: 'utilisation', header: 'Monthly limit used', width: '160px', defaultHidden: true,
      render: (s) => {
        const pct = Math.min(100, (s.limits.utilisedMonthly / s.limits.monthly) * 100);
        return (
          <div>
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={clsx('h-full rounded-full', pct > 85 ? 'bg-amber-500' : 'bg-teal-500')}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1 tabular-nums">{pct.toFixed(0)}% of monthly</p>
          </div>
        );
      },
    },
  ];

  const exportKyc = () => {
    const header = ['sender_id', 'partner_ref', 'name', 'email', 'corridor', 'entity_type', 'kyc_status', 'kyc_path', 'kyc_decided_at'];
    const lines = rows.map((s) => [
      s.id, s.partnerRef ?? '', s.name, s.email, s.corridor, s.entityType,
      s.kycStatus, s.kycPath, s.kycDecidedAt ?? '',
    ]);
    const csv = [header, ...lines].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pi42-sender-kyc-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 md:p-6 max-w-[1500px] mx-auto">
      <PageHeader
        title="Senders"
        description="The end users and sending entities on your platform, and where each one stands with KYC."
        action={
          <>
            <Button variant="secondary" size="sm" onClick={exportKyc}>
              <Download size={14} /> Export KYC status
            </Button>
            <Button size="sm"><UserPlus size={14} /> Add sender</Button>
          </>
        }
      />

      <DataTable
        tableId="senders"
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        onRowClick={(s) => setParams({ id: s.id })}
        pageSize={20}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email or your reference…"
                aria-label="Search senders"
                className="w-72 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <select
              value={kycFilter}
              onChange={(e) => setKycFilter(e.target.value as KycStatus | 'all')}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
              aria-label="Filter by KYC status"
            >
              <option value="all">All KYC statuses</option>
              {(Object.keys(KYC_STATUS) as KycStatus[]).map((k) => (
                <option key={k} value={k}>{KYC_STATUS[k].label}</option>
              ))}
            </select>
          </div>
        }
        empty={
          <EmptyState
            icon={<Users size={20} />}
            title={search || kycFilter !== 'all' ? 'No senders match' : 'No senders yet'}
            body={
              search || kycFilter !== 'all'
                ? 'Nothing matched. Clear the filters to see everyone.'
                : 'Senders arrive either through Pi42 Embed in your own app, or by passing verified KYC data to us via the API if you are already licensed.'
            }
            actionLabel={search || kycFilter !== 'all' ? 'Clear filters' : undefined}
            onAction={() => { setSearch(''); setKycFilter('all'); }}
          />
        }
      />

      <SenderDrawer
        sender={selected}
        onClose={() => setParams({})}
        onReveal={(s) => {
          dispatch({ type: 'REVEAL_SENDER', senderId: s.id });
          dispatch({
            type: 'ADD_AUDIT',
            entry: auditEntry(
              state, 'sender.identity_revealed', 'sender', 'sender', s.id,
              `Revealed masked identity data for ${s.name}`,
              undefined, { fields: 'document_number, date_of_birth, address' },
            ),
          });
        }}
      />
    </div>
  );
}

function SenderDrawer({
  sender, onClose, onReveal,
}: { sender: Sender | null; onClose: () => void; onReveal: (s: Sender) => void }) {
  const { state } = useApp();
  if (!sender) return null;

  const revealed = state.revealedSenders.includes(sender.id);
  const payouts = state.payouts.filter((p) => p.senderId === sender.id);
  const hits = state.screeningHits.filter((h) => h.subjectType === 'sender' && h.subjectId === sender.id);
  const requests = state.documentRequests.filter((r) => r.subjectType === 'sender' && r.subjectId === sender.id);

  return (
    <Drawer
      open
      onClose={onClose}
      title={sender.name}
      subtitle={`${sender.email} · ${CORRIDORS[sender.corridor].label}`}
    >
      <div className="px-6 py-5 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <KycStatusPill status={sender.kycStatus} />
          <span className="text-sm text-slate-600">{KYC_STATUS[sender.kycStatus].next}</span>
        </div>

        {/* PRD §7.2 — which path was used changes who holds the liability. */}
        {sender.kycPath === 'shared' && sender.sharedKycPayload && (
          <Card className="!border-amber-200 !bg-amber-50/40">
            <SectionHeader
              title="Verified by KYC sharing"
              description="You collected this identity and passed it to us. That changes who holds the liability."
            />
            <dl className="divide-y divide-amber-100">
              <KeyValue label="Fields you sent us">
                <div className="flex flex-wrap gap-1.5">
                  {sender.sharedKycPayload.submittedFields.map((f) => (
                    <Tag key={f}>{f.replace(/_/g, ' ')}</Tag>
                  ))}
                </div>
              </KeyValue>
              <KeyValue label="Submitted">
                {formatDateTime(sender.sharedKycPayload.submittedAt, state.timezoneMode)}
              </KeyValue>
              <KeyValue label="Our on-ramp partner decided">
                <span className="capitalize font-medium">{sender.sharedKycPayload.onRampDecision}</span>
                {sender.sharedKycPayload.onRampDecidedAt && (
                  <span className="text-slate-500 ml-1.5">
                    · {formatDateTime(sender.sharedKycPayload.onRampDecidedAt, state.timezoneMode)}
                  </span>
                )}
              </KeyValue>
              <KeyValue label="On-ramp reference">
                <span className="font-mono text-[13px]">{sender.sharedKycPayload.onRampReference}</span>
              </KeyValue>
            </dl>
          </Card>
        )}

        {/* Identity — masked by default, reveal is logged */}
        <Card>
          <SectionHeader
            title="Identity"
            description="Masked by default. Revealing is recorded in the audit log against your name."
            action={
              !revealed && (
                <Button variant="secondary" size="sm" onClick={() => onReveal(sender)}>
                  <Eye size={13} /> Reveal
                </Button>
              )
            }
          />
          <dl className="divide-y divide-slate-100">
            <KeyValue label="Document type">{sender.identity.documentType}</KeyValue>
            <KeyValue label="Document number">
              <MaskedValue value={sender.identity.documentNumber} revealed={revealed} onReveal={() => onReveal(sender)} />
            </KeyValue>
            <KeyValue label="Date of birth">
              <MaskedValue value={sender.identity.dateOfBirth} revealed={revealed} onReveal={() => onReveal(sender)} maskWith="••••-••-••" />
            </KeyValue>
            <KeyValue label="Address">
              {revealed ? (
                <span>{sender.identity.addressLine}, {sender.identity.city} {sender.identity.postalCode}</span>
              ) : (
                <MaskedValue value="" revealed={false} onReveal={() => onReveal(sender)} maskWith="•••••••••••••••" />
              )}
            </KeyValue>
          </dl>
          {revealed && (
            <p className="text-[11px] text-amber-700 mt-3 inline-flex items-center gap-1.5">
              <ShieldCheck size={12} /> This reveal has been written to the audit log.
            </p>
          )}
        </Card>

        {/* Limits */}
        <Card>
          <SectionHeader title="Limits and utilisation" />
          <div className="space-y-3.5">
            {([
              ['Per transaction', sender.limits.perTransaction, null],
              ['Daily', sender.limits.daily, sender.limits.utilisedDaily],
              ['Monthly', sender.limits.monthly, sender.limits.utilisedMonthly],
            ] as [string, number, number | null][]).map(([label, limit, used]) => (
              <div key={label}>
                <div className="flex items-baseline justify-between mb-1">
                  <span className="text-xs text-slate-600">{label}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-700">
                    {used !== null && `${formatAmount(used, sender.limits.currency)} / `}
                    {formatAmount(limit, sender.limits.currency)} {sender.limits.currency}
                  </span>
                </div>
                {used !== null && (
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={clsx('h-full rounded-full', used / limit > 0.85 ? 'bg-amber-500' : 'bg-teal-500')}
                      style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Screening */}
        {hits.length > 0 && (
          <Card>
            <SectionHeader title="Screening results" />
            <ul className="space-y-2.5">
              {hits.map((h) => (
                <li key={h.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-800">{h.list.replace(/_/g, ' ')}</span>
                    <span className="text-[11px] text-slate-500">match {h.matchStrength}%</span>
                  </div>
                  <p className="text-xs text-slate-600">Matched against “{h.matchedRecord.name}”.</p>
                  {h.resolutionReason && (
                    <p className="text-[11px] text-slate-500 mt-1.5 italic">“{h.resolutionReason}”</p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {h.status} {h.resolvedBy && `by ${h.resolvedBy}`} · {relativeTime(h.resolvedAt ?? h.raisedAt)}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* Document requests */}
        {requests.length > 0 && (
          <Card>
            <SectionHeader title="Document requests" />
            <ul className="space-y-2.5">
              {requests.map((r) => (
                <li key={r.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 capitalize">{r.status}</span>
                    <span className="text-[11px] text-slate-400">{relativeTime(r.raisedAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{r.reason}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {r.requestedItems.map((i) => <Tag key={i}>{i}</Tag>)}
                  </div>
                </li>
              ))}
            </ul>
            <Link to="/console/compliance?tab=documents" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900">
              <FileText size={12} /> Manage in Compliance Center
            </Link>
          </Card>
        )}

        {/* Payout history */}
        <Card padded={false}>
          <div className="px-5 pt-5">
            <SectionHeader title={`Payout history (${payouts.length})`} />
          </div>
          {payouts.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">This sender has not sent anything yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {payouts.slice(0, 10).map((p) => (
                <li key={p.id}>
                  <Link to={`/console/payouts/${p.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-[12px] text-slate-500">{p.id}</p>
                      <p className="text-xs text-slate-700 truncate">→ {p.beneficiaryName}</p>
                    </div>
                    <span className="font-mono text-[13px] tabular-nums text-slate-800">
                      {formatAmount(p.money.sendAmount, p.money.sendCurrency)}
                    </span>
                    <PayoutStatusPill status={p.status} size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {sender.kycStatus === 'expired' && (
          <InlineNotice tone="warning" title="KYC has expired">
            This sender must re-verify before their next payout. Send them a fresh Embed link, or pass updated
            verified data via the API if you hold the KYC yourself.
          </InlineNotice>
        )}
      </div>
    </Drawer>
  );
}
