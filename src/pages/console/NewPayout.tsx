import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Building2, CheckCircle2, Clock, Loader2,
  Search, ShieldAlert, User, Users,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, Field, InlineNotice, Input, PageHeader, Select, Textarea,
  VerificationPill, KycStatusPill,
} from '../../components/ui';
import {
  CORRIDORS, PAYOUT_TYPES, RAILS, type Corridor, type Payout, type PayoutType,
  type Rail, type Beneficiary, type Sender,
} from '../../types';
import { buildBreakdown, reverseQuote, formatAmount, formatBusinessDate, breakdownLines } from '../../lib/money';
import { todaysRate } from '../../lib/fx';
import { selectRail, purposeCodeFor } from '../../lib/banking';
import { cutOffLabel, effectiveBusinessDay, expectedCompletion, isPastCutOff } from '../../lib/time';
import { payoutId as makePayoutId } from '../../lib/ids';

type Step = 'type' | 'sender' | 'beneficiary' | 'amount' | 'review';

const STEPS: { id: Step; label: string }[] = [
  { id: 'type', label: 'Type' },
  { id: 'sender', label: 'Sender' },
  { id: 'beneficiary', label: 'Beneficiary' },
  { id: 'amount', label: 'Amount' },
  { id: 'review', label: 'Review' },
];

export default function NewPayout() {
  const { state, dispatch, activeBeneficiaries } = useApp();
  const navigate = useNavigate();
  const org = state.organisation!;

  const [step, setStep] = React.useState<Step>('type');
  const [type, setType] = React.useState<PayoutType | null>(null);
  const [corridor, setCorridor] = React.useState<Corridor>('US_IN');
  const [senderId, setSenderId] = React.useState('');
  const [beneficiaryId, setBeneficiaryId] = React.useState('');
  const [relationship, setRelationship] = React.useState('');
  const [fixSide, setFixSide] = React.useState<'send' | 'receive'>('send');
  const [sendAmount, setSendAmount] = React.useState('');
  const [receiveAmount, setReceiveAmount] = React.useState('');
  const [reference, setReference] = React.useState('');
  const [invoiceRef, setInvoiceRef] = React.useState('');
  const [railOverride, setRailOverride] = React.useState<Rail | null>(null);
  const [senderSearch, setSenderSearch] = React.useState('');
  const [benSearch, setBenSearch] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  // PRD §6.5 — crossing the cut-off mid-flow must pause and re-acknowledge.
  const [cutOffAtStart] = React.useState(() => isPastCutOff(new Date(), 'US_IN'));
  const [repriceAcknowledged, setRepriceAcknowledged] = React.useState(false);
  const crossedCutOff = React.useMemo(
    () => !cutOffAtStart && isPastCutOff(new Date(), corridor),
    [cutOffAtStart, corridor],
  );

  const sender = state.senders.find((s) => s.id === senderId);
  const beneficiary = activeBeneficiaries.find((b) => b.id === beneficiaryId);
  const rate = todaysRate(state.fxArchive, corridor);
  const holiday = effectiveBusinessDay(new Date(), corridor);
  const sendCurrency = CORRIDORS[corridor].sendCurrency;

  const breakdown = React.useMemo(() => {
    if (!rate) return null;
    const common = {
      sendCurrency,
      rate: rate.rate,
      rateDate: rate.businessDate,
      pi42FeePct: org.feeSchedule.percentage,
      pi42FixedFee: org.feeSchedule.fixedFee,
      partnerFee: 0,
      tdsPct: 0.001,
    };
    if (fixSide === 'receive') {
      const target = Number(receiveAmount);
      if (!target || Number.isNaN(target)) return null;
      return reverseQuote(target, common);
    }
    const amt = Number(sendAmount);
    if (!amt || Number.isNaN(amt)) return null;
    return buildBreakdown({ ...common, sendAmount: amt });
  }, [rate, sendAmount, receiveAmount, fixSide, sendCurrency, org.feeSchedule]);

  const railChoice = React.useMemo(
    () => (breakdown ? selectRail(breakdown.netInr) : null),
    [breakdown],
  );
  const effectiveRail = railOverride ?? railChoice?.rail ?? 'NEFT';

  // ── Step gating ────────────────────────────────────────────────────────────
  const blockers: Record<Step, string | null> = {
    type: type ? null : 'Choose what kind of payout this is.',
    sender: !sender
      ? 'Select a sender.'
      : sender.kycStatus !== 'approved'
      ? `${sender.name}'s KYC is ${sender.kycStatus.replace('_', ' ')}. A payout cannot be created until it is approved.`
      : null,
    beneficiary: !beneficiary
      ? 'Select a beneficiary.'
      : beneficiary.verification.state === 'unverified' || beneficiary.verification.state === 'failed'
      ? 'This beneficiary has not passed penny-drop verification.'
      : type === 'third_party' && !relationship.trim()
      ? 'A declared relationship is required for third-party payouts.'
      : null,
    amount: !breakdown
      ? 'Enter an amount.'
      : breakdown.sendAmount > (sender?.limits.perTransaction ?? Infinity)
      ? `Above ${sender?.name}'s per-transaction limit of ${formatAmount(sender!.limits.perTransaction, sendCurrency)} ${sendCurrency}.`
      : type === 'business' && !invoiceRef.trim()
      ? 'An invoice reference is required for business payments.'
      : null,
    review: crossedCutOff && !repriceAcknowledged
      ? 'Acknowledge the new rate before confirming.'
      : null,
  };

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const canAdvance = blockers[step] === null;

  const next = () => {
    if (!canAdvance) return;
    const i = STEPS.findIndex((s) => s.id === step);
    if (i < STEPS.length - 1) setStep(STEPS[i + 1].id);
  };
  const back = () => {
    const i = STEPS.findIndex((s) => s.id === step);
    if (i > 0) setStep(STEPS[i - 1].id);
  };

  const submit = () => {
    if (!breakdown || !sender || !beneficiary || !type || !rate) return;
    setSubmitting(true);

    const id = makePayoutId();
    const nowIso = new Date().toISOString();

    const payout: Payout = {
      id,
      partnerRef: reference.trim() || undefined,
      corridor,
      type,
      senderId: sender.id,
      senderName: sender.name,
      beneficiaryId: beneficiary.id,
      beneficiaryName: beneficiary.name,
      beneficiaryAccountLast4: beneficiary.accountNumber.slice(-4),
      beneficiaryIfsc: beneficiary.ifsc,
      beneficiaryBank: beneficiary.bankName,
      declaredRelationship: type === 'third_party' ? relationship.trim() : undefined,
      money: breakdown,
      status: 'created',
      rail: effectiveRail,
      railOverridden: railOverride !== null,
      expectedCompletionAt: expectedCompletion(new Date(), corridor, effectiveRail).toISOString(),
      timeline: [
        {
          id: `tl_created_${Date.now()}`,
          status: 'created',
          at: nowIso,
          actor: 'user',
          actorName: state.currentUserEmail,
          note: 'Payout created via Console.',
        },
      ],
      documents: [],
      notes: [],
      screeningStatus: 'clear',
      holdIds: [],
      invoiceRef: type === 'business' ? invoiceRef.trim() : undefined,
      purposeCode: purposeCodeFor(type),
      tags: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: state.currentUserEmail,
    };

    dispatch({ type: 'ADD_PAYOUT', payout });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'payout.created', 'payout', 'payout', id,
        `Created a ${PAYOUT_TYPES[type].label.toLowerCase()} payout of ${formatAmount(breakdown.sendAmount, sendCurrency)} ${sendCurrency} to ${beneficiary.name}`,
        undefined,
        { status: 'created', send_amount: breakdown.sendAmount, corridor, rail: effectiveRail, purpose_code: payout.purposeCode },
      ),
    });

    // Advance through the customer-visible states.
    runProgression(id, dispatch);

    setTimeout(() => navigate(`/console/payouts/${id}`), 400);
  };

  const filteredSenders = state.senders.filter(
    (s) => s.corridor === corridor && s.name.toLowerCase().includes(senderSearch.toLowerCase()),
  );
  const filteredBens = activeBeneficiaries.filter((b) =>
    `${b.name} ${b.accountNumber} ${b.ifsc}`.toLowerCase().includes(benSearch.toLowerCase()),
  );

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <button
        onClick={() => navigate('/console/payouts')}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4"
      >
        <ArrowLeft size={15} /> Cancel and return to payouts
      </button>

      <PageHeader title="New payout" description="Four steps, then a review of exactly what the beneficiary receives." />

      {/* ── Stepper ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center mb-6 overflow-x-auto pb-1">
        {STEPS.map((s, i) => (
          <React.Fragment key={s.id}>
            <button
              onClick={() => i < stepIndex && setStep(s.id)}
              disabled={i > stepIndex}
              className={clsx(
                'flex items-center gap-2 whitespace-nowrap',
                i < stepIndex && 'cursor-pointer',
              )}
            >
              <span
                className={clsx(
                  'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0',
                  i < stepIndex ? 'bg-emerald-100 text-emerald-700'
                    : i === stepIndex ? 'bg-brand-900 text-white'
                    : 'bg-slate-100 text-slate-400',
                )}
              >
                {i < stepIndex ? <CheckCircle2 size={13} /> : i + 1}
              </span>
              <span
                className={clsx(
                  'text-sm font-medium',
                  i === stepIndex ? 'text-slate-900' : i < stepIndex ? 'text-slate-600' : 'text-slate-400',
                )}
              >
                {s.label}
              </span>
            </button>
            {i < STEPS.length - 1 && <div className="flex-1 h-px bg-slate-200 mx-3 min-w-[16px]" />}
          </React.Fragment>
        ))}
      </div>

      <Card>
        {/* ── Step 1: Type. Explicit and logged, never inferred. ─────────────── */}
        {step === 'type' && (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">What kind of payout is this?</h2>
            <p className="text-sm text-slate-500 mb-5">
              This choice drives the rest of the form and is recorded against the payout. It is never inferred from
              whether the sender and beneficiary names happen to match.
            </p>

            <Field label="Corridor" required>
              <Select value={corridor} onChange={(e) => { setCorridor(e.target.value as Corridor); setSenderId(''); }}>
                {org.corridorsEnabled.map((c) => (
                  <option key={c} value={c}>{CORRIDORS[c].originFlag} {CORRIDORS[c].label}</option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-3 mt-5">
              {Object.values(PAYOUT_TYPES).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setType(t.id)}
                  className={clsx(
                    'text-left rounded-xl border-2 p-4 transition-colors',
                    type === t.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className={clsx('mt-0.5', type === t.id ? 'text-brand-700' : 'text-slate-400')}>
                      {t.id === 'first_party' ? <User size={18} /> : t.id === 'third_party' ? <Users size={18} /> : <Building2 size={18} />}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-900">{t.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>
                      {t.requiresRelationship && (
                        <p className="text-[11px] text-amber-700 mt-1.5">
                          Requires a declared relationship and receives higher scrutiny.
                        </p>
                      )}
                      {t.requiresInvoice && (
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Requires an invoice reference. RTGS is the default rail at higher ticket sizes.
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {type === 'business' && (
              <div className="mt-4">
                <InlineNotice tone="warning" title="Pi42 does not issue FIRC or FIRA">
                  We do not issue Foreign Inward Remittance Certificates or Advices for these payouts. If your
                  beneficiary needs documentary evidence of an inward receipt, that is a conversation with their own
                  banker. Plan for it before you send, not after.
                </InlineNotice>
              </div>
            )}
          </div>
        )}

        {/* ── Step 2: Sender ────────────────────────────────────────────────── */}
        {step === 'sender' && (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">Who is sending?</h2>
            <p className="text-sm text-slate-500 mb-4">
              Only senders with approved KYC can transact. {CORRIDORS[corridor].shortLabel} senders shown.
            </p>

            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={senderSearch}
                onChange={(e) => setSenderSearch(e.target.value)}
                placeholder="Search senders…"
                className="!pl-9"
              />
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto">
              {filteredSenders.map((s) => (
                <SenderRow key={s.id} sender={s} selected={senderId === s.id} onSelect={() => setSenderId(s.id)} />
              ))}
              {filteredSenders.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-8">
                  No senders match. <Link to="/console/senders" className="text-brand-700 underline">Add a sender</Link>.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Step 3: Beneficiary ───────────────────────────────────────────── */}
        {step === 'beneficiary' && (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">Who is receiving?</h2>
            <p className="text-sm text-slate-500 mb-4">
              Penny-drop verification and the name-match result are shown before you can continue.
            </p>

            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={benSearch}
                onChange={(e) => setBenSearch(e.target.value)}
                placeholder="Search by name, account number or IFSC…"
                className="!pl-9"
              />
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto">
              {filteredBens.map((b) => (
                <BeneficiaryRow
                  key={b.id}
                  beneficiary={b}
                  selected={beneficiaryId === b.id}
                  onSelect={() => setBeneficiaryId(b.id)}
                />
              ))}
              {filteredBens.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-8">
                  No beneficiaries match.{' '}
                  <Link to="/console/beneficiaries" className="text-brand-700 underline">Add one</Link>.
                </p>
              )}
            </div>

            {beneficiary?.verification.state === 'name_mismatch' && (
              <div className="mt-4">
                <InlineNotice tone="warning" title="The bank returned a different name">
                  Penny-drop matched at {beneficiary.verification.nameMatchScore}%. The account is held by{' '}
                  <strong>{beneficiary.verification.nameOnAccount}</strong>, not{' '}
                  <strong>{beneficiary.name}</strong>. Confirm this is the right account before sending — a
                  mismatched credit is difficult to recall.
                </InlineNotice>
              </div>
            )}

            {type === 'third_party' && (
              <div className="mt-5">
                <Field
                  label="Declared relationship to the sender"
                  required
                  hint="Recorded against the payout. Third-party transfers carry higher scrutiny than first-party ones."
                >
                  <Input
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="e.g. Mother, Spouse, Landlord, University"
                  />
                </Field>
              </div>
            )}
          </div>
        )}

        {/* ── Step 4: Amount ────────────────────────────────────────────────── */}
        {step === 'amount' && (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">How much?</h2>
            <p className="text-sm text-slate-500 mb-4">
              Fix either side. Today's published rate applies — there is no quote timer and no intraday re-quote.
            </p>

            {rate ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 mb-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Published rate
                    </p>
                    <p className="text-xl font-bold text-slate-900 tabular-nums">
                      1 {sendCurrency} = ₹{formatAmount(rate.rate, 'INR', 4)}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      for {formatBusinessDate(rate.businessDate)}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    <p className="inline-flex items-center gap-1.5">
                      <Clock size={12} /> Cut-off {cutOffLabel(corridor)}
                    </p>
                    <p className="text-slate-400 mt-1 max-w-[220px]">
                      {holiday.isBusinessDay
                        ? 'Payouts confirmed after the cut-off are priced at tomorrow’s rate.'
                        : `Today is ${holiday.reason}. The rate from ${formatBusinessDate(holiday.effectiveDate)} applies.`}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <InlineNotice tone="warning" title="No rate published for this corridor today">
                Contact your Pi42 account manager. Payouts cannot be priced without a published rate.
              </InlineNotice>
            )}

            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 mb-4">
              {(['send', 'receive'] as const).map((side) => (
                <button
                  key={side}
                  onClick={() => setFixSide(side)}
                  className={clsx(
                    'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors',
                    fixSide === side ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500',
                  )}
                >
                  {side === 'send' ? `Fix ${sendCurrency} sent` : 'Fix INR received'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field
                label={`Send amount (${sendCurrency})`}
                required={fixSide === 'send'}
                hint={sender ? `Limit ${formatAmount(sender.limits.perTransaction, sendCurrency)} ${sendCurrency} per transaction` : undefined}
              >
                <Input
                  type="number" inputMode="decimal"
                  value={fixSide === 'send' ? sendAmount : breakdown ? breakdown.sendAmount.toFixed(2) : ''}
                  onChange={(e) => setSendAmount(e.target.value)}
                  disabled={fixSide === 'receive'}
                  placeholder="0.00"
                />
              </Field>

              <Field label="Beneficiary receives (INR)" required={fixSide === 'receive'}>
                <Input
                  type="number" inputMode="decimal"
                  value={fixSide === 'receive' ? receiveAmount : breakdown ? breakdown.netInr.toFixed(2) : ''}
                  onChange={(e) => setReceiveAmount(e.target.value)}
                  disabled={fixSide === 'send'}
                  placeholder="0.00"
                />
              </Field>

              <Field label="Your reference" hint="Appears on the payout and in exports.">
                <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. NB-PAY-3391" />
              </Field>

              {type === 'business' && (
                <Field label="Invoice reference" required>
                  <Input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} placeholder="e.g. INV-2026-0451" />
                </Field>
              )}
            </div>

            {/* Rail selection, automatic with override — PRD §4.4 */}
            {railChoice && (
              <div className="mt-5 rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Rail: {effectiveRail}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {railOverride ? 'Manually overridden.' : railChoice.reason}
                    </p>
                  </div>
                  {railOverride && (
                    <button onClick={() => setRailOverride(null)} className="text-xs text-brand-700 underline">
                      Use automatic
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {railChoice.alternatives.map((alt) => (
                    <button
                      key={alt.rail}
                      disabled={!alt.available}
                      onClick={() => setRailOverride(alt.rail)}
                      title={alt.reason}
                      className={clsx(
                        'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                        effectiveRail === alt.rail ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-200 text-slate-600 hover:border-slate-300',
                        !alt.available && 'opacity-40 cursor-not-allowed',
                      )}
                    >
                      {alt.rail}
                      <span className="block text-[10px] font-normal text-slate-400 mt-0.5">{alt.reason}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 mt-3">{RAILS[effectiveRail].description}</p>
              </div>
            )}
          </div>
        )}

        {/* ── Step 5: Review ────────────────────────────────────────────────── */}
        {step === 'review' && breakdown && sender && beneficiary && type && (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">Review and confirm</h2>
            <p className="text-sm text-slate-500 mb-5">
              This is exactly what the beneficiary receives.
            </p>

            {/* PRD §6.5 — never silently reprice. */}
            {crossedCutOff && (
              <div className="mb-5">
                <InlineNotice tone="warning" title="The cut-off passed while you were filling this in">
                  <p className="mb-2">
                    You started before {cutOffLabel(corridor)} but are confirming after it. This payout will be
                    priced at tomorrow's published rate, not the one shown when you began.
                  </p>
                  <label className="flex items-start gap-2 mt-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={repriceAcknowledged}
                      onChange={(e) => setRepriceAcknowledged(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400"
                    />
                    <span className="text-xs font-semibold">
                      I understand this payout will use tomorrow's rate.
                    </span>
                  </label>
                </InlineNotice>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 mb-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500 mb-1">{sender.name} sends</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums">
                    {formatAmount(breakdown.sendAmount, sendCurrency)}{' '}
                    <span className="text-sm font-semibold text-slate-500">{sendCurrency}</span>
                  </p>
                </div>
                <ArrowRight size={20} className="text-slate-300" />
                <div className="text-right">
                  <p className="text-xs text-slate-500 mb-1">{beneficiary.name} receives</p>
                  <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                    ₹{formatAmount(breakdown.netInr, 'INR')}{' '}
                    <span className="text-sm font-semibold text-emerald-600">INR</span>
                  </p>
                </div>
              </div>

              <dl className="space-y-1.5">
                {breakdownLines(breakdown).map((line) => (
                  <div key={line.label} className="flex items-baseline justify-between gap-4 text-sm">
                    <dt className={clsx(line.emphasis ? 'font-bold text-slate-900' : 'text-slate-600')}>
                      {line.label}
                      {line.hint && <span className="text-[11px] text-slate-400 ml-1.5">{line.hint}</span>}
                    </dt>
                    <dd className={clsx('font-mono tabular-nums', line.emphasis ? 'font-bold text-slate-900' : 'text-slate-700')}>
                      {line.negative && '−'}
                      {line.currency === 'INR' ? '₹' : '$'}
                      {formatAmount(line.amount, line.currency)}
                      <span className="text-[11px] text-slate-400 ml-1 font-sans">{line.currency}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm mb-6">
              <div>
                <dt className="text-xs text-slate-500">Type</dt>
                <dd className="text-slate-900 font-medium">{PAYOUT_TYPES[type].label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Corridor</dt>
                <dd className="text-slate-900 font-medium">{CORRIDORS[corridor].label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Beneficiary account</dt>
                <dd className="text-slate-900 font-mono text-[13px]">
                  ••••{beneficiary.accountNumber.slice(-4)} · {beneficiary.ifsc}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Rail</dt>
                <dd className="text-slate-900 font-medium">
                  {effectiveRail}
                  {railOverride && <span className="text-amber-600 text-xs ml-1.5">overridden</span>}
                </dd>
              </div>
              {relationship && (
                <div>
                  <dt className="text-xs text-slate-500">Declared relationship</dt>
                  <dd className="text-slate-900 font-medium">{relationship}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-slate-500">Expected credit</dt>
                <dd className="text-slate-900 font-medium">
                  ~{Math.round((expectedCompletion(new Date(), corridor, effectiveRail).getTime() - Date.now()) / 60000)} minutes
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* ── Blocker + navigation ───────────────────────────────────────────── */}
        {blockers[step] && (
          <div className="mt-5">
            <div className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              <ShieldAlert size={15} className="flex-shrink-0 mt-0.5" />
              <span>{blockers[step]}</span>
              {step === 'sender' && sender && sender.kycStatus !== 'approved' && (
                <Link to="/console/senders" className="ml-auto font-semibold underline whitespace-nowrap">
                  Resolve KYC
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mt-6 pt-5 border-t border-slate-100">
          <Button variant="ghost" onClick={back} disabled={stepIndex === 0}>
            <ArrowLeft size={15} /> Back
          </Button>

          {step === 'review' ? (
            /* The confirm action is clearly distinct from every other button. */
            <Button
              onClick={submit}
              disabled={!canAdvance || submitting}
              className="!bg-emerald-600 hover:!bg-emerald-700 !px-6 !py-2.5 !text-[15px] shadow-lg shadow-emerald-600/20"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              {submitting ? 'Creating…' : `Send ₹${breakdown ? formatAmount(breakdown.netInr, 'INR', 0) : '0'} to ${beneficiary?.name ?? ''}`}
            </Button>
          ) : (
            <Button onClick={next} disabled={!canAdvance}>
              Continue <ArrowRight size={15} />
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

// ─── Row components ──────────────────────────────────────────────────────────
function SenderRow({ sender, selected, onSelect }: { sender: Sender; selected: boolean; onSelect: () => void }) {
  const blocked = sender.kycStatus !== 'approved';
  return (
    <button
      onClick={onSelect}
      className={clsx(
        'w-full text-left rounded-xl border p-3.5 transition-colors',
        selected ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300',
        blocked && 'opacity-70',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{sender.name}</p>
          <p className="text-xs text-slate-500 truncate">{sender.email}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {sender.entityType === 'business' ? 'Business' : 'Individual'} · via{' '}
            {sender.kycPath === 'embed' ? 'Pi42 Embed' : 'KYC sharing'}
          </p>
        </div>
        <div className="flex-shrink-0">
          <KycStatusPill status={sender.kycStatus} />
        </div>
      </div>
      {blocked && (
        <p className="text-[11px] text-amber-700 mt-2 flex items-center gap-1">
          <AlertTriangle size={11} /> Cannot send until KYC is approved.
        </p>
      )}
    </button>
  );
}

function BeneficiaryRow({
  beneficiary, selected, onSelect,
}: { beneficiary: Beneficiary; selected: boolean; onSelect: () => void }) {
  const blocked = ['unverified', 'failed'].includes(beneficiary.verification.state);
  return (
    <button
      onClick={onSelect}
      className={clsx(
        'w-full text-left rounded-xl border p-3.5 transition-colors',
        selected ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300',
        blocked && 'opacity-70',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{beneficiary.name}</p>
          <p className="text-xs text-slate-500 font-mono">
            ••••{beneficiary.accountNumber.slice(-4)} · {beneficiary.ifsc}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{beneficiary.bankName} · {beneficiary.branch}</p>
        </div>
        <div className="flex-shrink-0">
          <VerificationPill state={beneficiary.verification.state} />
        </div>
      </div>
    </button>
  );
}

// ─── Progression ─────────────────────────────────────────────────────────────
/**
 * Advances a new payout through the CUSTOMER-VISIBLE states only.
 *
 * The four internal stages that `processing` collapses are not modelled here
 * at all — the Console never learns about them, so it cannot leak them.
 */
export function runProgression(
  id: string,
  dispatch: React.Dispatch<import('../../context/AppContext').Action>,
) {
  const steps: {
    status: import('../../types').PayoutStatus;
    delay: number;
    note: string;
    ref?: 'inbound' | 'utr';
  }[] = [
    { status: 'awaiting_funds', delay: 1200, note: 'Funding instructions issued to the sender.' },
    { status: 'funds_received', delay: 3200, note: 'Funds confirmed in the virtual account.', ref: 'inbound' },
    { status: 'processing', delay: 2600, note: 'Settlement underway.' },
    { status: 'disbursing', delay: 3000, note: 'INR payment instruction issued to the beneficiary bank.' },
    { status: 'paid', delay: 2800, note: 'INR credited to the beneficiary account.', ref: 'utr' },
  ];

  let elapsed = 0;
  steps.forEach((s) => {
    elapsed += s.delay;
    setTimeout(() => {
      const utr = s.ref === 'utr' ? `PI42${Date.now().toString().slice(-13)}` : undefined;
      const inbound = s.ref === 'inbound' ? `FEDWIRE${Date.now().toString().slice(-8)}` : undefined;
      const externalRef = utr ?? inbound;

      dispatch({
        type: 'ADVANCE_PAYOUT',
        id,
        status: s.status,
        note: s.note,
        externalRef,
        externalRefLabel: utr ? 'UTR' : inbound ? 'Inbound credit reference' : undefined,
        utr,
        inboundRef: inbound,
      });
    }, elapsed);
  });
}
