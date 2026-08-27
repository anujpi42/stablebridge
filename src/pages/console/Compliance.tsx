import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowUpRight, CheckCircle2, Clock, Download, FileText,
  PauseCircle, ShieldCheck, Upload, XCircle,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, EmptyState, Field, InlineNotice, KeyValue, Modal, PageHeader,
  SectionHeader, Tabs, Tag, Textarea,
} from '../../components/ui';
import { can, denialReason } from '../../lib/permissions';
import type { DocumentRequest, Hold, ScreeningHit } from '../../types';
import { ageInDays, ageLabel, formatDateTime, relativeTime } from '../../lib/time';
import { id as makeId } from '../../lib/ids';

type Tab = 'screening' | 'documents' | 'holds' | 'reports';

/**
 * PRD §6.11 — a dedicated compliance workspace. Role-gated: not every Console
 * user should see this section.
 */
export default function Compliance() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? 'screening';

  if (!can(state.currentRole, 'compliance')) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <EmptyState
          icon={<ShieldCheck size={20} />}
          title="Compliance Center is restricted"
          body={denialReason(state.currentRole, 'compliance')}
          actionLabel="Back to Home"
          actionHref="/console"
        />
      </div>
    );
  }

  const openHits = state.screeningHits.filter((h) => h.status === 'open');
  const openRequests = state.documentRequests.filter((r) => r.status === 'open' || r.status === 'submitted');
  const activeHolds = state.holds.filter((h) => !h.releasedAt);

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Compliance Center"
        description="Screening hits, document requests and holds are resolved here — not over email."
      />

      <Tabs
        tabs={[
          { id: 'screening' as Tab, label: 'Screening queue', count: openHits.length },
          { id: 'documents' as Tab, label: 'Document requests', count: openRequests.length },
          { id: 'holds' as Tab, label: 'Holds', count: activeHolds.length },
          { id: 'reports' as Tab, label: 'Regulatory extracts' },
        ]}
        active={tab}
        onChange={(t) => setParams({ tab: t })}
      />

      {tab === 'screening' && <ScreeningQueue />}
      {tab === 'documents' && <DocumentRequests />}
      {tab === 'holds' && <Holds />}
      {tab === 'reports' && <RegulatoryExtracts />}
    </div>
  );
}

// ─── Screening queue ─────────────────────────────────────────────────────────
function ScreeningQueue() {
  const { state } = useApp();
  const [resolving, setResolving] = React.useState<{ hit: ScreeningHit; action: 'cleared' | 'escalated' | 'rejected' } | null>(null);
  const [showResolved, setShowResolved] = React.useState(false);

  const open = state.screeningHits.filter((h) => h.status === 'open');
  const resolved = state.screeningHits.filter((h) => h.status !== 'open');
  const shown = showResolved ? state.screeningHits : open;

  if (state.screeningHits.length === 0) {
    return (
      <EmptyState
        icon={<ShieldCheck size={20} />}
        title="Nothing in the screening queue"
        body="Senders and beneficiaries are screened against sanctions, PEP and adverse-media lists on creation and before every payout. Anything that matches lands here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          {open.length === 0 ? 'Nothing awaiting review.' : `${open.length} hit${open.length === 1 ? '' : 's'} awaiting review. Payouts stay on hold until each is resolved.`}
        </p>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
            className="rounded border-slate-300"
          />
          Show resolved ({resolved.length})
        </label>
      </div>

      {shown.map((hit) => <HitCard key={hit.id} hit={hit} onResolve={(action) => setResolving({ hit, action })} />)}

      {resolving && (
        <ResolveHitModal
          hit={resolving.hit}
          action={resolving.action}
          onClose={() => setResolving(null)}
        />
      )}
    </div>
  );
}

function HitCard({ hit, onResolve }: { hit: ScreeningHit; onResolve: (a: 'cleared' | 'escalated' | 'rejected') => void }) {
  const { state } = useApp();
  const isOpen = hit.status === 'open';

  const strengthTone =
    hit.matchStrength >= 80 ? 'bg-red-500' : hit.matchStrength >= 60 ? 'bg-amber-500' : 'bg-slate-400';

  return (
    <Card className={clsx(!isOpen && 'opacity-75')}>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1.5">
            <h3 className="text-base font-bold text-slate-900">{hit.subjectName}</h3>
            <Tag tone="slate">{hit.subjectType}</Tag>
            <span
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
                hit.status === 'open' ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : hit.status === 'cleared' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : hit.status === 'escalated' ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-red-50 text-red-700 border-red-200',
              )}
            >
              {hit.status === 'open' ? '⏸' : hit.status === 'cleared' ? '●' : hit.status === 'escalated' ? '↑' : '✕'}
              {hit.status}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Matched <strong>{hit.list.replace(/_/g, ' ')}</strong> ·{' '}
            <span title={formatDateTime(hit.raisedAt, state.timezoneMode)}>raised {relativeTime(hit.raisedAt)}</span>
            {isOpen && ageInDays(hit.raisedAt) >= 2 && (
              <span className="text-amber-700 font-semibold"> · open {ageLabel(hit.raisedAt)}</span>
            )}
          </p>
        </div>

        {isOpen && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => onResolve('cleared')}>
              <CheckCircle2 size={13} /> Clear
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onResolve('escalated')}>
              <ArrowUpRight size={13} /> Escalate
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onResolve('rejected')} className="!text-red-700 hover:!bg-red-50">
              <XCircle size={13} /> Reject
            </Button>
          </div>
        )}
      </div>

      {/* Match strength, so a reviewer can judge rather than guess. */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-600 font-medium">Match strength</span>
          <span className="font-mono tabular-nums font-semibold text-slate-800">{hit.matchStrength}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className={clsx('h-full rounded-full transition-all', strengthTone)} style={{ width: `${hit.matchStrength}%` }} />
        </div>
        <p className="text-[11px] text-slate-500 mt-1.5">
          Matched on {hit.matchedFields.join(', ')}.
        </p>
      </div>

      {/* The underlying data we matched against. */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
        <p className="text-xs font-bold text-slate-700 mb-3">The record we matched against</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div>
            <dt className="text-[11px] text-slate-500">Listed name</dt>
            <dd className="text-slate-900 font-medium">{hit.matchedRecord.name}</dd>
          </div>
          {hit.matchedRecord.aliases.length > 0 && (
            <div>
              <dt className="text-[11px] text-slate-500">Aliases</dt>
              <dd className="text-slate-900">{hit.matchedRecord.aliases.join(', ')}</dd>
            </div>
          )}
          {hit.matchedRecord.dateOfBirth && (
            <div>
              <dt className="text-[11px] text-slate-500">Date of birth</dt>
              <dd className="text-slate-900 font-mono text-[13px]">{hit.matchedRecord.dateOfBirth}</dd>
            </div>
          )}
          {hit.matchedRecord.country && (
            <div>
              <dt className="text-[11px] text-slate-500">Country</dt>
              <dd className="text-slate-900">{hit.matchedRecord.country}</dd>
            </div>
          )}
          {hit.matchedRecord.listedOn && (
            <div>
              <dt className="text-[11px] text-slate-500">Listed on</dt>
              <dd className="text-slate-900">{hit.matchedRecord.listedOn}</dd>
            </div>
          )}
          {hit.matchedRecord.reference && (
            <div>
              <dt className="text-[11px] text-slate-500">List reference</dt>
              <dd className="text-slate-900 font-mono text-[13px]">{hit.matchedRecord.reference}</dd>
            </div>
          )}
        </dl>
      </div>

      {hit.payoutId && (
        <Link
          to={`/console/payouts/${hit.payoutId}`}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900"
        >
          View the held payout {hit.payoutId} →
        </Link>
      )}

      {hit.resolutionReason && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-700 mb-1">Resolution</p>
          <p className="text-sm text-slate-700 italic">“{hit.resolutionReason}”</p>
          <p className="text-[11px] text-slate-400 mt-1.5">
            {hit.status} by {hit.resolvedBy} · {formatDateTime(hit.resolvedAt!, state.timezoneMode)}
          </p>
        </div>
      )}
    </Card>
  );
}

function ResolveHitModal({
  hit, action, onClose,
}: { hit: ScreeningHit; action: 'cleared' | 'escalated' | 'rejected'; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [reason, setReason] = React.useState('');

  const labels = {
    cleared: { title: 'Clear this hit', verb: 'Clear hit', help: 'Explain why this is not the listed party. This reasoning is stored permanently and is what an auditor reads later.' },
    escalated: { title: 'Escalate to Pi42 compliance', verb: 'Escalate', help: 'Explain what you could not resolve. Pi42 compliance will review the source documents.' },
    rejected: { title: 'Reject', verb: 'Reject', help: 'Explain why you are confident this is the listed party. The payout will be blocked and the sender may be offboarded.' },
  }[action];

  const submit = () => {
    if (!reason.trim()) return;
    dispatch({ type: 'RESOLVE_HIT', id: hit.id, status: action, reason: reason.trim(), by: state.currentUserEmail });

    // Clearing a hit releases the associated hold.
    if (action === 'cleared' && hit.payoutId) {
      const hold = state.holds.find((h) => h.payoutId === hit.payoutId && !h.releasedAt);
      if (hold) {
        dispatch({ type: 'RELEASE_HOLD', id: hold.id, by: state.currentUserEmail, reason: reason.trim() });
      }
    }

    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, `compliance.hit_${action}`, 'compliance', 'screening_hit', hit.id,
        `${labels.verb} on ${hit.subjectName} (${hit.list.replace(/_/g, ' ')}, match ${hit.matchStrength}%)`,
        { status: 'open' },
        { status: action, reason: reason.trim() },
      ),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={labels.title}
      subtitle={`${hit.subjectName} · ${hit.list.replace(/_/g, ' ')} · match ${hit.matchStrength}%`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={submit}
            disabled={!reason.trim()}
            disabledReason="A reason is required on every resolution."
            className={action === 'rejected' ? '!bg-red-600 hover:!bg-red-700' : undefined}
          >
            {labels.verb}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Reason" required hint={labels.help}>
          <Textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Different individual — date of birth differs by 11 years and there is no shared address history."
          />
        </Field>

        {action === 'cleared' && hit.payoutId && (
          <InlineNotice tone="info" title="This will release the hold">
            Payout {hit.payoutId} is currently held on this hit. Clearing it returns the payout to processing.
          </InlineNotice>
        )}
      </div>
    </Modal>
  );
}

// ─── Document requests ───────────────────────────────────────────────────────
function DocumentRequests() {
  const { state } = useApp();
  const [uploading, setUploading] = React.useState<DocumentRequest | null>(null);

  if (state.documentRequests.length === 0) {
    return (
      <EmptyState
        icon={<FileText size={20} />}
        title="No document requests"
        body="When Pi42 needs supporting documents for a sender or a payout, the request appears here with what is needed and by when. Nothing happens over email."
      />
    );
  }

  return (
    <div className="space-y-4">
      {state.documentRequests.map((r) => {
        const overdue = r.status === 'open' && new Date(r.dueAt).getTime() < Date.now();
        return (
          <Card key={r.id} className={clsx(overdue && '!border-red-200')}>
            <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <h3 className="text-base font-bold text-slate-900">{r.subjectName}</h3>
                  <Tag>{r.subjectType}</Tag>
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize',
                      r.status === 'open' ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : r.status === 'submitted' ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : r.status === 'accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-red-50 text-red-700 border-red-200',
                    )}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Raised by {r.raisedBy} · {relativeTime(r.raisedAt)} ·{' '}
                  <span className={overdue ? 'text-red-600 font-semibold' : ''}>
                    due {formatDateTime(r.dueAt, state.timezoneMode)}
                  </span>
                </p>
              </div>

              {r.status === 'open' && (
                <Button size="sm" onClick={() => setUploading(r)}>
                  <Upload size={13} /> Upload documents
                </Button>
              )}
            </div>

            <p className="text-sm text-slate-700 mb-3">{r.reason}</p>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {r.requestedItems.map((i) => <Tag key={i} tone="amber">{i}</Tag>)}
            </div>

            {r.uploads.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700 mb-2">Uploaded</p>
                <ul className="space-y-1.5">
                  {r.uploads.map((u) => (
                    <li key={u.id} className="flex items-center gap-2.5 text-xs text-slate-600">
                      <FileText size={13} className="text-slate-400" />
                      <span className="font-medium text-slate-800">{u.fileName}</span>
                      <span className="text-slate-400">{(u.sizeBytes / 1024).toFixed(0)} KB</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {r.reviewerNote && (
              <p className="text-xs text-slate-500 italic mt-3 pt-3 border-t border-slate-100">
                Reviewer: “{r.reviewerNote}”
              </p>
            )}

            {r.subjectType === 'payout' && (
              <Link
                to={`/console/payouts/${r.subjectId}`}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-900"
              >
                View payout {r.subjectId} →
              </Link>
            )}
          </Card>
        );
      })}

      {uploading && <UploadDocsModal request={uploading} onClose={() => setUploading(null)} />}
    </div>
  );
}

function UploadDocsModal({ request, onClose }: { request: DocumentRequest; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [attached, setAttached] = React.useState<string[]>([]);

  const submit = () => {
    dispatch({
      type: 'SUBMIT_DOCUMENT_REQUEST',
      id: request.id,
      uploads: attached.map((fileName) => ({
        id: makeId('doc'),
        kind: 'other' as const,
        fileName,
        sizeBytes: 240_000,
        mimeType: 'application/pdf',
        uploadedAt: new Date().toISOString(),
        uploadedBy: state.currentUserEmail,
      })),
    });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'compliance.documents_submitted', 'compliance', 'document_request', request.id,
        `Submitted ${attached.length} document(s) for ${request.subjectName}`,
        { status: 'open' }, { status: 'submitted', files: attached.join(', ') },
      ),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Upload documents"
      subtitle={`${request.subjectName} · ${request.requestedItems.length} item(s) requested`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={submit} disabled={attached.length === 0} disabledReason="Attach at least one document.">
            Submit for review
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">What was requested</p>
          <ul className="space-y-2">
            {request.requestedItems.map((item) => {
              const done = attached.some((a) => a.includes(item.slice(0, 6).toLowerCase().replace(/\s/g, '-')));
              return (
                <li key={item} className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5">
                  <span className="text-sm text-slate-800 flex items-center gap-2">
                    {done ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Clock size={14} className="text-slate-300" />}
                    {item}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setAttached((a) => [...a, `${item.slice(0, 6).toLowerCase().replace(/\s/g, '-')}-${Date.now().toString().slice(-4)}.pdf`])
                    }
                    disabled={done}
                  >
                    <Upload size={12} /> Attach
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>

        {attached.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Attached</p>
            <ul className="space-y-1.5">
              {attached.map((f) => (
                <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                  <FileText size={13} className="text-slate-400" /> {f}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─── Holds ───────────────────────────────────────────────────────────────────
function Holds() {
  const { state, dispatch } = useApp();
  const active = state.holds.filter((h) => !h.releasedAt);
  const released = state.holds.filter((h) => h.releasedAt);

  if (state.holds.length === 0) {
    return (
      <EmptyState
        icon={<PauseCircle size={20} />}
        title="Nothing on hold"
        body="Payouts held for compliance or operational reasons appear here, sorted by age. A payout on hold for four days is a customer complaint waiting to happen."
      />
    );
  }

  return (
    <div className="space-y-4">
      {active.length > 0 && (
        <InlineNotice tone="warning" title="Age matters here">
          These payouts are stopped and the sender is waiting. The oldest has been held for{' '}
          {ageLabel(active.reduce((oldest, h) => (h.placedAt < oldest.placedAt ? h : oldest), active[0]).placedAt)}.
        </InlineNotice>
      )}

      {[...active, ...released].map((hold) => <HoldCard key={hold.id} hold={hold} dispatch={dispatch} />)}
    </div>
  );
}

function HoldCard({ hold }: { hold: Hold; dispatch: unknown }) {
  const { state, dispatch } = useApp();
  const payout = state.payouts.find((p) => p.id === hold.payoutId);
  const days = ageInDays(hold.placedAt);
  const active = !hold.releasedAt;

  return (
    <Card className={clsx(active && days >= 3 && '!border-red-200 !bg-red-50/30')}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1.5">
            <Link to={`/console/payouts/${hold.payoutId}`} className="text-base font-bold text-brand-800 hover:underline font-mono">
              {hold.payoutRef}
            </Link>
            <Tag tone={hold.type === 'compliance' ? 'amber' : 'slate'}>{hold.type}</Tag>
            {active ? (
              <span
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
                  days >= 3 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-800 border-amber-200',
                )}
              >
                <Clock size={11} /> held {ageLabel(hold.placedAt)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 size={11} /> released
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700">{hold.reason}</p>
          {payout && (
            <p className="text-xs text-slate-500 mt-1">
              {payout.senderName} → {payout.beneficiaryName} ·{' '}
              <span className="font-mono">₹{payout.money.netInr.toLocaleString('en-IN')}</span>
            </p>
          )}
          <p className="text-[11px] text-slate-400 mt-1.5">
            Placed by {hold.placedBy} · {formatDateTime(hold.placedAt, state.timezoneMode)}
            {hold.releasedAt && <> · released by {hold.releasedBy} · {relativeTime(hold.releasedAt)}</>}
          </p>
        </div>

        {active && (
          <Button
            size="sm"
            onClick={() => {
              dispatch({
                type: 'RELEASE_HOLD',
                id: hold.id,
                by: state.currentUserEmail,
                reason: 'Released from the holds queue after review.',
              });
              dispatch({
                type: 'ADD_AUDIT',
                entry: auditEntry(
                  state, 'compliance.hold_released', 'compliance', 'hold', hold.id,
                  `Released hold on ${hold.payoutRef}`,
                  { released: false }, { released: true },
                ),
              });
            }}
          >
            <CheckCircle2 size={13} /> Release hold
          </Button>
        )}
      </div>
    </Card>
  );
}

// ─── Regulatory extracts ─────────────────────────────────────────────────────
function RegulatoryExtracts() {
  const { state } = useApp();
  const extracts = state.reports.filter((r) => r.type === 'compliance_extract');

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader
          title="Generate an extract"
          description="Screening decisions, document requests and holds for a period, in a form you can hand to a regulator or an auditor."
        />
        <div className="flex flex-wrap items-end gap-3">
          <Field label="From">
            <input type="date" className="input-field !py-2" defaultValue="2026-03-01" />
          </Field>
          <Field label="To">
            <input type="date" className="input-field !py-2" defaultValue="2026-03-31" />
          </Field>
          <Button size="sm"><Download size={13} /> Generate extract</Button>
        </div>
      </Card>

      {extracts.length > 0 && (
        <Card padded={false}>
          <div className="px-5 pt-5">
            <SectionHeader title="Previous extracts" />
          </div>
          <ul className="divide-y divide-slate-100">
            {extracts.map((r) => (
              <li key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                <FileText size={16} className="text-slate-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.periodFrom} → {r.periodTo} · requested by {r.requestedBy}
                  </p>
                </div>
                <span className="text-xs text-slate-400 capitalize">{r.status}</span>
                {r.status === 'ready' && (
                  <Button variant="secondary" size="sm"><Download size={12} /> {r.format.toUpperCase()}</Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <InlineNotice tone="info" title="What we hold on your behalf">
        Every screening decision keeps the matched record, the match strength, the reviewer, the timestamp and the
        stated reason. Every document request keeps what was asked for, what was supplied and who accepted it.
        Nothing is deleted — resolutions are appended, never overwritten.
      </InlineNotice>
    </div>
  );
}
