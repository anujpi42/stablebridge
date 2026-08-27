import type { PayoutStatus, KycStatus, VerificationState, BatchStatus } from '../types';

// PRD §6.3: "Never show a raw status string. Show a label, a colour, and a
// one-line explanation of what happens next."

export interface StatusMeta {
  label: string;
  /** One line on what happens next. Shown next to the pill, never omitted. */
  next: string;
  terminal: boolean;
  tone: 'neutral' | 'progress' | 'success' | 'warning' | 'danger';
  /** PRD §8.6 — never use colour alone to convey status. */
  glyph: string;
}

export const PAYOUT_STATUS: Record<PayoutStatus, StatusMeta> = {
  created: {
    label: 'Created',
    next: 'Funding instructions have been issued to the sender.',
    terminal: false,
    tone: 'neutral',
    glyph: '○',
  },
  awaiting_funds: {
    label: 'Awaiting funds',
    next: 'Waiting for the sender to push funds into the virtual account.',
    terminal: false,
    tone: 'neutral',
    glyph: '◔',
  },
  funds_received: {
    label: 'Funds received',
    next: 'Funds confirmed. Settlement begins shortly.',
    terminal: false,
    tone: 'progress',
    glyph: '◑',
  },
  processing: {
    label: 'Processing',
    next: 'Settlement is underway. The INR instruction will be issued next.',
    terminal: false,
    tone: 'progress',
    glyph: '◕',
  },
  disbursing: {
    label: 'Disbursing',
    next: 'INR payment instruction issued to the beneficiary bank.',
    terminal: false,
    tone: 'progress',
    glyph: '◕',
  },
  paid: {
    label: 'Paid',
    next: 'INR credited to the beneficiary. UTR available on the payout.',
    terminal: true,
    tone: 'success',
    glyph: '●',
  },
  on_hold: {
    label: 'On hold',
    next: 'Held for compliance or operational review. Resolve in the Compliance Center.',
    terminal: false,
    tone: 'warning',
    glyph: '⏸',
  },
  returned: {
    label: 'Returned',
    next: 'The beneficiary bank rejected the credit. Correct the details and retry.',
    terminal: true,
    tone: 'danger',
    glyph: '↩',
  },
  refunded: {
    label: 'Refunded',
    next: 'Funds returned to the sender. No further action needed.',
    terminal: true,
    tone: 'neutral',
    glyph: '⤺',
  },
  failed: {
    label: 'Failed',
    next: 'Terminal failure. Review the reason and create a replacement payout.',
    terminal: true,
    tone: 'danger',
    glyph: '✕',
  },
  cancelled: {
    label: 'Cancelled',
    next: 'Cancelled before execution. No funds moved.',
    terminal: true,
    tone: 'neutral',
    glyph: '⊘',
  },
};

const TONE_CLASSES: Record<StatusMeta['tone'], string> = {
  neutral: 'bg-slate-50 text-slate-700 border-slate-200',
  progress: 'bg-blue-50 text-blue-700 border-blue-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

export function toneClass(tone: StatusMeta['tone']): string {
  return TONE_CLASSES[tone];
}

export function payoutStatusClass(status: PayoutStatus): string {
  return TONE_CLASSES[PAYOUT_STATUS[status].tone];
}

export function isTerminal(status: PayoutStatus): boolean {
  return PAYOUT_STATUS[status].terminal;
}

// ─── KYC ─────────────────────────────────────────────────────────────────────
export const KYC_STATUS: Record<KycStatus, StatusMeta> = {
  not_started: { label: 'Not started', next: 'Send the sender a KYC link to begin.', terminal: false, tone: 'neutral', glyph: '○' },
  in_progress: { label: 'In progress', next: 'The sender has started but not submitted.', terminal: false, tone: 'progress', glyph: '◑' },
  submitted: { label: 'Submitted', next: 'Queued for review by the on-ramp partner.', terminal: false, tone: 'progress', glyph: '◕' },
  under_review: { label: 'Under review', next: 'A decision is expected within one business day.', terminal: false, tone: 'progress', glyph: '◕' },
  approved: { label: 'Approved', next: 'The sender can transact up to their limits.', terminal: true, tone: 'success', glyph: '●' },
  rejected: { label: 'Rejected', next: 'Review the reason. A new submission is required.', terminal: true, tone: 'danger', glyph: '✕' },
  expired: { label: 'Expired', next: 'Re-verification is required before the next payout.', terminal: true, tone: 'warning', glyph: '⏱' },
};

export function kycStatusClass(status: KycStatus): string {
  return TONE_CLASSES[KYC_STATUS[status].tone];
}

// ─── Beneficiary verification ────────────────────────────────────────────────
export const VERIFICATION: Record<VerificationState, StatusMeta> = {
  unverified: { label: 'Unverified', next: 'Run penny-drop verification before sending.', terminal: false, tone: 'neutral', glyph: '○' },
  pending: { label: 'Verifying', next: 'Penny-drop in progress, usually under a minute.', terminal: false, tone: 'progress', glyph: '◑' },
  verified: { label: 'Verified', next: 'Account confirmed and the name matched.', terminal: true, tone: 'success', glyph: '●' },
  name_mismatch: { label: 'Name mismatch', next: 'The bank returned a different name. Confirm before sending.', terminal: true, tone: 'warning', glyph: '⚠' },
  failed: { label: 'Verification failed', next: 'The account could not be validated. Check the number and IFSC.', terminal: true, tone: 'danger', glyph: '✕' },
};

export function verificationClass(state: VerificationState): string {
  return TONE_CLASSES[VERIFICATION[state].tone];
}

// ─── Batches ─────────────────────────────────────────────────────────────────
export const BATCH_STATUS: Record<BatchStatus, StatusMeta> = {
  draft: { label: 'Draft', next: 'Upload a file to begin validation.', terminal: false, tone: 'neutral', glyph: '○' },
  validating: { label: 'Validating', next: 'Checking every row against bank and limit rules.', terminal: false, tone: 'progress', glyph: '◑' },
  validated: { label: 'Validated', next: 'Review the totals, then send for approval.', terminal: false, tone: 'progress', glyph: '◕' },
  pending_approval: { label: 'Pending approval', next: 'An approver must sign off before execution.', terminal: false, tone: 'warning', glyph: '⏸' },
  approved: { label: 'Approved', next: 'Ready to execute. Runs before today’s cut-off.', terminal: false, tone: 'progress', glyph: '◕' },
  executing: { label: 'Executing', next: 'Payouts are being created row by row.', terminal: false, tone: 'progress', glyph: '◕' },
  completed: { label: 'Completed', next: 'Every row paid. Export the batch for your records.', terminal: true, tone: 'success', glyph: '●' },
  partial: { label: 'Partially paid', next: 'Some rows failed. Retry just the failures.', terminal: true, tone: 'warning', glyph: '⚠' },
  failed: { label: 'Failed', next: 'No rows were paid. Review the errors and re-upload.', terminal: true, tone: 'danger', glyph: '✕' },
  cancelled: { label: 'Cancelled', next: 'Cancelled before execution. No funds moved.', terminal: true, tone: 'neutral', glyph: '⊘' },
};

export function batchStatusClass(status: BatchStatus): string {
  return TONE_CLASSES[BATCH_STATUS[status].tone];
}
