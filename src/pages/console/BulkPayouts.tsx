import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, Copy,
  Download, FileSpreadsheet, Loader2, Lock, Play, RotateCcw, Upload, X,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  BatchStatusPill, Button, Card, Drawer, EmptyState, Field, InlineNotice, Input,
  Modal, PageHeader, SectionHeader, Tabs, Tag,
} from '../../components/ui';
import {
  CORRIDORS, type BatchRow, type BulkBatch, type Corridor, type RowIssue,
} from '../../types';
import { formatAmount, formatBusinessDate, buildBreakdown } from '../../lib/money';
import { todaysRate } from '../../lib/fx';
import { isValidAccountNumber, isValidIfsc, lookupIfsc } from '../../lib/banking';
import { cutOffLabel } from '../../lib/time';
import { formatDateTime, relativeTime } from '../../lib/time';
import { can } from '../../lib/permissions';
import { batchId as makeBatchId } from '../../lib/ids';

export default function BulkPayouts() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<'batches' | 'templates'>('batches');
  const [uploading, setUploading] = React.useState(false);
  const [selected, setSelected] = React.useState<BulkBatch | null>(null);

  const pendingApproval = state.batches.filter((b) => b.status === 'pending_approval');

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Bulk payouts"
        description="Payroll runs and mass disbursements. Fix errors inline — you should never have to correct the spreadsheet and re-upload."
        action={
          <Button
            size="sm"
            onClick={() => setUploading(true)}
            disabled={!can(state.currentRole, 'payouts.create')}
            disabledReason={`Your role (${state.currentRole}) cannot create batches.`}
          >
            <Upload size={14} /> New batch
          </Button>
        }
      />

      {pendingApproval.length > 0 && (
        <div className="mb-5">
          <InlineNotice
            tone="warning"
            title={`${pendingApproval.length} batch${pendingApproval.length === 1 ? '' : 'es'} awaiting approval`}
          >
            Above the maker-checker threshold of{' '}
            {formatAmount(state.organisation!.limits.makerCheckerThreshold, state.organisation!.limits.currency)}{' '}
            {state.organisation!.limits.currency}. An approver other than the uploader must sign off.
          </InlineNotice>
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'batches' as const, label: 'Batches', count: state.batches.length },
          { id: 'templates' as const, label: 'Recurring templates', count: state.templates.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'batches' && (
        state.batches.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck size={20} />}
            title="No batches yet"
            body="Upload a CSV or XLSX of beneficiaries and amounts. We validate every row, let you fix problems inline, then run the whole batch behind a single approval."
            actionLabel="Upload your first batch"
            onAction={() => setUploading(true)}
          />
        ) : (
          <div className="space-y-4">
            {state.batches.map((b) => (
              <BatchCard key={b.id} batch={b} onOpen={() => setSelected(b)} />
            ))}
          </div>
        )
      )}

      {tab === 'templates' && <TemplatesTab />}

      {uploading && <UploadWizard onClose={() => setUploading(false)} />}

      {selected && (
        <BatchDrawer
          batch={state.batches.find((b) => b.id === selected.id) ?? selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

// ─── Batch card ──────────────────────────────────────────────────────────────
function BatchCard({ batch, onOpen }: { batch: BulkBatch; onOpen: () => void }) {
  const { state, dispatch } = useApp();
  const org = state.organisation!;

  const isApprover = can(state.currentRole, 'payouts.approve');
  // Maker-checker: the uploader may not approve their own batch above threshold.
  const isUploader = batch.uploadedBy === state.currentUserEmail;
  const needsApproval = batch.totalSendAmount > batch.approvalThreshold;
  const canApprove = isApprover && (!isUploader || !needsApproval);

  const progress = batch.rows.length
    ? ((batch.paidCount + batch.failedCount) / batch.rows.length) * 100
    : 0;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1">
            <h3 className="text-base font-bold text-slate-900">{batch.name}</h3>
            <BatchStatusPill status={batch.status} />
            {batch.templateId && <Tag tone="teal">recurring</Tag>}
          </div>
          <p className="text-xs text-slate-500">
            {CORRIDORS[batch.corridor].shortLabel} · {batch.rows.length} rows · uploaded by {batch.uploadedBy} ·{' '}
            <span title={formatDateTime(batch.uploadedAt, state.timezoneMode)}>{relativeTime(batch.uploadedAt)}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {batch.status === 'pending_approval' && (
            <Button
              size="sm"
              onClick={() => {
                dispatch({
                  type: 'UPDATE_BATCH',
                  id: batch.id,
                  patch: { status: 'approved', approvedBy: state.currentUserEmail, approvedAt: new Date().toISOString() },
                });
                dispatch({
                  type: 'ADD_AUDIT',
                  entry: auditEntry(
                    state, 'batch.approved', 'batch', 'batch', batch.id,
                    `Approved ${batch.name} — ${batch.rows.length} rows, ${formatAmount(batch.totalSendAmount, batch.sendCurrency)} ${batch.sendCurrency}`,
                    { status: 'pending_approval' },
                    { status: 'approved', approved_by: state.currentUserEmail },
                  ),
                });
              }}
              disabled={!canApprove}
              disabledReason={
                isUploader && needsApproval
                  ? 'You uploaded this batch. Maker-checker requires a different approver above the threshold.'
                  : `Your role (${state.currentRole}) cannot approve batches.`
              }
            >
              <CheckCircle2 size={13} /> Approve
            </Button>
          )}
          {batch.status === 'approved' && (
            <Button size="sm" onClick={() => executeBatch(batch, dispatch, state)}>
              <Play size={13} /> Execute
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onOpen}>
            View rows <ArrowRight size={13} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pb-4 border-b border-slate-100">
        <Stat label="Total send" value={`${formatAmount(batch.totalSendAmount, batch.sendCurrency)} ${batch.sendCurrency}`} />
        <Stat label="Total receive" value={`₹${formatAmount(batch.totalNetInr, 'INR', 0)}`} />
        <Stat
          label="Rate applied"
          value={`₹${formatAmount(batch.fxRate, 'INR', 4)}`}
          hint={formatBusinessDate(batch.fxRateDate)}
        />
        <Stat label="Fees" value={`${formatAmount(batch.totalFees, batch.sendCurrency)} ${batch.sendCurrency}`} />
        <Stat label="Beneficiaries" value={String(batch.rows.length)} />
      </div>

      {(batch.status === 'executing' || batch.paidCount > 0 || batch.failedCount > 0) && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-600">
              {batch.paidCount} paid
              {batch.failedCount > 0 && <span className="text-red-600"> · {batch.failedCount} failed</span>}
            </span>
            <span className="text-slate-400 tabular-nums">{progress.toFixed(0)}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${(batch.paidCount / batch.rows.length) * 100}%` }}
            />
            <div
              className="h-full bg-red-400 transition-all"
              style={{ width: `${(batch.failedCount / batch.rows.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {batch.approvedBy && (
        <p className="text-[11px] text-slate-400 mt-3 inline-flex items-center gap-1.5">
          <Lock size={11} /> Approved by {batch.approvedBy} ·{' '}
          {formatDateTime(batch.approvedAt!, state.timezoneMode)}
        </p>
      )}
    </Card>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm font-bold text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-slate-400 mt-0.5">{hint}</p>}
    </div>
  );
}

// ─── Execution ───────────────────────────────────────────────────────────────
function executeBatch(
  batch: BulkBatch,
  dispatch: React.Dispatch<import('../../context/AppContext').Action>,
  state: import('../../context/AppContext').AppState,
) {
  dispatch({ type: 'UPDATE_BATCH', id: batch.id, patch: { status: 'executing', executedAt: new Date().toISOString() } });

  const rows = [...batch.rows];
  let paid = 0;
  let failed = 0;

  rows.forEach((row, i) => {
    setTimeout(() => {
      // Partial failure must not block the rest of the batch.
      const ok = Math.random() > 0.1;
      if (ok) paid += 1; else failed += 1;
      rows[i] = {
        ...row,
        status: ok ? 'paid' : 'failed',
        utr: ok ? `PI42${Date.now().toString().slice(-13)}` : undefined,
        error: ok ? undefined : 'Beneficiary bank rejected the credit: account name mismatch at the branch.',
      };

      const done = i === rows.length - 1;
      dispatch({
        type: 'UPDATE_BATCH',
        id: batch.id,
        patch: {
          rows: [...rows],
          paidCount: paid,
          failedCount: failed,
          ...(done
            ? {
                status: failed === 0 ? ('completed' as const) : paid === 0 ? ('failed' as const) : ('partial' as const),
                completedAt: new Date().toISOString(),
              }
            : {}),
        },
      });

      if (done) {
        dispatch({
          type: 'ADD_AUDIT',
          entry: auditEntry(
            state, 'batch.completed', 'batch', 'batch', batch.id,
            `Batch finished — ${paid} paid, ${failed} failed`,
            { status: 'executing' },
            { paid, failed },
          ),
        });
      }
    }, 700 * (i + 1));
  });
}

// ─── Upload wizard ───────────────────────────────────────────────────────────
type WizardStep = 'upload' | 'map' | 'validate' | 'review';

interface DraftRow extends BatchRow {
  _rawName: string;
}

export function validateRow(
  row: { beneficiaryName: string; accountNumber: string; ifsc: string; amount: number },
  perTxnLimit: number,
  seenInBatch: Set<string>,
  recentKeys: Set<string>,
): RowIssue[] {
  const issues: RowIssue[] = [];

  if (!row.beneficiaryName.trim()) {
    issues.push({ level: 'error', field: 'beneficiaryName', message: 'Beneficiary name is required.' });
  }
  if (!isValidAccountNumber(row.accountNumber)) {
    issues.push({ level: 'error', field: 'accountNumber', message: 'Account number must be 9–18 digits.' });
  }
  if (!isValidIfsc(row.ifsc)) {
    issues.push({ level: 'error', field: 'ifsc', message: 'IFSC must be 4 letters, then 0, then 6 characters.' });
  } else if (!lookupIfsc(row.ifsc)) {
    issues.push({ level: 'error', field: 'ifsc', message: 'Unrecognised bank code — check against a recent statement.' });
  }
  if (!row.amount || row.amount <= 0) {
    issues.push({ level: 'error', field: 'amount', message: 'Amount must be greater than zero.' });
  } else if (row.amount > perTxnLimit) {
    issues.push({ level: 'error', field: 'amount', message: `Above your per-transaction limit of ${perTxnLimit.toLocaleString()}.` });
  }

  // Duplicate within this batch.
  const key = `${row.accountNumber}|${row.ifsc}|${row.amount}`;
  if (seenInBatch.has(key)) {
    issues.push({ level: 'warning', field: 'accountNumber', message: 'Duplicate of another row in this batch — same account and amount.' });
  }
  // Duplicate against recent batches — catching a double payroll run.
  if (recentKeys.has(key)) {
    issues.push({
      level: 'warning',
      field: 'accountNumber',
      message: 'Same account and amount was paid in a recent batch. Check this is not a repeated payroll run.',
    });
  }

  return issues;
}

function UploadWizard({ onClose }: { onClose: () => void }) {
  const { state, dispatch, activeBeneficiaries } = useApp();
  const org = state.organisation!;

  const [step, setStep] = React.useState<WizardStep>('upload');
  const [corridor, setCorridor] = React.useState<Corridor>('US_IN');
  const [name, setName] = React.useState('');
  const [rows, setRows] = React.useState<DraftRow[]>([]);
  const [processing, setProcessing] = React.useState(false);

  const rate = todaysRate(state.fxArchive, corridor);
  const sendCurrency = CORRIDORS[corridor].sendCurrency;

  // Keys from batches executed in the last 20 days, for duplicate detection.
  const recentKeys = React.useMemo(() => {
    const cutoff = Date.now() - 20 * 86_400_000;
    const keys = new Set<string>();
    state.batches
      .filter((b) => new Date(b.uploadedAt).getTime() > cutoff)
      .forEach((b) => b.rows.forEach((r) => keys.add(`${r.accountNumber}|${r.ifsc}|${r.amount}`)));
    return keys;
  }, [state.batches]);

  const revalidate = React.useCallback(
    (draft: DraftRow[]) => {
      const seen = new Set<string>();
      return draft.map((r) => {
        const issues = validateRow(r, org.limits.perTransaction, seen, recentKeys);
        seen.add(`${r.accountNumber}|${r.ifsc}|${r.amount}`);
        return { ...r, issues };
      });
    },
    [org.limits.perTransaction, recentKeys],
  );

  // A sample file, standing in for a real upload.
  const loadSample = () => {
    setProcessing(true);
    setTimeout(() => {
      const base = activeBeneficiaries.slice(0, 8);
      const amounts = [5400, 3100, 4700, 2900, 3800, 6200, 5400, 92000];
      const draft: DraftRow[] = base.map((b, i) => ({
        rowId: `row_${i + 1}`,
        lineNo: i + 2,
        beneficiaryName: i === 6 ? '' : b.name,
        _rawName: b.name,
        accountNumber: i === 5 ? '12345' : b.accountNumber,
        ifsc: i === 4 ? 'XXXX0999999' : b.ifsc,
        amount: amounts[i],
        reference: `MAR-2026-SAL-${100 + i}`,
        issues: [],
        status: 'pending',
      }));
      setRows(revalidate(draft));
      setName(`${new Date().toLocaleString('en-GB', { month: 'long', year: 'numeric' })} — India payroll`);
      setProcessing(false);
      setStep('validate');
    }, 1200);
  };

  const updateRow = (rowId: string, patch: Partial<DraftRow>) => {
    setRows((prev) => revalidate(prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r))));
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => revalidate(prev.filter((r) => r.rowId !== rowId)));
  };

  const errorCount = rows.filter((r) => r.issues.some((i) => i.level === 'error')).length;
  const warningCount = rows.filter((r) => r.issues.some((i) => i.level === 'warning')).length;
  const validCount = rows.length - errorCount;

  const totals = React.useMemo(() => {
    if (!rate) return null;
    const valid = rows.filter((r) => !r.issues.some((i) => i.level === 'error'));
    const totalSend = valid.reduce((s, r) => s + r.amount, 0);
    const bd = buildBreakdown({
      sendAmount: totalSend,
      sendCurrency,
      rate: rate.rate,
      rateDate: rate.businessDate,
      pi42FeePct: org.feeSchedule.percentage,
      pi42FixedFee: org.feeSchedule.fixedFee * valid.length,
      tdsPct: 0.001,
    });
    return { totalSend, breakdown: bd, count: valid.length };
  }, [rows, rate, sendCurrency, org.feeSchedule]);

  const submit = () => {
    if (!totals || !rate) return;
    const id = makeBatchId();
    const needsApproval = totals.totalSend > org.limits.makerCheckerThreshold;

    const batch: BulkBatch = {
      id,
      name: name.trim() || 'Untitled batch',
      corridor,
      status: needsApproval ? 'pending_approval' : 'approved',
      rows: rows
        .filter((r) => !r.issues.some((i) => i.level === 'error'))
        .map(({ _rawName, ...r }) => { void _rawName; return r; }),
      totalSendAmount: totals.totalSend,
      sendCurrency,
      totalNetInr: totals.breakdown.netInr,
      totalFees: totals.breakdown.pi42Fee + totals.breakdown.partnerFee,
      fxRate: rate.rate,
      fxRateDate: rate.businessDate,
      validCount: totals.count,
      warningCount,
      errorCount: 0,
      paidCount: 0,
      failedCount: 0,
      uploadedBy: state.currentUserEmail,
      uploadedAt: new Date().toISOString(),
      approvalThreshold: org.limits.makerCheckerThreshold,
      fileName: 'march-2026-payroll.csv',
    };

    dispatch({ type: 'ADD_BATCH', batch });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'batch.created', 'batch', 'batch', id,
        `Created batch "${batch.name}" — ${batch.rows.length} rows, ${formatAmount(totals.totalSend, sendCurrency)} ${sendCurrency}`,
        undefined,
        { rows: batch.rows.length, total: totals.totalSend, status: batch.status },
      ),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      width="xl"
      title="New bulk batch"
      subtitle={
        step === 'validate'
          ? 'Fix any problems right here — you should not have to correct the spreadsheet and re-upload.'
          : 'Upload → Validate → Review → Approve → Execute'
      }
      footer={
        <div className="flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {step === 'validate' && (
              <span>
                <strong className="text-emerald-700">{validCount} valid</strong>
                {warningCount > 0 && <span className="text-amber-700"> · {warningCount} warnings</span>}
                {errorCount > 0 && <span className="text-red-700"> · {errorCount} errors</span>}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            {step === 'validate' && (
              <Button
                size="sm"
                onClick={() => setStep('review')}
                disabled={errorCount > 0 || validCount === 0}
                disabledReason={errorCount > 0 ? `Fix ${errorCount} row error(s) first, or remove those rows.` : 'No valid rows.'}
              >
                Review totals <ArrowRight size={13} />
              </Button>
            )}
            {step === 'review' && (
              <Button size="sm" onClick={submit}>
                {totals && totals.totalSend > org.limits.makerCheckerThreshold ? 'Send for approval' : 'Create batch'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {step === 'upload' && (
        <div className="space-y-4">
          <Field label="Corridor" required>
            <select
              value={corridor}
              onChange={(e) => setCorridor(e.target.value as Corridor)}
              className="input-field"
            >
              {org.corridorsEnabled.map((c) => (
                <option key={c} value={c}>{CORRIDORS[c].originFlag} {CORRIDORS[c].label}</option>
              ))}
            </select>
          </Field>

          <button
            onClick={loadSample}
            disabled={processing}
            className="w-full rounded-xl border-2 border-dashed border-slate-300 hover:border-brand-400 p-10 text-center transition-colors"
          >
            {processing ? (
              <Loader2 size={22} className="mx-auto text-brand-600 animate-spin mb-2" />
            ) : (
              <Upload size={22} className="mx-auto text-slate-400 mb-2" />
            )}
            <p className="text-sm font-medium text-slate-700">
              {processing ? 'Validating rows…' : 'Drop a CSV or XLSX here'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Column names need not match exactly — you can map them in the next step.
            </p>
          </button>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-800 flex items-center gap-2">
                <FileSpreadsheet size={14} /> Payout template
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                beneficiary_name, account_number, ifsc, amount, reference
              </p>
            </div>
            <Button variant="secondary" size="sm"><Download size={13} /> Download</Button>
          </div>

          <InlineNotice tone="info" title="What we check">
            IFSC format and existence, account number format, name presence, per-rail amount limits, duplicates
            inside the batch, and duplicates against batches from the last 20 days — which is what catches a
            double payroll run before it goes out.
          </InlineNotice>
        </div>
      )}

      {step === 'validate' && (
        <div className="space-y-4">
          <Field label="Batch name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <div className="flex items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 size={14} /> {validCount} valid
            </span>
            {warningCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                <AlertTriangle size={14} /> {warningCount} warnings
              </span>
            )}
            {errorCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                <X size={14} /> {errorCount} errors
              </span>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 w-12">Line</th>
                  <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Beneficiary</th>
                  <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Account</th>
                  <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">IFSC</th>
                  <th className="px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Amount</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const hasError = r.issues.some((i) => i.level === 'error');
                  const hasWarning = r.issues.some((i) => i.level === 'warning');
                  const fieldIssue = (f: string) => r.issues.find((i) => i.field === f);
                  return (
                    <React.Fragment key={r.rowId}>
                      <tr className={clsx(hasError && 'bg-red-50/60', !hasError && hasWarning && 'bg-amber-50/50')}>
                        <td className="px-3 py-2 text-[11px] text-slate-400 tabular-nums">{r.lineNo}</td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.beneficiaryName}
                            onChange={(e) => updateRow(r.rowId, { beneficiaryName: e.target.value })}
                            className={clsx(
                              'w-full rounded border px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-500',
                              fieldIssue('beneficiaryName') ? 'border-red-300 bg-white' : 'border-transparent bg-transparent hover:border-slate-200',
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.accountNumber}
                            onChange={(e) => updateRow(r.rowId, { accountNumber: e.target.value.replace(/\D/g, '') })}
                            className={clsx(
                              'w-full rounded border px-2 py-1 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-brand-500',
                              fieldIssue('accountNumber')?.level === 'error' ? 'border-red-300 bg-white' : 'border-transparent bg-transparent hover:border-slate-200',
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.ifsc}
                            onChange={(e) => updateRow(r.rowId, { ifsc: e.target.value.toUpperCase() })}
                            maxLength={11}
                            className={clsx(
                              'w-full rounded border px-2 py-1 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-brand-500',
                              fieldIssue('ifsc') ? 'border-red-300 bg-white' : 'border-transparent bg-transparent hover:border-slate-200',
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            value={r.amount}
                            onChange={(e) => updateRow(r.rowId, { amount: Number(e.target.value) })}
                            className={clsx(
                              'w-full rounded border px-2 py-1 text-xs font-mono text-right focus:outline-none focus:ring-1 focus:ring-brand-500',
                              fieldIssue('amount') ? 'border-red-300 bg-white' : 'border-transparent bg-transparent hover:border-slate-200',
                            )}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <button
                            onClick={() => removeRow(r.rowId)}
                            className="text-slate-300 hover:text-red-600 p-0.5"
                            aria-label={`Remove line ${r.lineNo}`}
                          >
                            <X size={13} />
                          </button>
                        </td>
                      </tr>
                      {r.issues.length > 0 && (
                        <tr className={clsx(hasError ? 'bg-red-50/60' : 'bg-amber-50/50')}>
                          <td />
                          <td colSpan={5} className="px-3 pb-2">
                            {r.issues.map((iss, k) => (
                              <p
                                key={k}
                                className={clsx(
                                  'text-[11px] flex items-start gap-1.5',
                                  iss.level === 'error' ? 'text-red-700' : 'text-amber-700',
                                )}
                              >
                                <AlertTriangle size={10} className="mt-0.5 flex-shrink-0" />
                                {iss.message}
                              </p>
                            ))}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 'review' && totals && rate && (
        <div className="space-y-5">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              This is the figure your approver signs off on
            </h3>
            <dl className="space-y-2.5">
              {[
                ['Beneficiaries', String(totals.count), false],
                ['Total send amount', `${formatAmount(totals.totalSend, sendCurrency)} ${sendCurrency}`, false],
                ['Pi42 fees', `${formatAmount(totals.breakdown.pi42Fee, sendCurrency)} ${sendCurrency}`, false],
                ['Rate applied', `₹${formatAmount(rate.rate, 'INR', 4)} · ${formatBusinessDate(rate.businessDate)}`, false],
                ['Taxes (TDS)', `₹${formatAmount(totals.breakdown.taxes, 'INR')}`, false],
                ['Total beneficiaries receive', `₹${formatAmount(totals.breakdown.netInr, 'INR')}`, true],
              ].map(([label, value, strong]) => (
                <div key={label as string} className="flex items-baseline justify-between gap-4">
                  <dt className={clsx('text-sm', strong ? 'font-bold text-slate-900' : 'text-slate-600')}>{label}</dt>
                  <dd className={clsx('font-mono tabular-nums', strong ? 'text-lg font-bold text-slate-900' : 'text-sm text-slate-800')}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <InlineNotice tone="info" title="The number will not move before execution">
            Because the rate is fixed for the business day, the approver sees the same figure at approval as at
            execution — provided the batch executes before today's cut-off at {cutOffLabel(corridor)}.
          </InlineNotice>

          {totals.totalSend > org.limits.makerCheckerThreshold && (
            <InlineNotice tone="warning" title="Maker-checker applies">
              This batch is above your threshold of{' '}
              {formatAmount(org.limits.makerCheckerThreshold, org.limits.currency)} {org.limits.currency}. It will
              be created in <strong>Pending approval</strong> and an approver other than you must sign off before
              it can execute.
            </InlineNotice>
          )}

          {warningCount > 0 && (
            <InlineNotice tone="warning" title={`${warningCount} row${warningCount === 1 ? '' : 's'} carry a warning`}>
              These will still be paid. Most often this means the same account and amount appeared in a recent
              batch — worth a second look before you approve.
            </InlineNotice>
          )}
        </div>
      )}
    </Modal>
  );
}

// ─── Batch drawer ────────────────────────────────────────────────────────────
function BatchDrawer({ batch, onClose }: { batch: BulkBatch; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const failed = batch.rows.filter((r) => r.status === 'failed');

  const retryFailed = () => {
    const rows = batch.rows.map((r) => (r.status === 'failed' ? { ...r, status: 'pending' as const, error: undefined } : r));
    dispatch({
      type: 'UPDATE_BATCH',
      id: batch.id,
      patch: { rows, status: 'approved', failedCount: 0 },
    });
  };

  const exportBatch = () => {
    const header = ['line', 'beneficiary_name', 'account_number', 'ifsc', 'amount', 'status', 'utr', 'error'];
    const lines = batch.rows.map((r) => [
      r.lineNo, r.beneficiaryName, r.accountNumber, r.ifsc, r.amount, r.status, r.utr ?? '', r.error ?? '',
    ]);
    const csv = [header, ...lines].map((row) => row.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${batch.id}-rows.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Drawer
      open
      onClose={onClose}
      width="xl"
      title={batch.name}
      subtitle={`${batch.rows.length} rows · ${formatAmount(batch.totalSendAmount, batch.sendCurrency)} ${batch.sendCurrency}`}
      footer={
        <div className="flex items-center justify-between">
          <Button variant="secondary" size="sm" onClick={exportBatch}>
            <Download size={13} /> Export batch
          </Button>
          {failed.length > 0 && (
            <Button size="sm" onClick={retryFailed}>
              <RotateCcw size={13} /> Retry {failed.length} failed row{failed.length === 1 ? '' : 's'}
            </Button>
          )}
        </div>
      }
    >
      <div className="px-6 py-5">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200">
            <tr>
              <th className="px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Line</th>
              <th className="px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Beneficiary</th>
              <th className="px-2 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Amount</th>
              <th className="px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
              <th className="px-2 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">UTR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {batch.rows.map((r) => (
              <React.Fragment key={r.rowId}>
                <tr className={clsx(r.status === 'failed' && 'bg-red-50/50')}>
                  <td className="px-2 py-2.5 text-[11px] text-slate-400 tabular-nums">{r.lineNo}</td>
                  <td className="px-2 py-2.5">
                    <p className="text-slate-900">{r.beneficiaryName}</p>
                    <p className="text-[11px] text-slate-400 font-mono">••••{r.accountNumber.slice(-4)} · {r.ifsc}</p>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono text-[13px] tabular-nums text-slate-800">
                    {formatAmount(r.amount, batch.sendCurrency)}
                  </td>
                  <td className="px-2 py-2.5">
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                        r.status === 'paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : r.status === 'failed' ? 'bg-red-50 text-red-700 border-red-200'
                          : r.status === 'processing' ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200',
                      )}
                    >
                      {r.status === 'paid' ? '●' : r.status === 'failed' ? '✕' : '○'} {r.status}
                    </span>
                  </td>
                  <td className="px-2 py-2.5">
                    {r.utr ? (
                      <span className="font-mono text-[11px] text-slate-600">{r.utr}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
                {r.error && (
                  <tr className="bg-red-50/50">
                    <td />
                    <td colSpan={4} className="px-2 pb-2.5">
                      <p className="text-[11px] text-red-700 flex items-start gap-1.5">
                        <AlertTriangle size={10} className="mt-0.5 flex-shrink-0" /> {r.error}
                      </p>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-400 mt-4">
          A partial failure never blocks the rest of a batch. Retry only the failed rows — the successful ones are
          not resent.
        </p>
      </div>
    </Drawer>
  );
}

// ─── Templates ───────────────────────────────────────────────────────────────
function TemplatesTab() {
  const { state } = useApp();

  if (state.templates.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock size={20} />}
        title="No recurring templates"
        body="Save a batch as a template to reuse the same beneficiary list every month with different amounts. Payroll rarely changes who gets paid — only how much."
      />
    );
  }

  return (
    <div className="space-y-4">
      {state.templates.map((t) => (
        <Card key={t.id}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-1">{t.name}</h3>
              <p className="text-xs text-slate-500">
                {CORRIDORS[t.corridor].shortLabel} · {t.beneficiaryIds.length} beneficiaries ·{' '}
                {t.schedule}{t.dayOfMonth ? ` on day ${t.dayOfMonth}` : ''}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                {t.nextRunAt
                  ? `Next run ${formatDateTime(t.nextRunAt, state.timezoneMode)}`
                  : 'Runs only when you trigger it'}
                {t.lastRunAt && <> · last run {relativeTime(t.lastRunAt)}</>}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm"><Copy size={13} /> Reuse with new amounts</Button>
              <Button size="sm"><Play size={13} /> Run now</Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
