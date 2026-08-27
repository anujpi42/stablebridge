// ─────────────────────────────────────────────────────────────────────────────
// Pi42 Cross-Border — partner-facing domain model.
//
// PRD §1: nothing between the fiat-in event and the INR credit is rendered in
// any partner-facing surface. No type in THIS file may carry a wallet address,
// chain, token, tx hash, or OTC field. Those live in `types/internal.ts` and are
// reachable only from the internal admin view.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Environment ─────────────────────────────────────────────────────────────
export type Environment = 'sandbox' | 'production';

// ─── Corridors ───────────────────────────────────────────────────────────────
export type Corridor = 'US_IN' | 'AE_IN';
export type SendCurrency = 'USD' | 'AED';
export type PayoutCurrency = 'INR';

export interface CorridorMeta {
  id: Corridor;
  label: string;
  shortLabel: string;
  sendCurrency: SendCurrency;
  originCountry: string;
  originFlag: string;
  /** IANA zone used to compute the origin banking calendar. */
  originTimezone: string;
  /** Local time of day after which a payout is priced at the next business day's rate. */
  cutOffLocal: string;
  enabled: boolean;
}

export const CORRIDORS: Record<Corridor, CorridorMeta> = {
  US_IN: {
    id: 'US_IN',
    label: 'United States → India',
    shortLabel: 'US → IN',
    sendCurrency: 'USD',
    originCountry: 'US',
    originFlag: '🇺🇸',
    originTimezone: 'America/New_York',
    cutOffLocal: '17:00',
    enabled: true,
  },
  AE_IN: {
    id: 'AE_IN',
    label: 'United Arab Emirates → India',
    shortLabel: 'AE → IN',
    sendCurrency: 'AED',
    originCountry: 'AE',
    originFlag: '🇦🇪',
    originTimezone: 'Asia/Dubai',
    cutOffLocal: '16:00',
    enabled: true,
  },
};

// ─── Payout status ───────────────────────────────────────────────────────────
// PRD §6.3: single source of truth, used identically in UI, API and webhooks.
// `processing` deliberately collapses four internal stages — exposing them
// would leak the stablecoin leg.
export type PayoutStatus =
  | 'created'
  | 'awaiting_funds'
  | 'funds_received'
  | 'processing'
  | 'disbursing'
  | 'paid'
  | 'on_hold'
  | 'returned'
  | 'refunded'
  | 'failed'
  | 'cancelled';

/** The ordered happy path, used by the in-flight funnel and the detail timeline. */
export const PAYOUT_FLOW: PayoutStatus[] = [
  'awaiting_funds',
  'funds_received',
  'processing',
  'disbursing',
  'paid',
];

export type PayoutType = 'first_party' | 'third_party' | 'business';

export interface PayoutTypeMeta {
  id: PayoutType;
  label: string;
  description: string;
  /** Third party requires an explicit declared relationship — PRD §4.1. */
  requiresRelationship: boolean;
  requiresInvoice: boolean;
}

export const PAYOUT_TYPES: Record<PayoutType, PayoutTypeMeta> = {
  first_party: {
    id: 'first_party',
    label: 'First party',
    description: 'Sender and beneficiary are the same person moving their own money.',
    requiresRelationship: false,
    requiresInvoice: false,
  },
  third_party: {
    id: 'third_party',
    label: 'Third party',
    description: 'Sender is paying someone else — family support, rent, education fees.',
    requiresRelationship: true,
    requiresInvoice: false,
  },
  business: {
    id: 'business',
    label: 'Business payment',
    description: 'A business abroad paying an Indian business — invoices, vendor settlements.',
    requiresRelationship: false,
    requiresInvoice: true,
  },
};

// ─── Rails ───────────────────────────────────────────────────────────────────
export type Rail = 'IMPS' | 'NEFT' | 'RTGS';

export interface RailMeta {
  id: Rail;
  label: string;
  description: string;
  /** INR. Null means no ceiling. */
  maxAmount: number | null;
  minAmount: number;
  /** Whether the rail clears outside Indian banking hours. */
  roundTheClock: boolean;
}

export const RAILS: Record<Rail, RailMeta> = {
  IMPS: {
    id: 'IMPS',
    label: 'IMPS',
    description: 'Immediate settlement, 24×7. Per-transaction ceiling of ₹5,00,000.',
    maxAmount: 500000,
    minAmount: 1,
    roundTheClock: true,
  },
  NEFT: {
    id: 'NEFT',
    label: 'NEFT',
    description: 'Batch settlement in half-hourly cycles. No ceiling.',
    maxAmount: null,
    minAmount: 1,
    roundTheClock: true,
  },
  RTGS: {
    id: 'RTGS',
    label: 'RTGS',
    description: 'Real-time gross settlement for high value. Minimum ₹2,00,000.',
    maxAmount: null,
    minAmount: 200000,
    roundTheClock: false,
  },
};

// ─── Money ───────────────────────────────────────────────────────────────────
// PRD §4.4 + §6.4: gross, fees, taxes and net are always separate lines.
// Never a single blended number.
export interface MoneyBreakdown {
  sendAmount: number;
  sendCurrency: SendCurrency;
  partnerFee: number;
  pi42Fee: number;
  /** The published daily rate applied. */
  fxRate: number;
  /** The business day the rate belongs to. A rate without a date is meaningless. */
  fxRateDate: string;
  /** Gross INR before taxes, i.e. (send - fees) × rate. */
  grossInr: number;
  /** TDS on the VDA leg. Affects net economics — PRD §4.4. */
  taxes: number;
  netInr: number;
}

// ─── Timeline ────────────────────────────────────────────────────────────────
// PRD §6.4: one row per CUSTOMER-VISIBLE state transition. Never an internal stage.
export type TimelineActor = 'system' | 'user' | 'partner';

export interface TimelineEvent {
  id: string;
  status: PayoutStatus;
  at: string;
  actor: TimelineActor;
  actorName?: string;
  /** Inbound credit reference on the collection side, UTR on the INR side. */
  externalRef?: string;
  externalRefLabel?: string;
  note?: string;
}

// ─── Documents ───────────────────────────────────────────────────────────────
export type DocumentKind =
  | 'invoice'
  | 'contract'
  | 'id_proof'
  | 'address_proof'
  | 'bank_statement'
  | 'incorporation'
  | 'licence'
  | 'ubo_declaration'
  | 'other';

export interface StoredDocument {
  id: string;
  kind: DocumentKind;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
}

// ─── Compliance ──────────────────────────────────────────────────────────────
export type ScreeningStatus = 'clear' | 'pending' | 'hit' | 'cleared' | 'escalated' | 'rejected';

export type ScreeningList =
  | 'OFAC_SDN'
  | 'UN_CONSOLIDATED'
  | 'EU_SANCTIONS'
  | 'UK_HMT'
  | 'PEP'
  | 'ADVERSE_MEDIA'
  | 'INTERNAL_BLOCKLIST';

export interface ScreeningHit {
  id: string;
  subjectType: 'sender' | 'beneficiary' | 'payout';
  subjectId: string;
  subjectName: string;
  list: ScreeningList;
  /** 0–100. Surfaced so a reviewer can judge, per PRD §6.11. */
  matchStrength: number;
  matchedFields: string[];
  /** The underlying record we matched against. */
  matchedRecord: {
    name: string;
    aliases: string[];
    dateOfBirth?: string;
    country?: string;
    listedOn?: string;
    reference?: string;
  };
  status: 'open' | 'cleared' | 'escalated' | 'rejected';
  raisedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  /** Required on every resolution and stored — PRD §6.11. */
  resolutionReason?: string;
  payoutId?: string;
}

export type DocumentRequestStatus = 'open' | 'submitted' | 'accepted' | 'rejected' | 'expired';

export interface DocumentRequest {
  id: string;
  subjectType: 'sender' | 'beneficiary' | 'payout';
  subjectId: string;
  subjectName: string;
  requestedItems: string[];
  reason: string;
  status: DocumentRequestStatus;
  raisedAt: string;
  raisedBy: string;
  dueAt: string;
  submittedAt?: string;
  resolvedAt?: string;
  uploads: StoredDocument[];
  reviewerNote?: string;
}

export interface Hold {
  id: string;
  payoutId: string;
  payoutRef: string;
  type: 'compliance' | 'operational';
  reason: string;
  placedAt: string;
  placedBy: string;
  releasedAt?: string;
  releasedBy?: string;
  releaseReason?: string;
}

// ─── Senders ─────────────────────────────────────────────────────────────────
export type KycStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'expired';

/** PRD §7.2 — which path was used changes who holds the liability. */
export type KycPath = 'embed' | 'shared';

export interface SenderLimits {
  perTransaction: number;
  daily: number;
  monthly: number;
  utilisedDaily: number;
  utilisedMonthly: number;
  currency: SendCurrency;
}

export interface Sender {
  id: string;
  partnerRef?: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  corridor: Corridor;
  entityType: 'individual' | 'business';
  kycStatus: KycStatus;
  kycPath: KycPath;
  kycSubmittedAt?: string;
  kycDecidedAt?: string;
  kycExpiresAt?: string;
  /** Masked by default. Revealing is an explicit, logged action — PRD §6.8. */
  identity: {
    documentType: string;
    documentNumber: string;
    dateOfBirth: string;
    addressLine: string;
    city: string;
    postalCode: string;
  };
  /** For KYC-sharing partners: what they sent us vs what our on-ramp decided. */
  sharedKycPayload?: {
    submittedFields: string[];
    submittedAt: string;
    onRampDecision: 'approved' | 'rejected' | 'pending';
    onRampDecidedAt?: string;
    onRampReference: string;
  };
  documents: StoredDocument[];
  screeningStatus: ScreeningStatus;
  limits: SenderLimits;
  totalSent: number;
  payoutCount: number;
  createdAt: string;
  lastPayoutAt?: string;
}

// ─── Beneficiaries ───────────────────────────────────────────────────────────
export type VerificationState =
  | 'unverified'
  | 'pending'
  | 'verified'
  | 'name_mismatch'
  | 'failed';

export interface PennyDropResult {
  state: VerificationState;
  /** Name the bank returned for the account. */
  nameOnAccount?: string;
  /** 0–100 fuzzy match between the supplied name and the bank's. */
  nameMatchScore?: number;
  verifiedAt?: string;
  reference?: string;
  failureReason?: string;
}

/** PRD §6.7 — beneficiary detail changes are a classic fraud vector. */
export interface BeneficiaryChange {
  id: string;
  at: string;
  by: string;
  field: string;
  from: string;
  to: string;
}

export interface Beneficiary {
  id: string;
  partnerRef?: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  email?: string;
  phone?: string;
  /** Declared relationship to the sender, for third-party payouts. */
  relationship?: string;
  verification: PennyDropResult;
  totalSent: number;
  payoutCount: number;
  lastUsedAt?: string;
  changeHistory: BeneficiaryChange[];
  /** Soft-delete only — referenced by historical payouts, never hard-deleted. */
  deletedAt?: string;
  tags: string[];
  createdAt: string;
  createdBy: string;
}

// ─── Payouts ─────────────────────────────────────────────────────────────────
export interface Payout {
  id: string;
  /** The partner's own reference, searchable. */
  partnerRef?: string;
  corridor: Corridor;
  type: PayoutType;

  senderId: string;
  senderName: string;
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryAccountLast4: string;
  beneficiaryIfsc: string;
  beneficiaryBank: string;
  /** Declared relationship for third-party — explicit and logged, never inferred. */
  declaredRelationship?: string;

  money: MoneyBreakdown;

  status: PayoutStatus;
  rail: Rail;
  railOverridden: boolean;

  /** The first thing an Indian beneficiary's bank will ask for — PRD §6.4. */
  utr?: string;
  /** External reference for the inbound credit on the collection side. */
  inboundRef?: string;
  expectedCompletionAt?: string;

  timeline: TimelineEvent[];
  documents: StoredDocument[];
  notes: PayoutNote[];

  screeningStatus: ScreeningStatus;
  holdIds: string[];

  /** B2B only — PRD §4.2. */
  invoiceRef?: string;
  /** Drawn from a pre-defined Pi42 list, recorded against the payout in the API
   *  logs. NOT surfaced as a user-facing field in the Console or Embed. */
  purposeCode: string;

  tags: string[];
  batchId?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface PayoutNote {
  id: string;
  body: string;
  by: string;
  at: string;
}

// ─── FX ──────────────────────────────────────────────────────────────────────
// PRD §6.10: the archive is a compliance artifact. Rates are immutable once
// published; a correction is a NEW entry with a visible supersession note.
export interface FxRate {
  id: string;
  corridor: Corridor;
  /** YYYY-MM-DD — the business day this rate applies to. */
  businessDate: string;
  rate: number;
  /** Shown alongside ours so the spread can be stated explicitly — PRD §6.10. */
  midMarketRate: number;
  publishedAt: string;
  /** ISO timestamp after which payouts price at the next business day. */
  cutOffAt: string;
  isBusinessDay: boolean;
  /** Non-business days carry the rate that applied, shown explicitly. */
  carriedFrom?: string;
  /** Set when this entry supersedes an earlier one. Never an edit in place. */
  supersedesId?: string;
  supersessionNote?: string;
  supersededById?: string;
  publishedBy: string;
}

// ─── Balances & treasury ─────────────────────────────────────────────────────
export interface Balance {
  currency: SendCurrency | PayoutCurrency;
  corridor?: Corridor;
  available: number;
  pending: number;
  reserved: number;
  /** Committed to payouts that have not yet settled. */
  inFlight: number;
}

export interface VirtualAccount {
  id: string;
  corridor: Corridor;
  currency: SendCurrency;
  accountName: string;
  accountNumber: string;
  routingNumber?: string;
  iban?: string;
  swift?: string;
  bankName: string;
  bankAddress: string;
  reference: string;
}

export interface StatementEntry {
  id: string;
  at: string;
  direction: 'credit' | 'debit';
  description: string;
  reference: string;
  amount: number;
  currency: SendCurrency | PayoutCurrency;
  runningBalance: number;
  payoutId?: string;
  batchId?: string;
}

// ─── Bulk payouts ────────────────────────────────────────────────────────────
export type BatchStatus =
  | 'draft'
  | 'validating'
  | 'validated'
  | 'pending_approval'
  | 'approved'
  | 'executing'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'cancelled';

export interface RowIssue {
  level: 'error' | 'warning';
  field: string;
  message: string;
}

export interface BatchRow {
  rowId: string;
  lineNo: number;
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
  amount: number;
  reference?: string;
  issues: RowIssue[];
  status: 'pending' | 'processing' | 'paid' | 'failed' | 'skipped';
  payoutId?: string;
  utr?: string;
  error?: string;
}

export interface BulkBatch {
  id: string;
  name: string;
  corridor: Corridor;
  status: BatchStatus;
  rows: BatchRow[];
  totalSendAmount: number;
  sendCurrency: SendCurrency;
  totalNetInr: number;
  totalFees: number;
  fxRate: number;
  fxRateDate: string;
  validCount: number;
  warningCount: number;
  errorCount: number;
  paidCount: number;
  failedCount: number;
  uploadedBy: string;
  uploadedAt: string;
  /** Maker-checker: the uploader may not approve above this amount. */
  approvalThreshold: number;
  approvedBy?: string;
  approvedAt?: string;
  executedAt?: string;
  completedAt?: string;
  fileName?: string;
  /** Recurring template this batch was created from. */
  templateId?: string;
  scheduledFor?: string;
}

export interface BatchTemplate {
  id: string;
  name: string;
  corridor: Corridor;
  beneficiaryIds: string[];
  schedule: 'monthly' | 'fortnightly' | 'weekly' | 'manual';
  dayOfMonth?: number;
  lastRunAt?: string;
  nextRunAt?: string;
  createdBy: string;
  createdAt: string;
}

// ─── Reconciliation ──────────────────────────────────────────────────────────
export interface SettlementBatch {
  id: string;
  period: string;
  corridor: Corridor;
  expectedAmount: number;
  actualAmount: number;
  currency: SendCurrency;
  matchedCount: number;
  unmatchedCount: number;
  status: 'open' | 'balanced' | 'discrepancy' | 'closed';
  settledAt: string;
}

export interface ReconItem {
  id: string;
  settlementBatchId: string;
  kind: 'payout' | 'credit' | 'fee';
  reference: string;
  description: string;
  expected: number;
  actual: number;
  currency: SendCurrency | PayoutCurrency;
  status: 'matched' | 'unmatched' | 'manually_matched';
  suggestedMatchId?: string;
  suggestedMatchLabel?: string;
  matchedBy?: string;
  matchedAt?: string;
  payoutId?: string;
}

export interface FeeReconLine {
  id: string;
  period: string;
  description: string;
  contractedRate: string;
  contractedAmount: number;
  chargedAmount: number;
  currency: SendCurrency;
  variance: number;
}

// ─── Developers ──────────────────────────────────────────────────────────────
export interface ApiKey {
  id: string;
  name: string;
  environment: Environment;
  /** Displayed prefix. The full secret is shown exactly once, on creation. */
  prefix: string;
  lastFour: string;
  createdAt: string;
  createdBy: string;
  lastUsedAt?: string;
  revokedAt?: string;
  ipAllowlist: string[];
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  environment: Environment;
  events: string[];
  signingSecret: string;
  active: boolean;
  createdAt: string;
}

export type WebhookDeliveryStatus = 'succeeded' | 'failed' | 'retrying' | 'pending';

export interface WebhookDelivery {
  id: string;
  endpointId: string;
  event: string;
  url: string;
  payload: string;
  responseCode?: number;
  responseBody?: string;
  attempts: number;
  status: WebhookDeliveryStatus;
  durationMs: number;
  at: string;
  replayedFrom?: string;
}

export interface ApiRequestLog {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  statusCode: number;
  durationMs: number;
  at: string;
  environment: Environment;
  apiKeyId: string;
  requestBody?: string;
  responseBody?: string;
  /** Maps to our logs — surfaced on every error, PRD §8.1. */
  supportRef: string;
}

/** PRD §6.13 — deterministic, documented test triggers. */
export type SandboxTrigger =
  | 'force_status'
  | 'simulate_bank_rejection'
  | 'simulate_partial_funding'
  | 'simulate_over_funding'
  | 'simulate_screening_hit'
  | 'seed_test_data';

// ─── Organisation, team, roles ───────────────────────────────────────────────
// PRD §6.14 — v1 roles.
export type Role =
  | 'admin'
  | 'operator'
  | 'approver'
  | 'compliance'
  | 'finance'
  | 'developer'
  | 'readonly';

export interface RoleMeta {
  id: Role;
  label: string;
  description: string;
  /** MFA is mandatory for Admin and Approver — PRD §8.5. */
  mfaRequired: boolean;
}

export const ROLES: Record<Role, RoleMeta> = {
  admin: { id: 'admin', label: 'Admin', description: 'Full access including team, keys and billing.', mfaRequired: true },
  operator: { id: 'operator', label: 'Operator', description: 'Create and manage payouts and beneficiaries.', mfaRequired: false },
  approver: { id: 'approver', label: 'Approver', description: 'Approve batches above the maker-checker threshold.', mfaRequired: true },
  compliance: { id: 'compliance', label: 'Compliance', description: 'Screening queue, document requests, holds and extracts.', mfaRequired: false },
  finance: { id: 'finance', label: 'Finance', description: 'Read access plus reports, reconciliation and statements.', mfaRequired: false },
  developer: { id: 'developer', label: 'Developer', description: 'API keys, webhooks and logs.', mfaRequired: false },
  readonly: { id: 'readonly', label: 'Read-only', description: 'View-only across the Console.', mfaRequired: false },
};

/** Console sections, used to drive role gating. */
export type ConsoleSection =
  | 'home'
  | 'payouts'
  | 'payouts.create'
  | 'payouts.approve'
  | 'beneficiaries'
  | 'senders'
  | 'balances'
  | 'fx'
  | 'compliance'
  | 'reconciliation'
  | 'reports'
  | 'developers'
  | 'settings'
  | 'settings.team';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'invited' | 'suspended';
  mfaEnabled: boolean;
  lastActiveAt: string;
  invitedAt: string;
  invitedBy: string;
}

export type KybSectionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'needs_attention'
  | 'approved';

export interface KybSection {
  id: string;
  label: string;
  description: string;
  status: KybSectionStatus;
  /** On `needs_attention`, states exactly what is wrong — PRD §6.1. */
  attentionReason?: string;
  requiredDocuments: string[];
  uploadedDocuments: StoredDocument[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface Organisation {
  id: string;
  legalName: string;
  displayName: string;
  email: string;
  phone: string;
  country: string;
  website: string;
  entityType: string;
  corridorsEnabled: Corridor[];
  tier: 'starter' | 'growth' | 'enterprise';
  /** Overall KYB rollup, derived from the sections. */
  kybStatus: KybSectionStatus;
  kybSections: KybSection[];
  /** PRD §6.1 go-live gate. */
  sandboxPayoutsCompleted: PayoutType[];
  productionEnabled: boolean;
  brandColor: string;
  logoUrl?: string;
  createdAt: string;
  limits: {
    perTransaction: number;
    daily: number;
    makerCheckerThreshold: number;
    currency: SendCurrency;
  };
  feeSchedule: {
    percentage: number;
    fixedFee: number;
    currency: SendCurrency;
    tierLabel: string;
  };
}

// ─── Audit ───────────────────────────────────────────────────────────────────
export interface AuditEntry {
  id: string;
  action: string;
  category: 'payout' | 'beneficiary' | 'sender' | 'compliance' | 'team' | 'developer' | 'org' | 'batch' | 'fx';
  actor: string;
  actorRole?: Role;
  entityType: string;
  entityId: string;
  description: string;
  /** PRD §6.14 — before/after values on every state-changing action. */
  before?: Record<string, string | number | boolean | null>;
  after?: Record<string, string | number | boolean | null>;
  ipAddress: string;
  environment: Environment;
  at: string;
}

// ─── Reports ─────────────────────────────────────────────────────────────────
export type ReportType =
  | 'statement'
  | 'payout_export'
  | 'reconciliation_pack'
  | 'compliance_extract'
  | 'fx_archive'
  | 'sender_kyc_export';

export type ReportFormat = 'pdf' | 'csv' | 'xlsx';
export type ReportStatus = 'queued' | 'generating' | 'ready' | 'failed';

export interface Report {
  id: string;
  type: ReportType;
  name: string;
  periodFrom: string;
  periodTo: string;
  corridor?: Corridor;
  format: ReportFormat;
  status: ReportStatus;
  rowCount?: number;
  fileSize?: string;
  createdAt: string;
  generatedAt?: string;
  requestedBy: string;
  failureReason?: string;
  /** Scheduled exports — PRD §6.9 / Phase 2. */
  scheduleId?: string;
}

export interface ReportSchedule {
  id: string;
  reportType: ReportType;
  format: ReportFormat;
  cadence: 'daily' | 'weekly' | 'monthly';
  dayOfMonth?: number;
  dayOfWeek?: number;
  recipients: string[];
  active: boolean;
  lastRunAt?: string;
  nextRunAt: string;
  createdBy: string;
}

// ─── Saved views & table prefs ───────────────────────────────────────────────
// PRD §6.3 — filters are URL-encoded so a view can be shared as a link.
export interface PayoutFilters {
  status?: PayoutStatus[];
  corridor?: Corridor[];
  type?: PayoutType[];
  rail?: Rail[];
  senderId?: string;
  beneficiaryId?: string;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  tags?: string[];
  q?: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: PayoutFilters;
  /** Column ids, in order. */
  columns?: string[];
  createdBy: string;
  createdAt: string;
  shared: boolean;
}

// ─── Notifications ───────────────────────────────────────────────────────────
export interface NotificationPreference {
  event: string;
  label: string;
  category: string;
  description: string;
  email: boolean;
  webhook: boolean;
}

// ─── Alerts (Home) ───────────────────────────────────────────────────────────
export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface ConsoleAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  /** Every alert links to the exact screen that resolves it — PRD §6.2. */
  href: string;
  actionLabel: string;
  count?: number;
}
