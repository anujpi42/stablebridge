// ─── Core Enums ──────────────────────────────────────────────────────────────
export type KYCStatus = 'not_started' | 'pending' | 'approved' | 'rejected' | 'needs_review';
export type KYBStatus = 'not_started' | 'pending' | 'under_review' | 'approved' | 'rejected';
export type MerchantTier = 'starter' | 'growth' | 'enterprise';
export type CryptoToken = 'USDT' | 'USDC';
export type CryptoNetwork = 'TRX' | 'BSC' | 'ETH' | 'MATIC' | 'SOL' | 'BASE';
export type FiatCurrency = 'INR';
export type TransactionType = 'pool_sell' | 'direct_sell';

export type TransactionStatus =
  | 'CREATED'
  | 'BALANCE_CHECK'
  | 'KYC_CHECK'
  | 'KYT_SCREENING'
  | 'TRAVEL_RULE_CHECK'
  | 'CONVERSION_PENDING'
  | 'PAYOUT_INITIATED'
  | 'PAYOUT_PROCESSING'
  | 'COMPLETED'
  | 'PAYOUT_FAILED'
  | 'KYC_REQUIRED'
  | 'KYT_BLOCKED'
  | 'TRAVEL_RULE_BLOCKED'
  | 'REFUND_INITIATED'
  | 'REFUND_COMPLETED';

export const TRANSACTION_STATES: TransactionStatus[] = [
  'CREATED',
  'BALANCE_CHECK',
  'KYC_CHECK',
  'KYT_SCREENING',
  'TRAVEL_RULE_CHECK',
  'CONVERSION_PENDING',
  'PAYOUT_INITIATED',
  'PAYOUT_PROCESSING',
  'COMPLETED',
];

export const TERMINAL_STATES: TransactionStatus[] = [
  'COMPLETED',
  'PAYOUT_FAILED',
  'KYC_REQUIRED',
  'KYT_BLOCKED',
  'TRAVEL_RULE_BLOCKED',
  'REFUND_COMPLETED',
];

// ─── Core Models ─────────────────────────────────────────────────────────────
export interface BankAccount {
  id: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  accountHolderName: string;
  verified: boolean;
}

export interface Customer {
  id: string;
  merchantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  kycStatus: KYCStatus;
  isNRI: boolean;
  bankAccounts: BankAccount[];
  createdAt: string;
  // Hyperverge KYC
  kycProvider?: 'hyperverge' | 'manual' | null;
  hypervergeResult?: HypervergeKYCResult;
  // Liminal Wallet
  walletAddress?: string;
  liminalWalletId?: string;
}

export interface Transaction {
  id: string;
  merchantId: string;
  customerId: string;
  customerName: string;
  type: TransactionType;
  cryptoToken: CryptoToken;
  cryptoNetwork: CryptoNetwork;
  cryptoAmount: number;
  fiatCurrency: FiatCurrency;
  fiatAmount: number;
  exchangeRate: number;
  platformFee: number;
  netAmount: number;
  status: TransactionStatus;
  bankAccountId: string;
  bankRef?: string;
  txnHash?: string;
  createdAt: string;
  updatedAt: string;
  // Integration fields
  kytResult?: KYTResult;
  travelRuleData?: TravelRuleData;
  fircNumber?: string;
}

export interface Merchant {
  id: string;
  companyName: string;
  email: string;
  phone: string;
  country: string;
  businessType: string;
  website: string;
  estimatedVolume: string;
  kybStatus: KYBStatus;
  apiKey: string;
  clientSecret: string;
  webhookUrl: string;
  webhookSecret: string;
  tier: MerchantTier;
  poolBalance: number;
  createdAt: string;
  // Liminal wallets
  liminalPoolWalletId?: string;
  liminalPoolWalletAddress?: string;
  liminalHotWalletId?: string;
  liminalHotWalletAddress?: string;
}

export interface Quote {
  fromToken: CryptoToken;
  fromNetwork: CryptoNetwork;
  toFiat: FiatCurrency;
  cryptoAmount: number;
  fiatAmount: number;
  exchangeRate: number;
  platformFee: number;
  feeAmount: number;
  netFiatAmount: number;
  expiresAt: string;
  quoteId: string;
}

// ─── Hyperverge KYC ──────────────────────────────────────────────────────────
export type HypervergeDocType = 'aadhaar' | 'pan' | 'passport' | 'driving_license';
export type HypervergeKYCStatus =
  | 'pending'
  | 'processing'
  | 'auto_approved'
  | 'auto_declined'
  | 'needs_review'
  | 'manually_approved'
  | 'manually_declined';

export interface HypervergeKYCResult {
  requestId: string;
  status: HypervergeKYCStatus;
  documentType: HypervergeDocType;
  confidence: number;       // 0–100
  matchScore: number;       // 0–100
  livenessScore: number;    // 0–100
  extractedData: {
    name: string;
    dob: string;
    documentNumber: string;
    address?: string;
  };
  riskFlags: string[];
  completedAt: string;
}

// ─── Liminal Wallet / Custody ─────────────────────────────────────────────────
export interface LiminalWallet {
  id: string;
  walletId: string;            // Liminal internal ID
  address: string;
  network: CryptoNetwork;
  token: CryptoToken;
  balance: number;
  type: 'merchant_pool' | 'merchant_hot' | 'customer';
  ownerId: string;             // merchantId or customerId
  label: string;
  createdAt: string;
  lastActivity?: string;
}

// ─── Chainalysis KYT ──────────────────────────────────────────────────────────
export type KYTRiskLevel = 'low' | 'medium' | 'high' | 'severe';
export type KYTAlertCategory =
  | 'darknet_market'
  | 'mixer'
  | 'sanctions'
  | 'fraud'
  | 'ransomware'
  | 'exchange_high_risk'
  | 'p2p_exchange_high_risk'
  | 'stolen_funds'
  | 'other';

export interface KYTAlert {
  category: KYTAlertCategory;
  severity: KYTRiskLevel;
  description: string;
  exposure: number;            // % of funds from this category
}

export interface KYTResult {
  transactionId: string;
  chainalysisId: string;
  riskScore: number;           // 0–10
  riskLevel: KYTRiskLevel;
  alerts: KYTAlert[];
  clusterName?: string;
  screenedAt: string;
  status: 'pending' | 'passed' | 'flagged' | 'blocked';
  requiresReview: boolean;
}

// ─── Notabene Travel Rule ─────────────────────────────────────────────────────
export type TravelRuleStatus = 'not_required' | 'pending' | 'compliant' | 'blocked' | 'exempted';

export interface VASPInfo {
  did: string;
  name: string;
  jurisdiction: string;
  leiCode?: string;
  website?: string;
}

export interface IVMS101Data {
  originatorName: string;
  originatorAccount: string;
  originatorAddress: string;
  originatorCountry: string;
  originatorDOB: string;
  beneficiaryName: string;
  beneficiaryAccount: string;
  beneficiaryCountry: string;
}

export interface TravelRuleData {
  transactionId: string;
  notabeneId: string;
  status: TravelRuleStatus;
  threshold: number;           // 1000 USD
  amountUSD: number;
  required: boolean;
  ivms101: IVMS101Data | null;
  sentAt?: string;
  counterpartyVASP?: VASPInfo;
}

// ─── Team ──────────────────────────────────────────────────────────────────────
export type TeamRole = 'owner' | 'admin' | 'operations' | 'finance' | 'readonly';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  status: 'active' | 'invited' | 'suspended';
  lastActive: string;
  createdAt: string;
}

// ─── Audit Log ────────────────────────────────────────────────────────────────
export type AuditAction =
  | 'merchant_onboarded'
  | 'kyb_approved'
  | 'customer_created'
  | 'kyc_initiated'
  | 'kyc_approved'
  | 'kyc_declined'
  | 'transaction_created'
  | 'transaction_completed'
  | 'transaction_failed'
  | 'kyt_screened'
  | 'kyt_flagged'
  | 'kyt_blocked'
  | 'travel_rule_sent'
  | 'travel_rule_compliant'
  | 'api_key_rotated'
  | 'webhook_configured'
  | 'team_member_added'
  | 'team_member_removed'
  | 'pool_topup_requested'
  | 'pool_topup_completed'
  | 'bulk_payment_created'
  | 'bulk_payment_completed'
  | 'report_generated'
  | 'wallet_generated'
  | 'beneficiary_created';

export interface AuditLog {
  id: string;
  action: AuditAction;
  actor: string;               // email or 'system'
  entityType: 'merchant' | 'customer' | 'transaction' | 'team' | 'system' | 'wallet' | 'compliance';
  entityId: string;
  description: string;
  metadata: Record<string, string | number | boolean>;
  ipAddress: string;
  timestamp: string;
}

// ─── Beneficiary ─────────────────────────────────────────────────────────────
export interface Beneficiary {
  id: string;
  merchantId: string;
  name: string;
  email?: string;
  phone?: string;
  country: string;
  bankAccounts: BankAccount[];
  relationship: 'employee' | 'vendor' | 'freelancer' | 'partner' | 'other';
  kycStatus: KYCStatus;
  totalPaid: number;
  transactionCount: number;
  createdAt: string;
  notes?: string;
}

// ─── Bulk Payment ─────────────────────────────────────────────────────────────
export type BulkJobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'partial';

export interface BulkPaymentRow {
  rowId: string;
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  amount: number;
  token: CryptoToken;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  transactionId?: string;
  error?: string;
}

export interface BulkPaymentJob {
  id: string;
  merchantId: string;
  name: string;
  status: BulkJobStatus;
  totalRows: number;
  processedRows: number;
  successRows: number;
  failedRows: number;
  totalAmount: number;
  token: CryptoToken;
  createdAt: string;
  completedAt?: string;
  rows: BulkPaymentRow[];
}

// ─── Pool Top-up ──────────────────────────────────────────────────────────────
export type TopupStatus = 'awaiting_deposit' | 'detected' | 'confirming' | 'credited' | 'expired';

export interface PoolTopup {
  id: string;
  merchantId: string;
  amount: number;
  token: CryptoToken;
  network: CryptoNetwork;
  depositAddress: string;
  txHash?: string;
  status: TopupStatus;
  createdAt: string;
  expiresAt: string;
  confirmedAt?: string;
  confirmations?: number;
}

// ─── Reports ─────────────────────────────────────────────────────────────────
export type ReportType = 'settlement' | 'firc_bundle' | 'transaction_summary' | 'compliance_summary' | 'reconciliation';
export type ReportStatus = 'generating' | 'ready' | 'failed';
export type ReportFormat = 'pdf' | 'csv' | 'xlsx';

export interface Report {
  id: string;
  merchantId: string;
  type: ReportType;
  name: string;
  periodFrom: string;
  periodTo: string;
  status: ReportStatus;
  fileSize?: string;
  transactionCount?: number;
  totalVolume?: number;
  generatedAt?: string;
  createdAt: string;
  format: ReportFormat;
}

// ─── Webhook Delivery ─────────────────────────────────────────────────────────
export type WebhookDeliveryStatus = 'success' | 'failed' | 'retrying' | 'pending';

export interface WebhookDelivery {
  id: string;
  merchantId: string;
  event: string;
  url: string;
  status: WebhookDeliveryStatus;
  statusCode?: number;
  attempts: number;
  duration?: number;           // ms
  requestBody: string;
  responseBody?: string;
  createdAt: string;
  lastAttemptAt: string;
}

// ─── Notification Preference ──────────────────────────────────────────────────
export interface NotificationPreference {
  event: string;
  label: string;
  category: string;
  email: boolean;
  sms: boolean;
  webhook: boolean;
}

// ─── Integration Status ───────────────────────────────────────────────────────
export type IntegrationProvider = 'hyperverge' | 'liminal' | 'chainalysis' | 'notabene';

export interface IntegrationStatus {
  provider: IntegrationProvider;
  name: string;
  status: 'connected' | 'degraded' | 'disconnected';
  lastPing: string;
  apiCallsToday: number;
  successRate: number;
  latencyMs: number;
}

// ─── Exchange Rate ─────────────────────────────────────────────────────────────
export interface ExchangeRatePoint {
  time: string;
  rate: number;
  volume: number;
}
