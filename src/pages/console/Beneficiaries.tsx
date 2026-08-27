import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, Building2, CheckCircle2, History, Loader2, Plus, Search,
  Trash2, Upload,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import { Column, DataTable } from '../../components/DataTable';
import {
  Button, Card, Drawer, EmptyState, Field, InlineNotice, Input, KeyValue, Modal,
  Money, PageHeader, PayoutStatusPill, SectionHeader, Tag, VerificationPill,
} from '../../components/ui';
import type { Beneficiary } from '../../types';
import { formatAmount } from '../../lib/money';
import { formatDateTime, relativeTime } from '../../lib/time';
import { isValidAccountNumber, isValidIfsc, lookupIfsc, pennyDropOutcome } from '../../lib/banking';
import { can } from '../../lib/permissions';
import { id as makeId } from '../../lib/ids';

export default function Beneficiaries() {
  const { state, dispatch, activeBeneficiaries } = useApp();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = React.useState('');
  const [showDeleted, setShowDeleted] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<Beneficiary | null>(null);
  const [importing, setImporting] = React.useState(false);

  const selectedId = params.get('id');
  const selected = state.beneficiaries.find((b) => b.id === selectedId) ?? null;
  const editable = can(state.currentRole, 'beneficiaries') && state.currentRole !== 'readonly';

  const rows = React.useMemo(() => {
    const base = showDeleted ? state.beneficiaries : activeBeneficiaries;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((b) =>
      `${b.name} ${b.accountNumber} ${b.ifsc} ${b.bankName} ${b.partnerRef ?? ''}`.toLowerCase().includes(q),
    );
  }, [state.beneficiaries, activeBeneficiaries, search, showDeleted]);

  const columns: Column<Beneficiary>[] = [
    {
      id: 'name', header: 'Beneficiary', locked: true, sortable: true,
      sortValue: (b) => b.name,
      render: (b) => (
        <div className="min-w-0">
          <p className={clsx('font-medium truncate', b.deletedAt ? 'text-slate-400 line-through' : 'text-slate-900')}>
            {b.name}
          </p>
          <p className="text-[11px] text-slate-400">{b.bankName} · {b.branch}</p>
        </div>
      ),
    },
    {
      id: 'account', header: 'Account', width: '190px',
      render: (b) => (
        <div>
          <p className="font-mono text-[12px] text-slate-700">••••{b.accountNumber.slice(-4)}</p>
          <p className="font-mono text-[11px] text-slate-400">{b.ifsc}</p>
        </div>
      ),
    },
    {
      id: 'verification', header: 'Verification', width: '160px',
      sortable: true, sortValue: (b) => b.verification.state,
      render: (b) => (
        <div>
          <VerificationPill state={b.verification.state} />
          {b.verification.state === 'name_mismatch' && (
            <p className="text-[10px] text-amber-700 mt-1">
              Bank says “{b.verification.nameOnAccount}”
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'lastUsed', header: 'Last used', width: '120px',
      sortable: true, sortValue: (b) => b.lastUsedAt ?? '',
      render: (b) =>
        b.lastUsedAt ? (
          <span className="text-[12px] text-slate-500" title={formatDateTime(b.lastUsedAt, state.timezoneMode)}>
            {relativeTime(b.lastUsedAt)}
          </span>
        ) : (
          <span className="text-slate-300 text-xs">Never</span>
        ),
    },
    {
      id: 'totalSent', header: 'Total sent', numeric: true, width: '140px',
      sortable: true, sortValue: (b) => b.totalSent,
      render: (b) => <Money amount={b.totalSent} currency="INR" />,
    },
    {
      id: 'count', header: 'Payouts', numeric: true, width: '90px',
      sortable: true, sortValue: (b) => b.payoutCount,
      render: (b) => <span className="font-mono text-[13px] tabular-nums text-slate-600">{b.payoutCount}</span>,
    },
    {
      id: 'changes', header: '', width: '50px',
      render: (b) =>
        b.changeHistory.length > 0 ? (
          <span
            className="inline-flex items-center gap-1 text-amber-600"
            title={`${b.changeHistory.length} detail change(s) — review the audit trail`}
          >
            <History size={13} />
          </span>
        ) : null,
    },
  ];

  return (
    <div className="p-4 md:p-6 max-w-[1500px] mx-auto">
      <PageHeader
        title="Beneficiaries"
        description="Saved Indian payees. Every account is confirmed by penny-drop before it can receive money."
        action={
          <>
            <Button variant="secondary" size="sm" onClick={() => setImporting(true)} disabled={!editable}>
              <Upload size={14} /> Bulk import
            </Button>
            <Button size="sm" onClick={() => setAdding(true)} disabled={!editable}
              disabledReason={`Your role (${state.currentRole}) cannot add beneficiaries.`}>
              <Plus size={14} /> Add beneficiary
            </Button>
          </>
        }
      />

      <DataTable
        tableId="beneficiaries"
        columns={columns}
        rows={rows}
        rowKey={(b) => b.id}
        onRowClick={(b) => setParams({ id: b.id })}
        pageSize={20}
        toolbar={
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, account number or IFSC…"
                aria-label="Search beneficiaries"
                className="w-72 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => setShowDeleted(e.target.checked)}
                className="rounded border-slate-300"
              />
              Show removed
            </label>
          </div>
        }
        empty={
          <EmptyState
            icon={<Building2 size={20} />}
            title={search ? 'No beneficiaries match' : 'No beneficiaries yet'}
            body={
              search
                ? 'Nothing matched that search. Try a partial name, the last four digits of an account, or an IFSC.'
                : 'Add your first payee. Enter an IFSC and we fill in the bank and branch, then penny-drop confirms the account holder’s name before you can send.'
            }
            actionLabel={search ? 'Clear search' : 'Add beneficiary'}
            onAction={search ? () => setSearch('') : () => setAdding(true)}
          />
        }
      />

      {(adding || editing) && (
        <BeneficiaryForm
          existing={editing}
          onClose={() => { setAdding(false); setEditing(null); }}
        />
      )}

      {importing && <BulkImportModal onClose={() => setImporting(false)} />}

      <BeneficiaryDrawer
        beneficiary={selected}
        onClose={() => setParams({})}
        onEdit={(b) => { setParams({}); setEditing(b); }}
      />
    </div>
  );
}

// ─── Detail drawer ───────────────────────────────────────────────────────────
function BeneficiaryDrawer({
  beneficiary, onClose, onEdit,
}: { beneficiary: Beneficiary | null; onClose: () => void; onEdit: (b: Beneficiary) => void }) {
  const { state, dispatch } = useApp();
  if (!beneficiary) return null;

  const payouts = state.payouts.filter((p) => p.beneficiaryId === beneficiary.id);
  const editable = can(state.currentRole, 'beneficiaries') && state.currentRole !== 'readonly';

  const softDelete = () => {
    dispatch({ type: 'SOFT_DELETE_BENEFICIARY', id: beneficiary.id });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'beneficiary.removed', 'beneficiary', 'beneficiary', beneficiary.id,
        `Removed beneficiary ${beneficiary.name}`,
        { deleted: false }, { deleted: true },
      ),
    });
    onClose();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={beneficiary.name}
      subtitle={`${beneficiary.bankName} · ${beneficiary.branch}`}
      footer={
        editable && (
          <div className="flex items-center justify-between">
            <Button variant="secondary" size="sm" onClick={() => onEdit(beneficiary)}>Edit details</Button>
            {!beneficiary.deletedAt && (
              <Button variant="ghost" size="sm" onClick={softDelete} className="!text-red-600 hover:!bg-red-50">
                <Trash2 size={13} /> Remove
              </Button>
            )}
          </div>
        )
      }
    >
      <div className="px-6 py-5 space-y-5">
        {beneficiary.deletedAt && (
          <InlineNotice tone="info" title="This beneficiary has been removed">
            Removed {relativeTime(beneficiary.deletedAt)}. The record is retained because historical payouts
            reference it — beneficiaries are never hard-deleted.
          </InlineNotice>
        )}

        {beneficiary.verification.state === 'name_mismatch' && (
          <InlineNotice tone="warning" title="Name mismatch on this account">
            Penny-drop matched at {beneficiary.verification.nameMatchScore}%. The bank holds this account under{' '}
            <strong>{beneficiary.verification.nameOnAccount}</strong>, not <strong>{beneficiary.name}</strong>.
            Confirm before sending — a credit to the wrong account is difficult to recall.
          </InlineNotice>
        )}

        <Card>
          <SectionHeader title="Bank details" />
          <dl className="divide-y divide-slate-100">
            <KeyValue label="Account number">
              <span className="font-mono">{beneficiary.accountNumber}</span>
            </KeyValue>
            <KeyValue label="IFSC"><span className="font-mono">{beneficiary.ifsc}</span></KeyValue>
            <KeyValue label="Bank">{beneficiary.bankName}</KeyValue>
            <KeyValue label="Branch">{beneficiary.branch}</KeyValue>
            {beneficiary.relationship && <KeyValue label="Relationship">{beneficiary.relationship}</KeyValue>}
            {beneficiary.partnerRef && <KeyValue label="Your reference">{beneficiary.partnerRef}</KeyValue>}
            {beneficiary.tags.length > 0 && (
              <KeyValue label="Tags">
                <div className="flex gap-1.5">{beneficiary.tags.map((t) => <Tag key={t} tone="teal">{t}</Tag>)}</div>
              </KeyValue>
            )}
          </dl>
        </Card>

        <Card>
          <SectionHeader title="Verification history" />
          {beneficiary.verification.verifiedAt ? (
            <div className="flex items-start gap-3">
              <CheckCircle2
                size={16}
                className={beneficiary.verification.state === 'verified' ? 'text-emerald-600 mt-0.5' : 'text-amber-600 mt-0.5'}
              />
              <div>
                <p className="text-sm text-slate-800">
                  Penny-drop {beneficiary.verification.state === 'verified' ? 'confirmed' : 'returned a mismatch'} at{' '}
                  {beneficiary.verification.nameMatchScore}% name match
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bank returned “{beneficiary.verification.nameOnAccount}” ·{' '}
                  {formatDateTime(beneficiary.verification.verifiedAt, state.timezoneMode)}
                </p>
                {beneficiary.verification.reference && (
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Ref {beneficiary.verification.reference}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Not yet verified. Run penny-drop before this beneficiary can receive a payout.
            </p>
          )}
        </Card>

        {/* PRD §6.7 — detail changes are a classic fraud vector; make the trail obvious. */}
        {beneficiary.changeHistory.length > 0 && (
          <Card className="!border-amber-200 !bg-amber-50/40">
            <SectionHeader
              title="Detail changes"
              description="Bank detail changes are a common fraud vector. Every change is recorded here."
            />
            <ul className="space-y-3">
              {beneficiary.changeHistory.map((c) => (
                <li key={c.id} className="flex items-start gap-3">
                  <AlertTriangle size={14} className="text-amber-600 mt-0.5 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800">
                      <strong>{c.field}</strong> changed
                    </p>
                    <p className="text-xs font-mono text-slate-600 mt-0.5 break-all">
                      <span className="line-through text-slate-400">{c.from}</span>
                      {' → '}
                      <span className="text-slate-900">{c.to}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      by {c.by} · {formatDateTime(c.at, state.timezoneMode)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card padded={false}>
          <div className="px-5 pt-5">
            <SectionHeader title={`Payouts (${payouts.length})`} />
          </div>
          {payouts.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-slate-500">No payouts to this beneficiary yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {payouts.slice(0, 10).map((p) => (
                <li key={p.id}>
                  <Link to={`/console/payouts/${p.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <span className="font-mono text-[12px] text-slate-500 flex-1 min-w-0 truncate">{p.id}</span>
                    <span className="font-mono text-[13px] tabular-nums text-slate-800">
                      ₹{formatAmount(p.money.netInr, 'INR')}
                    </span>
                    <PayoutStatusPill status={p.status} size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Drawer>
  );
}

// ─── Add / edit form ─────────────────────────────────────────────────────────
function BeneficiaryForm({ existing, onClose }: { existing: Beneficiary | null; onClose: () => void }) {
  const { state, dispatch } = useApp();

  const [name, setName] = React.useState(existing?.name ?? '');
  const [accountNumber, setAccountNumber] = React.useState(existing?.accountNumber ?? '');
  const [ifsc, setIfsc] = React.useState(existing?.ifsc ?? '');
  const [relationship, setRelationship] = React.useState(existing?.relationship ?? '');
  const [partnerRef, setPartnerRef] = React.useState(existing?.partnerRef ?? '');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [verifying, setVerifying] = React.useState(false);
  const [verification, setVerification] = React.useState(existing?.verification ?? null);

  // IFSC lookup autofills bank and branch — PRD §6.5.
  const branch = React.useMemo(() => (isValidIfsc(ifsc) ? lookupIfsc(ifsc) : null), [ifsc]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Enter the beneficiary’s name as it appears on their bank account.';
    if (!isValidAccountNumber(accountNumber)) e.accountNumber = 'Indian account numbers are 9–18 digits.';
    if (!isValidIfsc(ifsc)) e.ifsc = 'IFSC is 4 letters, then 0, then 6 characters — e.g. HDFC0001234.';
    else if (!branch) e.ifsc = 'We do not recognise that bank code. Check the IFSC on a recent statement.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const runPennyDrop = () => {
    if (!validate()) return;
    setVerifying(true);
    setTimeout(() => {
      // The bank returns the name it holds; sometimes it differs from what was typed.
      const onAccount = Math.random() > 0.75
        ? name.split(' ').reverse().join(' ').toUpperCase()
        : name.toUpperCase();
      setVerification(pennyDropOutcome(name, onAccount));
      setVerifying(false);
    }, 1600);
  };

  const save = () => {
    if (!validate()) return;
    if (!verification) return;

    if (existing) {
      dispatch({
        type: 'UPDATE_BENEFICIARY',
        id: existing.id,
        changedBy: state.currentUserEmail,
        patch: {
          name: name.trim(),
          accountNumber: accountNumber.trim(),
          ifsc: ifsc.trim().toUpperCase(),
          bankName: branch!.bankName,
          branch: `${branch!.branch}, ${branch!.city}`,
          relationship: relationship.trim() || undefined,
          partnerRef: partnerRef.trim() || undefined,
          verification,
        },
      });
      dispatch({
        type: 'ADD_AUDIT',
        entry: auditEntry(
          state, 'beneficiary.updated', 'beneficiary', 'beneficiary', existing.id,
          `Updated beneficiary ${name}`,
          { name: existing.name, account_number: existing.accountNumber, ifsc: existing.ifsc },
          { name: name.trim(), account_number: accountNumber.trim(), ifsc: ifsc.trim().toUpperCase() },
        ),
      });
    } else {
      const id = makeId('ben');
      dispatch({
        type: 'ADD_BENEFICIARY',
        beneficiary: {
          id,
          partnerRef: partnerRef.trim() || undefined,
          name: name.trim(),
          accountNumber: accountNumber.trim(),
          ifsc: ifsc.trim().toUpperCase(),
          bankName: branch!.bankName,
          branch: `${branch!.branch}, ${branch!.city}`,
          relationship: relationship.trim() || undefined,
          verification,
          totalSent: 0,
          payoutCount: 0,
          changeHistory: [],
          tags: [],
          createdAt: new Date().toISOString(),
          createdBy: state.currentUserEmail,
        },
      });
      dispatch({
        type: 'ADD_AUDIT',
        entry: auditEntry(
          state, 'beneficiary.created', 'beneficiary', 'beneficiary', id,
          `Added beneficiary ${name}`, undefined,
          { name: name.trim(), ifsc: ifsc.trim().toUpperCase(), verification: verification.state },
        ),
      });
    }
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit beneficiary' : 'Add beneficiary'}
      subtitle="Penny-drop verification must pass before this account can receive money."
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={save}
            disabled={!verification || verification.state === 'failed'}
            disabledReason="Run penny-drop verification first."
          >
            {existing ? 'Save changes' : 'Add beneficiary'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {existing && (
          <InlineNotice tone="warning" title="Changing bank details is recorded">
            Any change to the name, account number or IFSC is written to this beneficiary’s change history and to
            the audit log, with your name against it.
          </InlineNotice>
        )}

        <Field label="Beneficiary name" required error={errors.name} hint="As it appears on their bank account.">
          <Input value={name} onChange={(e) => { setName(e.target.value); setVerification(null); }} invalid={!!errors.name} placeholder="e.g. Lakshmi Mehta" />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Account number" required error={errors.accountNumber}>
            <Input
              value={accountNumber}
              onChange={(e) => { setAccountNumber(e.target.value.replace(/\D/g, '')); setVerification(null); }}
              invalid={!!errors.accountNumber}
              inputMode="numeric"
              placeholder="9–18 digits"
            />
          </Field>

          <Field
            label="IFSC"
            required
            error={errors.ifsc}
            hint={branch ? `${branch.bankName} · ${branch.branch}, ${branch.city}` : 'We fill in the bank and branch for you.'}
          >
            <Input
              value={ifsc}
              onChange={(e) => { setIfsc(e.target.value.toUpperCase()); setVerification(null); }}
              invalid={!!errors.ifsc}
              placeholder="e.g. HDFC0001234"
              maxLength={11}
              className="font-mono"
            />
          </Field>

          <Field label="Relationship to sender" hint="Required at payout time for third-party transfers.">
            <Input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="e.g. Mother, Vendor" />
          </Field>

          <Field label="Your reference">
            <Input value={partnerRef} onChange={(e) => setPartnerRef(e.target.value)} placeholder="e.g. NB-BEN-2041" />
          </Field>
        </div>

        {/* Penny drop */}
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div>
              <p className="text-sm font-bold text-slate-900">Penny-drop verification</p>
              <p className="text-xs text-slate-500 mt-0.5">
                We deposit ₹1 and read back the name the bank holds for this account.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={runPennyDrop} disabled={verifying || !!verification}>
              {verifying ? <Loader2 size={13} className="animate-spin" /> : null}
              {verifying ? 'Verifying…' : verification ? 'Verified' : 'Run verification'}
            </Button>
          </div>

          {verification && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-3 mb-2">
                <VerificationPill state={verification.state} />
                <span className="text-xs text-slate-500">
                  {verification.nameMatchScore}% name match
                </span>
              </div>
              <p className="text-sm text-slate-700">
                The bank holds this account under{' '}
                <strong className="font-mono">{verification.nameOnAccount}</strong>.
              </p>
              {verification.state === 'name_mismatch' && (
                <p className="text-xs text-amber-700 mt-1.5">
                  That differs from the name you entered. You can still save, but confirm it is the right account
                  before sending — a credit to the wrong account is difficult to recall.
                </p>
              )}
              {verification.state === 'failed' && (
                <p className="text-xs text-red-700 mt-1.5">
                  {verification.failureReason} Check the account number and IFSC against a recent statement.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ─── Bulk import ─────────────────────────────────────────────────────────────
function BulkImportModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      open
      onClose={onClose}
      title="Bulk import beneficiaries"
      subtitle="CSV or XLSX. Every row is validated and penny-dropped before it is saved."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled disabledReason="Attach a file to continue.">Validate file</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center">
          <Upload size={22} className="mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-medium text-slate-700">Drop a CSV or XLSX here</p>
          <p className="text-xs text-slate-500 mt-1">Column names need not match exactly — you can map them next.</p>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-800">Beneficiary template</p>
            <p className="text-xs text-slate-500">name, account_number, ifsc, relationship, reference</p>
          </div>
          <Button variant="secondary" size="sm">Download template</Button>
        </div>
      </div>
    </Modal>
  );
}
