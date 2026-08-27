import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowLeft, ChevronDown, ChevronRight, Code2, Download, FileText,
  MessageSquarePlus, Paperclip, RotateCcw, ShieldCheck, Undo2, XCircle,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, CopyButton, CopyableValue, EmptyState, InlineNotice, KeyValue,
  Money, PayoutStatusPill, SectionHeader, StatusExplainer, Tag, Textarea,
} from '../../components/ui';
import { CORRIDORS, PAYOUT_TYPES, RAILS, type Payout } from '../../types';
import { PAYOUT_STATUS } from '../../lib/status';
import { breakdownLines, formatAmount, formatBusinessDate } from '../../lib/money';
import { formatDateTime, relativeTime, ageLabel } from '../../lib/time';
import { can } from '../../lib/permissions';
import { id as makeId } from '../../lib/ids';

/**
 * PRD §6.4 — one payout, fully explained.
 *
 * Hard constraint: no transaction hashes, wallet addresses, block explorer
 * links, tokens, networks or OTC fields appear anywhere on this screen. The
 * timeline shows only customer-visible state transitions.
 */
export default function PayoutDetail() {
  const { payoutId } = useParams<{ payoutId: string }>();
  const { state, dispatch } = useApp();
  const navigate = useNavigate();

  const payout = state.payouts.find((p) => p.id === payoutId);
  const [showRaw, setShowRaw] = React.useState(false);
  const [noteDraft, setNoteDraft] = React.useState('');
  const [addingNote, setAddingNote] = React.useState(false);

  if (!payout) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <EmptyState
          icon={<AlertTriangle size={20} />}
          title="Payout not found"
          body={`No payout with the ID ${payoutId ?? ''} exists in this environment. If you switched between sandbox and production, the payout may live in the other one.`}
          actionLabel="Back to payouts"
          actionHref="/console/payouts"
        />
      </div>
    );
  }

  const sender = state.senders.find((s) => s.id === payout.senderId);
  const beneficiary = state.beneficiaries.find((b) => b.id === payout.beneficiaryId);
  const holds = state.holds.filter((h) => payout.holdIds.includes(h.id) && !h.releasedAt);
  const hits = state.screeningHits.filter((h) => h.payoutId === payout.id);
  const corridor = CORRIDORS[payout.corridor];
  const meta = PAYOUT_STATUS[payout.status];

  // Action availability is state-dependent; disabled actions explain why.
  const canAct = can(state.currentRole, 'payouts.create');
  const retryable = ['failed', 'returned'].includes(payout.status);
  const cancellable = ['created', 'awaiting_funds'].includes(payout.status);
  const refundable = payout.status === 'returned';

  const act = (patch: Partial<Payout>, action: string, description: string) => {
    dispatch({ type: 'UPDATE_PAYOUT', id: payout.id, patch });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(state, action, 'payout', 'payout', payout.id, description, { status: payout.status }, patch as never),
    });
  };

  const addNote = () => {
    if (!noteDraft.trim()) return;
    dispatch({
      type: 'UPDATE_PAYOUT',
      id: payout.id,
      patch: {
        notes: [
          { id: makeId('note'), body: noteDraft.trim(), by: state.currentUserEmail, at: new Date().toISOString() },
          ...payout.notes,
        ],
      },
    });
    setNoteDraft('');
    setAddingNote(false);
  };

  // The payout object exactly as the API returns it. Contains no wallet,
  // chain or OTC fields — if it did, this panel would leak them.
  const apiObject = {
    id: payout.id,
    object: 'payout',
    reference: payout.partnerRef ?? null,
    corridor: payout.corridor,
    type: payout.type,
    status: payout.status,
    sender: { id: payout.senderId, name: payout.senderName },
    beneficiary: {
      id: payout.beneficiaryId,
      name: payout.beneficiaryName,
      account_last4: payout.beneficiaryAccountLast4,
      ifsc: payout.beneficiaryIfsc,
      bank_name: payout.beneficiaryBank,
    },
    declared_relationship: payout.declaredRelationship ?? null,
    amounts: {
      send_amount: payout.money.sendAmount,
      send_currency: payout.money.sendCurrency,
      partner_fee: payout.money.partnerFee,
      pi42_fee: payout.money.pi42Fee,
      gross_inr: payout.money.grossInr,
      taxes: payout.money.taxes,
      net_inr: payout.money.netInr,
    },
    fx: { rate: payout.money.fxRate, rate_date: payout.money.fxRateDate },
    rail: payout.rail,
    utr: payout.utr ?? null,
    inbound_reference: payout.inboundRef ?? null,
    purpose_code: payout.purposeCode,
    invoice_reference: payout.invoiceRef ?? null,
    tags: payout.tags,
    batch_id: payout.batchId ?? null,
    failure_reason: payout.failureReason ?? null,
    created_at: payout.createdAt,
    updated_at: payout.updatedAt,
  };

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <button
        onClick={() => navigate('/console/payouts')}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4"
      >
        <ArrowLeft size={15} /> All payouts
      </button>

      {/* ── Header: amount sent, received, rate, status, next action ───────── */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="font-mono text-sm text-slate-500">{payout.id}</span>
              <CopyButton value={payout.id} small />
              <span className="text-xs text-slate-400">{corridor.originFlag} {corridor.shortLabel}</span>
              {payout.tags.map((t) => <Tag key={t} tone="teal">{t}</Tag>)}
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold text-slate-900 tabular-nums">
                {formatAmount(payout.money.sendAmount, payout.money.sendCurrency)}
                <span className="text-base text-slate-500 ml-1.5 font-sans font-semibold">{payout.money.sendCurrency}</span>
              </span>
              <ChevronRight size={20} className="text-slate-300" />
              <span className="text-3xl font-bold text-slate-900 tabular-nums">
                ₹{formatAmount(payout.money.netInr, 'INR')}
                <span className="text-base text-slate-500 ml-1.5 font-sans font-semibold">INR</span>
              </span>
            </div>

            <p className="text-xs text-slate-500 mt-2">
              at{' '}
              <Link
                to={`/console/fx?date=${payout.money.fxRateDate}&corridor=${payout.corridor}`}
                className="font-mono text-brand-700 hover:underline"
              >
                ₹{formatAmount(payout.money.fxRate, 'INR', 4)}
              </Link>{' '}
              per {payout.money.sendCurrency} — the published rate for {formatBusinessDate(payout.money.fxRateDate)}
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5">
            <PayoutStatusPill status={payout.status} />
            <div className="max-w-xs lg:text-right">
              <StatusExplainer status={payout.status} />
              {payout.expectedCompletionAt && !meta.terminal && (
                <p className="text-xs text-slate-500 mt-1">
                  Expected by {formatDateTime(payout.expectedCompletionAt, state.timezoneMode)}
                </p>
              )}
            </div>

            {/* The single most useful next action. */}
            <div className="flex items-center gap-2">
              {retryable && (
                <Button
                  size="sm"
                  onClick={() => act({ status: 'processing', failureReason: undefined }, 'payout.retried', `Retried ${payout.id}`)}
                  disabled={!canAct}
                  disabledReason={`Your role (${state.currentRole}) cannot retry payouts.`}
                >
                  <RotateCcw size={13} /> Retry payout
                </Button>
              )}
              {cancellable && (
                <Button
                  variant="secondary" size="sm"
                  onClick={() => act({ status: 'cancelled' }, 'payout.cancelled', `Cancelled ${payout.id}`)}
                  disabled={!canAct}
                  disabledReason={`Your role (${state.currentRole}) cannot cancel payouts.`}
                >
                  <XCircle size={13} /> Cancel
                </Button>
              )}
              {refundable && (
                <Button
                  variant="secondary" size="sm"
                  onClick={() => act({ status: 'refunded' }, 'payout.refunded', `Refunded ${payout.id} to sender`)}
                  disabled={!canAct}
                  disabledReason={`Your role (${state.currentRole}) cannot issue refunds.`}
                >
                  <Undo2 size={13} /> Refund to sender
                </Button>
              )}
              {payout.status === 'paid' && (
                <Button variant="secondary" size="sm">
                  <Download size={13} /> Download receipt
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* UTR shown prominently — the first thing a beneficiary's bank asks for. */}
        {payout.utr && (
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">UTR</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tracking-tight">{payout.utr}</span>
            <CopyButton value={payout.utr} small />
            <span className="text-xs text-slate-400">
              Quote this to the beneficiary's bank to trace the credit.
            </span>
          </div>
        )}

        {payout.failureReason && (
          <div className="mt-4">
            <InlineNotice tone="danger" title="Why this payout did not complete">
              {payout.failureReason}
            </InlineNotice>
          </div>
        )}
      </Card>

      {holds.length > 0 && (
        <div className="mb-5">
          <InlineNotice
            tone="warning"
            title={`On hold for ${ageLabel(holds[0].placedAt)}`}
            action={
              can(state.currentRole, 'compliance') ? (
                <Link to="/console/compliance?tab=holds" className="btn-secondary text-xs py-1.5 px-3 whitespace-nowrap">
                  Resolve in Compliance
                </Link>
              ) : undefined
            }
          >
            {holds[0].reason}
          </InlineNotice>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Timeline ─────────────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <SectionHeader
              title="Timeline"
              description="Every customer-visible state change, with the external reference for each leg."
            />
            <ol className="relative">
              {payout.timeline.map((event, i) => {
                const isLast = i === payout.timeline.length - 1;
                const em = PAYOUT_STATUS[event.status];
                return (
                  <li key={event.id} className="relative pl-8 pb-5 last:pb-0">
                    {!isLast && <span className="absolute left-[11px] top-5 bottom-0 w-px bg-slate-200" aria-hidden />}
                    <span
                      className={clsx(
                        'absolute left-0 top-0.5 w-[23px] h-[23px] rounded-full border-2 flex items-center justify-center text-[9px] bg-white',
                        em.tone === 'success' ? 'border-emerald-500 text-emerald-600'
                          : em.tone === 'danger' ? 'border-red-500 text-red-600'
                          : em.tone === 'warning' ? 'border-amber-500 text-amber-600'
                          : em.tone === 'progress' ? 'border-blue-400 text-blue-500'
                          : 'border-slate-300 text-slate-400',
                      )}
                      aria-hidden
                    >
                      {em.glyph}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{em.label}</span>
                      <span
                        className="text-xs text-slate-400"
                        title={formatDateTime(event.at, state.timezoneMode)}
                      >
                        {formatDateTime(event.at, state.timezoneMode)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wide font-semibold text-slate-400 bg-slate-100 rounded px-1.5 py-0.5">
                        {event.actor}
                        {event.actorName && ` · ${event.actorName}`}
                      </span>
                    </div>

                    {event.note && <p className="text-sm text-slate-600 mt-1">{event.note}</p>}

                    {event.externalRef && (
                      <div className="mt-1.5 flex items-center gap-2 text-xs">
                        <span className="text-slate-400">{event.externalRefLabel ?? 'Reference'}</span>
                        <CopyableValue value={event.externalRef} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* ── Money breakdown: every line separate, none combined ─────────── */}
          <Card>
            <SectionHeader
              title="Money breakdown"
              description="Gross, fees, taxes and net as separate lines — never a single blended number."
            />
            <dl className="divide-y divide-slate-100">
              {breakdownLines(payout.money).map((line) => (
                <div
                  key={line.label}
                  className={clsx('flex items-baseline justify-between gap-4 py-2.5', line.emphasis && 'pt-3')}
                >
                  <dt className={clsx('text-sm', line.emphasis ? 'font-bold text-slate-900' : 'text-slate-600')}>
                    {line.label}
                    {line.hint && (
                      <span className="block text-[11px] text-slate-400 font-normal mt-0.5">
                        {line.label.includes('rate') ? (
                          <Link
                            to={`/console/fx?date=${payout.money.fxRateDate}&corridor=${payout.corridor}`}
                            className="text-brand-700 hover:underline"
                          >
                            {line.hint} — view in FX archive
                          </Link>
                        ) : line.hint}
                      </span>
                    )}
                  </dt>
                  <dd
                    className={clsx(
                      'tabular-nums font-mono whitespace-nowrap',
                      line.emphasis ? 'text-lg font-bold text-slate-900' : 'text-sm text-slate-800',
                      line.negative && 'text-slate-500',
                    )}
                  >
                    {line.negative && '−'}
                    {line.currency === 'INR' ? '₹' : line.currency === 'USD' ? '$' : ''}
                    {formatAmount(line.amount, line.currency)}
                    <span className="ml-1 text-[11px] text-slate-400 font-sans">{line.currency}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          {/* ── Raw payload ──────────────────────────────────────────────────── */}
          <Card padded={false}>
            <button
              onClick={() => setShowRaw((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors"
            >
              <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                <Code2 size={15} /> Raw payload
                <span className="text-xs font-normal text-slate-400">exactly as the API returns it</span>
              </span>
              <ChevronDown size={16} className={clsx('text-slate-400 transition-transform', showRaw && 'rotate-180')} />
            </button>
            {showRaw && (
              <div className="px-5 pb-5">
                <div className="relative">
                  <div className="absolute right-2 top-2 z-10">
                    <CopyButton value={JSON.stringify(apiObject, null, 2)} small />
                  </div>
                  <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 text-[11px] leading-relaxed overflow-x-auto font-mono">
                    {JSON.stringify(apiObject, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* ── Sidebar ──────────────────────────────────────────────────────── */}
        <div className="space-y-5">
          <Card>
            <SectionHeader title="Parties" />
            <dl className="divide-y divide-slate-100">
              <KeyValue label="Sender">
                <Link to={`/console/senders?id=${payout.senderId}`} className="text-brand-700 hover:underline font-medium">
                  {payout.senderName}
                </Link>
                {sender && (
                  <span className="block text-xs text-slate-400 mt-0.5">
                    KYC {sender.kycStatus.replace('_', ' ')} · via {sender.kycPath === 'embed' ? 'Pi42 Embed' : 'KYC sharing'}
                  </span>
                )}
              </KeyValue>
              <KeyValue label="Beneficiary">
                <Link to={`/console/beneficiaries?id=${payout.beneficiaryId}`} className="text-brand-700 hover:underline font-medium">
                  {payout.beneficiaryName}
                </Link>
                <span className="block text-xs text-slate-500 mt-0.5 font-mono">
                  ••••{payout.beneficiaryAccountLast4} · {payout.beneficiaryIfsc}
                </span>
                <span className="block text-xs text-slate-400">{payout.beneficiaryBank}</span>
                {beneficiary && beneficiary.verification.state !== 'verified' && (
                  <span className="block text-xs text-amber-700 mt-1">
                    Account {beneficiary.verification.state.replace('_', ' ')}
                  </span>
                )}
              </KeyValue>
              <KeyValue label="Type">
                {PAYOUT_TYPES[payout.type].label}
                {payout.declaredRelationship && (
                  <span className="block text-xs text-slate-400 mt-0.5">
                    Declared relationship: {payout.declaredRelationship}
                  </span>
                )}
              </KeyValue>
              <KeyValue label="Rail" hint={RAILS[payout.rail].description}>
                {payout.rail}
                {payout.railOverridden && <span className="text-amber-600 text-xs ml-1.5">manually overridden</span>}
              </KeyValue>
              {payout.invoiceRef && <KeyValue label="Invoice reference">{payout.invoiceRef}</KeyValue>}
              {payout.partnerRef && <KeyValue label="Your reference">{payout.partnerRef}</KeyValue>}
              <KeyValue label="Created">
                <span title={formatDateTime(payout.createdAt, state.timezoneMode)}>
                  {formatDateTime(payout.createdAt, state.timezoneMode)}
                </span>
                <span className="block text-xs text-slate-400">by {payout.createdBy}</span>
              </KeyValue>
            </dl>
          </Card>

          {/* ── Compliance panel ─────────────────────────────────────────────── */}
          <Card>
            <SectionHeader title="Compliance" />
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck
                size={16}
                className={payout.screeningStatus === 'clear' || payout.screeningStatus === 'cleared' ? 'text-emerald-600' : 'text-amber-600'}
              />
              <span className="text-sm font-medium text-slate-800">
                {payout.screeningStatus === 'clear' && 'Screening clear'}
                {payout.screeningStatus === 'cleared' && 'Screening hit cleared'}
                {payout.screeningStatus === 'hit' && 'Screening hit — under review'}
                {payout.screeningStatus === 'pending' && 'Screening in progress'}
                {payout.screeningStatus === 'escalated' && 'Escalated to Pi42 compliance'}
                {payout.screeningStatus === 'rejected' && 'Rejected at screening'}
              </span>
            </div>

            {hits.length === 0 && holds.length === 0 ? (
              <p className="text-xs text-slate-500">
                No holds on this payout. Sender and beneficiary both cleared watchlist screening.
              </p>
            ) : (
              <div className="space-y-2.5">
                {hits.map((h) => (
                  <div key={h.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-slate-800">{h.list.replace(/_/g, ' ')}</span>
                      <span className="text-[11px] text-slate-500">match {h.matchStrength}%</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Matched {h.subjectName} against “{h.matchedRecord.name}”.
                    </p>
                    {h.resolvedBy && (
                      <p className="text-[11px] text-slate-400 mt-1.5">
                        {h.status} by {h.resolvedBy} · {relativeTime(h.resolvedAt!)}
                      </p>
                    )}
                  </div>
                ))}
                {holds.map((h) => (
                  <div key={h.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs font-bold text-amber-900 mb-0.5">
                      Hold · {ageLabel(h.placedAt)} old
                    </p>
                    <p className="text-xs text-amber-800">{h.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* ── Documents ────────────────────────────────────────────────────── */}
          <Card>
            <SectionHeader title="Documents" />
            {payout.documents.length === 0 ? (
              <p className="text-xs text-slate-500">
                No supporting documents attached. Invoices and contracts you attach here stay on the payout record for your own books.
              </p>
            ) : (
              <ul className="space-y-2">
                {payout.documents.map((d) => (
                  <li key={d.id} className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2">
                    <FileText size={14} className="text-slate-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800 truncate">{d.fileName}</p>
                      <p className="text-[10px] text-slate-400">{(d.sizeBytes / 1024).toFixed(0)} KB · {d.kind}</p>
                    </div>
                    <Download size={13} className="text-slate-400 flex-shrink-0" />
                  </li>
                ))}
              </ul>
            )}
            <button className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900">
              <Paperclip size={12} /> Attach a document
            </button>
          </Card>

          {/* ── Notes ────────────────────────────────────────────────────────── */}
          <Card>
            <SectionHeader title="Notes" />
            {payout.notes.length > 0 && (
              <ul className="space-y-2.5 mb-3">
                {payout.notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                    <p className="text-xs text-slate-700">{n.body}</p>
                    <p className="text-[10px] text-slate-400 mt-1.5">
                      {n.by} · <span title={formatDateTime(n.at, state.timezoneMode)}>{relativeTime(n.at)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {addingNote ? (
              <div className="space-y-2">
                <Textarea
                  autoFocus
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Context for whoever picks this up next…"
                  className="!text-xs"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={addNote}>Save note</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAddingNote(false); setNoteDraft(''); }}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingNote(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900"
              >
                <MessageSquarePlus size={12} /> Add a note
              </button>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
