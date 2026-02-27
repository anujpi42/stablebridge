import {
  Customer, Merchant, Transaction, BankAccount,
  Beneficiary, BulkPaymentJob, TeamMember, AuditLog,
  Report, WebhookDelivery, LiminalWallet, KYTResult, TravelRuleData,
  HypervergeKYCResult,
} from '../types';

let idCounter = 1000;
export function generateId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now()}_${idCounter}`;
}

export function generateApiKey(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let key = 'sb_live_';
  for (let i = 0; i < 32; i++) key += chars.charAt(Math.floor(Math.random() * chars.length));
  return key;
}

export function generateSecret(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'sbsk_';
  for (let i = 0; i < 40; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

export function generateWalletAddress(network: string): string {
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  if (network === 'TRX') {
    return 'T' + Array.from({ length: 33 }, () => '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.charAt(Math.floor(Math.random() * 58))).join('');
  }
  return '0x' + Array.from({ length: 40 }, hex).join('');
}

export function generateLiminalWalletId(): string {
  return `LIM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

export function formatCurrency(amount: number, currency: string = 'INR'): string {
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  }
  return `${amount.toFixed(2)} ${currency}`;
}

export function formatCrypto(amount: number, token: string): string {
  return `${amount.toFixed(4)} ${token}`;
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDateShort(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function maskApiKey(key: string): string {
  if (key.length < 12) return key;
  return key.substring(0, 12) + '•'.repeat(key.length - 16) + key.substring(key.length - 4);
}

export function getExchangeRate(): number {
  const base = 83.5;
  const variance = (Math.random() - 0.5) * 0.4;
  return parseFloat((base + variance).toFixed(4));
}

export function calculateQuote(cryptoAmount: number, rate: number, feePct: number = 0.5) {
  const grossFiat = cryptoAmount * rate;
  const feeAmount = grossFiat * (feePct / 100);
  const netFiat = grossFiat - feeAmount;
  return {
    grossFiat: parseFloat(grossFiat.toFixed(2)),
    feeAmount: parseFloat(feeAmount.toFixed(2)),
    netFiat: parseFloat(netFiat.toFixed(2)),
  };
}

function randomBankName(): string {
  const banks = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank', 'Yes Bank', 'Punjab National Bank'];
  return banks[Math.floor(Math.random() * banks.length)];
}

function randomIfsc(): string {
  const prefixes = ['HDFC', 'ICIC', 'SBIN', 'UTIB', 'KKBK'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const digits = Math.floor(Math.random() * 9000000 + 1000000);
  return `${prefix}0${digits}`;
}

function makeHypervergeResult(name: string, docType: HypervergeKYCResult['documentType']): HypervergeKYCResult {
  return {
    requestId: `HV-REQ-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    status: 'auto_approved',
    documentType: docType,
    confidence: 94 + Math.random() * 5,
    matchScore: 91 + Math.random() * 8,
    livenessScore: 96 + Math.random() * 3,
    extractedData: {
      name,
      dob: '1990-05-15',
      documentNumber: docType === 'aadhaar' ? `${Math.floor(Math.random() * 9000 + 1000)} ${Math.floor(Math.random() * 9000 + 1000)} ${Math.floor(Math.random() * 9000 + 1000)}` : `${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Math.floor(Math.random() * 900000 + 100000)}`,
      address: '123, MG Road, Bengaluru, Karnataka - 560001',
    },
    riskFlags: [],
    completedAt: new Date(Date.now() - Math.random() * 86400000).toISOString(),
  };
}

function makeKYTResult(txnId: string, cryptoAmount: number): KYTResult {
  return {
    transactionId: txnId,
    chainalysisId: `CHA-${txnId.replace('txn_', '')}`,
    riskScore: cryptoAmount > 1000 ? 1.2 + Math.random() * 1.5 : 0.3 + Math.random() * 0.9,
    riskLevel: 'low',
    alerts: [],
    screenedAt: new Date(Date.now() - Math.random() * 3600000).toISOString(),
    status: 'passed',
    requiresReview: false,
  };
}

function makeTravelRuleData(txnId: string, amountUSD: number, customerName: string, bankAccountId: string): TravelRuleData {
  const required = amountUSD >= 1000;
  return {
    transactionId: txnId,
    notabeneId: `NTB-${txnId.replace('txn_', '')}`,
    status: required ? 'compliant' : 'not_required',
    threshold: 1000,
    amountUSD,
    required,
    ivms101: required ? {
      originatorName: 'StableBridge Platform',
      originatorAccount: 'SB-POOL-001',
      originatorAddress: 'Level 8, 1 Martin Place, Sydney NSW 2000',
      originatorCountry: 'AU',
      originatorDOB: '1990-01-01',
      beneficiaryName: customerName,
      beneficiaryAccount: bankAccountId,
      beneficiaryCountry: 'IN',
    } : null,
    sentAt: required ? new Date(Date.now() - Math.random() * 3600000).toISOString() : undefined,
    counterpartyVASP: required ? {
      did: 'did:ethr:0xrbi1234567890',
      name: 'Reserve Bank of India VASP',
      jurisdiction: 'IN',
    } : undefined,
  };
}

export function generateSeedData(merchantId: string): {
  customers: Customer[];
  transactions: Transaction[];
  beneficiaries: Beneficiary[];
  bulkJobs: BulkPaymentJob[];
  teamMembers: TeamMember[];
  auditLogs: AuditLog[];
  reports: Report[];
  webhookDeliveries: WebhookDelivery[];
  wallets: LiminalWallet[];
  kytResults: KYTResult[];
  travelRuleData: TravelRuleData[];
} {
  const now = Date.now();

  // ── Customers ───────────────────────────────────────────────────────────────
  const customers: Customer[] = [
    {
      id: 'cust_001', merchantId,
      firstName: 'Rahul', lastName: 'Sharma',
      email: 'rahul.sharma@gmail.com', phone: '+919876543210',
      country: 'IN', kycStatus: 'approved', isNRI: false,
      kycProvider: 'hyperverge',
      hypervergeResult: makeHypervergeResult('Rahul Sharma', 'aadhaar'),
      walletAddress: generateWalletAddress('ETH'),
      liminalWalletId: generateLiminalWalletId(),
      bankAccounts: [{ id: 'bank_001', accountNumber: '1234567890', ifsc: 'HDFC0001234', bankName: 'HDFC Bank', accountHolderName: 'Rahul Sharma', verified: true }],
      createdAt: new Date(now - 7 * 86400000).toISOString(),
    },
    {
      id: 'cust_002', merchantId,
      firstName: 'Priya', lastName: 'Patel',
      email: 'priya.patel@outlook.com', phone: '+919845012345',
      country: 'IN', kycStatus: 'approved', isNRI: false,
      kycProvider: 'hyperverge',
      hypervergeResult: makeHypervergeResult('Priya Patel', 'pan'),
      walletAddress: generateWalletAddress('ETH'),
      liminalWalletId: generateLiminalWalletId(),
      bankAccounts: [{ id: 'bank_002', accountNumber: '9876543210', ifsc: 'ICIC0005678', bankName: 'ICICI Bank', accountHolderName: 'Priya Patel', verified: true }],
      createdAt: new Date(now - 5 * 86400000).toISOString(),
    },
    {
      id: 'cust_003', merchantId,
      firstName: 'Arjun', lastName: 'Mehta',
      email: 'arjun.mehta@proton.me', phone: '+917654321098',
      country: 'US', kycStatus: 'approved', isNRI: true,
      kycProvider: 'hyperverge',
      hypervergeResult: makeHypervergeResult('Arjun Mehta', 'passport'),
      walletAddress: generateWalletAddress('TRX'),
      liminalWalletId: generateLiminalWalletId(),
      bankAccounts: [{ id: 'bank_003', accountNumber: '4567891230', ifsc: 'SBIN0009876', bankName: 'State Bank of India', accountHolderName: 'Arjun Mehta', verified: true }],
      createdAt: new Date(now - 3 * 86400000).toISOString(),
    },
    {
      id: 'cust_004', merchantId,
      firstName: 'Kavya', lastName: 'Reddy',
      email: 'kavya.reddy@gmail.com', phone: '+919123456789',
      country: 'IN', kycStatus: 'needs_review', isNRI: false,
      kycProvider: 'hyperverge',
      hypervergeResult: { ...makeHypervergeResult('Kavya Reddy', 'aadhaar'), status: 'needs_review', confidence: 71, matchScore: 68 },
      bankAccounts: [],
      createdAt: new Date(now - 1 * 86400000).toISOString(),
    },
    {
      id: 'cust_005', merchantId,
      firstName: 'Vikram', lastName: 'Singh',
      email: 'vikram.singh@company.com', phone: '+919988776655',
      country: 'IN', kycStatus: 'not_started', isNRI: false,
      kycProvider: null,
      bankAccounts: [],
      createdAt: new Date(now - 2 * 3600000).toISOString(),
    },
  ];

  // ── Transactions ────────────────────────────────────────────────────────────
  const txns: Array<{ id: string; custId: string; custName: string; amount: number; token: 'USDT' | 'USDC'; network: 'TRX' | 'BSC' | 'ETH' | 'MATIC'; bankId: string; hoursAgo: number; daysAgo: number }> = [
    { id: 'txn_001', custId: 'cust_001', custName: 'Rahul Sharma', amount: 500, token: 'USDT', network: 'TRX', bankId: 'bank_001', hoursAgo: 6, daysAgo: 0 },
    { id: 'txn_002', custId: 'cust_002', custName: 'Priya Patel', amount: 200, token: 'USDC', network: 'ETH', bankId: 'bank_002', hoursAgo: 4, daysAgo: 0 },
    { id: 'txn_003', custId: 'cust_003', custName: 'Arjun Mehta', amount: 1000, token: 'USDT', network: 'BSC', bankId: 'bank_003', hoursAgo: 1, daysAgo: 0 },
    { id: 'txn_004', custId: 'cust_001', custName: 'Rahul Sharma', amount: 250, token: 'USDT', network: 'MATIC', bankId: 'bank_001', hoursAgo: 48, daysAgo: 2 },
    { id: 'txn_005', custId: 'cust_002', custName: 'Priya Patel', amount: 750, token: 'USDC', network: 'MATIC', bankId: 'bank_002', hoursAgo: 24, daysAgo: 1 },
  ];

  const kytResults: KYTResult[] = [];
  const travelRuleData: TravelRuleData[] = [];

  const transactions: Transaction[] = txns.map((t, i) => {
    const rate = 83.5;
    const fiat = t.amount * rate;
    const fee = fiat * 0.005;
    const net = fiat - fee;
    const isCompleted = i !== 2;
    const kyt = makeKYTResult(t.id, t.amount);
    const tr = makeTravelRuleData(t.id, t.amount, t.custName, t.bankId);
    kytResults.push(kyt);
    travelRuleData.push(tr);

    return {
      id: t.id, merchantId,
      customerId: t.custId, customerName: t.custName,
      type: 'pool_sell',
      cryptoToken: t.token, cryptoNetwork: t.network,
      cryptoAmount: t.amount, fiatCurrency: 'INR',
      fiatAmount: fiat, exchangeRate: rate,
      platformFee: 0.5, netAmount: net,
      status: isCompleted ? 'COMPLETED' : 'PAYOUT_PROCESSING',
      bankAccountId: t.bankId,
      bankRef: isCompleted ? `IMPS2024020${i + 1}001` : undefined,
      txnHash: `0x${Math.random().toString(16).substring(2, 42)}`,
      fircNumber: isCompleted ? `FIRC2024${String(Date.now()).slice(-8)}` : undefined,
      kytResult: kyt,
      travelRuleData: tr,
      createdAt: new Date(now - t.hoursAgo * 3600000).toISOString(),
      updatedAt: new Date(now - t.hoursAgo * 3600000 + 180000).toISOString(),
    };
  });

  // ── Wallets ─────────────────────────────────────────────────────────────────
  const wallets: LiminalWallet[] = [
    { id: 'wal_pool_001', walletId: generateLiminalWalletId(), address: generateWalletAddress('TRX'), network: 'TRX', token: 'USDT', balance: 5000, type: 'merchant_pool', ownerId: merchantId, label: 'Pool Wallet (TRC20)', createdAt: new Date(now - 10 * 86400000).toISOString(), lastActivity: new Date(now - 1 * 3600000).toISOString() },
    { id: 'wal_hot_001', walletId: generateLiminalWalletId(), address: generateWalletAddress('ETH'), network: 'ETH', token: 'USDC', balance: 1250.5, type: 'merchant_hot', ownerId: merchantId, label: 'Hot Wallet (ERC20)', createdAt: new Date(now - 10 * 86400000).toISOString(), lastActivity: new Date(now - 4 * 3600000).toISOString() },
    { id: 'wal_cust_001', walletId: generateLiminalWalletId(), address: customers[0].walletAddress!, network: 'ETH', token: 'USDT', balance: 0, type: 'customer', ownerId: 'cust_001', label: 'Rahul Sharma', createdAt: new Date(now - 7 * 86400000).toISOString() },
    { id: 'wal_cust_002', walletId: generateLiminalWalletId(), address: customers[1].walletAddress!, network: 'ETH', token: 'USDT', balance: 0, type: 'customer', ownerId: 'cust_002', label: 'Priya Patel', createdAt: new Date(now - 5 * 86400000).toISOString() },
    { id: 'wal_cust_003', walletId: generateLiminalWalletId(), address: customers[2].walletAddress!, network: 'TRX', token: 'USDT', balance: 0, type: 'customer', ownerId: 'cust_003', label: 'Arjun Mehta', createdAt: new Date(now - 3 * 86400000).toISOString() },
  ];

  // ── Beneficiaries ───────────────────────────────────────────────────────────
  const beneficiaries: Beneficiary[] = [
    { id: 'ben_001', merchantId, name: 'Ananya Krishnan', email: 'ananya.k@vendor.com', phone: '+919771234567', country: 'IN', relationship: 'vendor', kycStatus: 'approved', totalPaid: 125000, transactionCount: 8, bankAccounts: [{ id: 'bbank_001', accountNumber: '1122334455', ifsc: 'HDFC0002345', bankName: 'HDFC Bank', accountHolderName: 'Ananya Krishnan', verified: true }], createdAt: new Date(now - 15 * 86400000).toISOString() },
    { id: 'ben_002', merchantId, name: 'Suresh Babu', email: 'suresh@freelancer.io', phone: '+919882345678', country: 'IN', relationship: 'freelancer', kycStatus: 'approved', totalPaid: 45000, transactionCount: 3, bankAccounts: [{ id: 'bbank_002', accountNumber: '5566778899', ifsc: 'SBIN0003456', bankName: 'State Bank of India', accountHolderName: 'Suresh Babu', verified: true }], createdAt: new Date(now - 10 * 86400000).toISOString() },
    { id: 'ben_003', merchantId, name: 'Meena Iyer', country: 'IN', relationship: 'employee', kycStatus: 'approved', totalPaid: 320000, transactionCount: 24, bankAccounts: [{ id: 'bbank_003', accountNumber: '9900112233', ifsc: 'ICIC0004567', bankName: 'ICICI Bank', accountHolderName: 'Meena Iyer', verified: true }], createdAt: new Date(now - 20 * 86400000).toISOString() },
    { id: 'ben_004', merchantId, name: 'Rajesh Kumar', email: 'rajesh.k@partner.co', country: 'IN', relationship: 'partner', kycStatus: 'not_started', totalPaid: 0, transactionCount: 0, bankAccounts: [], createdAt: new Date(now - 2 * 86400000).toISOString() },
  ];

  // ── Bulk Jobs ───────────────────────────────────────────────────────────────
  const bulkRows = beneficiaries.slice(0, 3).map((b, i): { rowId: string; beneficiaryName: string; accountNumber: string; ifsc: string; bankName: string; amount: number; token: 'USDT' | 'USDC'; status: 'pending' | 'processing' | 'completed' | 'failed'; transactionId?: string } => ({
    rowId: `row_${i + 1}`,
    beneficiaryName: b.name,
    accountNumber: b.bankAccounts[0]?.accountNumber || '',
    ifsc: b.bankAccounts[0]?.ifsc || '',
    bankName: b.bankAccounts[0]?.bankName || '',
    amount: [500, 250, 1500][i],
    token: 'USDT',
    status: 'completed',
    transactionId: `txn_bulk_${i + 1}`,
  }));

  const bulkJobs: BulkPaymentJob[] = [
    {
      id: 'bulk_001', merchantId, name: 'March Vendor Payouts',
      status: 'completed', totalRows: 3, processedRows: 3, successRows: 3, failedRows: 0,
      totalAmount: 2250, token: 'USDT',
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      completedAt: new Date(now - 2 * 86400000 + 180000).toISOString(),
      rows: bulkRows,
    },
  ];

  // ── Team Members ─────────────────────────────────────────────────────────────
  const teamMembers: TeamMember[] = [
    { id: 'team_001', name: 'Anuj Sharma', email: 'anuj@company.com', role: 'owner', status: 'active', lastActive: new Date().toISOString(), createdAt: new Date(now - 30 * 86400000).toISOString() },
    { id: 'team_002', name: 'Preethi Nair', email: 'preethi@company.com', role: 'operations', status: 'active', lastActive: new Date(now - 2 * 3600000).toISOString(), createdAt: new Date(now - 20 * 86400000).toISOString() },
    { id: 'team_003', name: 'Dev Kapoor', email: 'dev@company.com', role: 'finance', status: 'active', lastActive: new Date(now - 1 * 86400000).toISOString(), createdAt: new Date(now - 15 * 86400000).toISOString() },
    { id: 'team_004', name: 'Sara Ahmed', email: 'sara@partner.com', role: 'readonly', status: 'invited', lastActive: new Date(now - 5 * 86400000).toISOString(), createdAt: new Date(now - 3 * 86400000).toISOString() },
  ];

  // ── Audit Logs ───────────────────────────────────────────────────────────────
  const auditLogs: AuditLog[] = [
    { id: 'log_001', action: 'merchant_onboarded', actor: 'anuj@company.com', entityType: 'merchant', entityId: merchantId, description: 'Merchant account created and KYB submitted', metadata: { companyName: 'Demo Corp' }, ipAddress: '103.21.45.67', timestamp: new Date(now - 30 * 86400000).toISOString() },
    { id: 'log_002', action: 'kyb_approved', actor: 'system', entityType: 'merchant', entityId: merchantId, description: 'KYB automatically approved in sandbox mode', metadata: {}, ipAddress: '10.0.0.1', timestamp: new Date(now - 30 * 86400000 + 5000).toISOString() },
    { id: 'log_003', action: 'wallet_generated', actor: 'system', entityType: 'wallet', entityId: 'wal_pool_001', description: 'Liminal pool wallet generated via MPC', metadata: { network: 'TRX', token: 'USDT' }, ipAddress: '10.0.0.1', timestamp: new Date(now - 30 * 86400000 + 6000).toISOString() },
    { id: 'log_004', action: 'customer_created', actor: 'anuj@company.com', entityType: 'customer', entityId: 'cust_001', description: 'Customer Rahul Sharma added', metadata: { email: 'rahul.sharma@gmail.com' }, ipAddress: '103.21.45.67', timestamp: new Date(now - 7 * 86400000).toISOString() },
    { id: 'log_005', action: 'kyc_initiated', actor: 'anuj@company.com', entityType: 'customer', entityId: 'cust_001', description: 'Hyperverge KYC initiated for Rahul Sharma', metadata: { documentType: 'aadhaar' }, ipAddress: '103.21.45.67', timestamp: new Date(now - 7 * 86400000 + 60000).toISOString() },
    { id: 'log_006', action: 'kyc_approved', actor: 'system', entityType: 'customer', entityId: 'cust_001', description: 'Hyperverge KYC auto-approved (confidence: 97.2%)', metadata: { confidence: 97.2 }, ipAddress: '10.0.0.1', timestamp: new Date(now - 7 * 86400000 + 90000).toISOString() },
    { id: 'log_007', action: 'transaction_created', actor: 'anuj@company.com', entityType: 'transaction', entityId: 'txn_001', description: 'Transaction txn_001 created: 500 USDT → INR', metadata: { amount: 500, token: 'USDT' }, ipAddress: '103.21.45.67', timestamp: new Date(now - 6 * 3600000).toISOString() },
    { id: 'log_008', action: 'kyt_screened', actor: 'system', entityType: 'compliance', entityId: 'txn_001', description: 'Chainalysis KYT screening passed (risk: low)', metadata: { riskScore: 0.8, riskLevel: 'low' }, ipAddress: '10.0.0.1', timestamp: new Date(now - 6 * 3600000 + 15000).toISOString() },
    { id: 'log_009', action: 'travel_rule_sent', actor: 'system', entityType: 'compliance', entityId: 'txn_003', description: 'Notabene travel rule data sent (>$1000 threshold)', metadata: { amountUSD: 1000, counterpartyVASP: 'RBI VASP' }, ipAddress: '10.0.0.1', timestamp: new Date(now - 1 * 3600000 + 10000).toISOString() },
    { id: 'log_010', action: 'transaction_completed', actor: 'system', entityType: 'transaction', entityId: 'txn_001', description: 'Transaction completed, FIRC generated', metadata: { fircNumber: 'FIRC2024001', bankRef: 'IMPS20240201001' }, ipAddress: '10.0.0.1', timestamp: new Date(now - 5.95 * 3600000).toISOString() },
    { id: 'log_011', action: 'bulk_payment_created', actor: 'anuj@company.com', entityType: 'system', entityId: 'bulk_001', description: 'Bulk payment job "March Vendor Payouts" created (3 rows)', metadata: { rows: 3, totalAmount: 2250 }, ipAddress: '103.21.45.67', timestamp: new Date(now - 2 * 86400000).toISOString() },
    { id: 'log_012', action: 'api_key_rotated', actor: 'anuj@company.com', entityType: 'merchant', entityId: merchantId, description: 'API key rotated for security', metadata: {}, ipAddress: '103.21.45.67', timestamp: new Date(now - 5 * 86400000).toISOString() },
  ];

  // ── Reports ─────────────────────────────────────────────────────────────────
  const reports: Report[] = [
    { id: 'rep_001', merchantId, type: 'settlement', name: 'February 2024 Settlement Report', periodFrom: '2024-02-01', periodTo: '2024-02-29', status: 'ready', fileSize: '128 KB', transactionCount: 47, totalVolume: 23500, generatedAt: new Date(now - 1 * 86400000).toISOString(), createdAt: new Date(now - 1 * 86400000).toISOString(), format: 'pdf' },
    { id: 'rep_002', merchantId, type: 'firc_bundle', name: 'FIRC Bundle – Feb 2024', periodFrom: '2024-02-01', periodTo: '2024-02-29', status: 'ready', fileSize: '2.1 MB', transactionCount: 47, generatedAt: new Date(now - 1 * 86400000).toISOString(), createdAt: new Date(now - 1 * 86400000).toISOString(), format: 'pdf' },
    { id: 'rep_003', merchantId, type: 'compliance_summary', name: 'Compliance Summary – Feb 2024', periodFrom: '2024-02-01', periodTo: '2024-02-29', status: 'ready', fileSize: '96 KB', transactionCount: 47, generatedAt: new Date(now - 12 * 3600000).toISOString(), createdAt: new Date(now - 12 * 3600000).toISOString(), format: 'pdf' },
    { id: 'rep_004', merchantId, type: 'transaction_summary', name: 'Transaction Export – Last 30 days', periodFrom: new Date(now - 30 * 86400000).toISOString().split('T')[0], periodTo: new Date().toISOString().split('T')[0], status: 'ready', fileSize: '54 KB', transactionCount: 62, totalVolume: 31250, generatedAt: new Date(now - 3 * 3600000).toISOString(), createdAt: new Date(now - 3 * 3600000).toISOString(), format: 'csv' },
  ];

  // ── Webhook Deliveries ───────────────────────────────────────────────────────
  const webhookEvents = [
    { event: 'transaction.completed', txnId: 'txn_001', hoursAgo: 5.95, success: true, code: 200 },
    { event: 'customer.kyc_approved', txnId: 'cust_001', hoursAgo: 7, success: true, code: 200 },
    { event: 'transaction.completed', txnId: 'txn_002', hoursAgo: 3.95, success: true, code: 200 },
    { event: 'transaction.kyt_screened', txnId: 'txn_003', hoursAgo: 0.95, success: false, code: 503 },
    { event: 'pool.low_balance', txnId: merchantId, hoursAgo: 0.5, success: true, code: 200 },
  ];

  const webhookDeliveries: WebhookDelivery[] = webhookEvents.map((w, i) => ({
    id: `wh_${i + 1}`, merchantId,
    event: w.event,
    url: 'https://api.yourplatform.com/webhooks/stablebridge',
    status: w.success ? 'success' : 'failed',
    statusCode: w.code,
    attempts: w.success ? 1 : 3,
    duration: 120 + Math.floor(Math.random() * 200),
    requestBody: JSON.stringify({ event: w.event, data: { id: w.txnId }, timestamp: new Date(now - w.hoursAgo * 3600000).toISOString() }),
    responseBody: w.success ? '{"status":"ok"}' : '{"error":"Service Unavailable"}',
    createdAt: new Date(now - w.hoursAgo * 3600000).toISOString(),
    lastAttemptAt: new Date(now - w.hoursAgo * 3600000 + 500).toISOString(),
  }));

  return { customers, transactions, beneficiaries, bulkJobs, teamMembers, auditLogs, reports, webhookDeliveries, wallets, kytResults, travelRuleData };
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PAYOUT_PROCESSING: 'bg-blue-50 text-blue-700 border-blue-200',
    PAYOUT_INITIATED: 'bg-blue-50 text-blue-700 border-blue-200',
    CONVERSION_PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    TRAVEL_RULE_CHECK: 'bg-purple-50 text-purple-700 border-purple-200',
    KYT_SCREENING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    KYC_CHECK: 'bg-amber-50 text-amber-700 border-amber-200',
    BALANCE_CHECK: 'bg-amber-50 text-amber-700 border-amber-200',
    CREATED: 'bg-slate-50 text-slate-600 border-slate-200',
    PAYOUT_FAILED: 'bg-red-50 text-red-700 border-red-200',
    KYT_BLOCKED: 'bg-red-50 text-red-700 border-red-200',
    TRAVEL_RULE_BLOCKED: 'bg-orange-50 text-orange-700 border-orange-200',
    KYC_REQUIRED: 'bg-red-50 text-red-700 border-red-200',
    REFUND_INITIATED: 'bg-orange-50 text-orange-700 border-orange-200',
    REFUND_COMPLETED: 'bg-slate-50 text-slate-600 border-slate-200',
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    auto_approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    manually_approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    needs_review: 'bg-orange-50 text-orange-700 border-orange-200',
    not_started: 'bg-slate-50 text-slate-600 border-slate-200',
    rejected: 'bg-red-50 text-red-700 border-red-200',
    auto_declined: 'bg-red-50 text-red-700 border-red-200',
    under_review: 'bg-blue-50 text-blue-700 border-blue-200',
    low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    high: 'bg-orange-50 text-orange-700 border-orange-200',
    severe: 'bg-red-50 text-red-700 border-red-200',
    passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    flagged: 'bg-orange-50 text-orange-700 border-orange-200',
    blocked: 'bg-red-50 text-red-700 border-red-200',
    compliant: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    not_required: 'bg-slate-50 text-slate-600 border-slate-200',
    connected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    degraded: 'bg-amber-50 text-amber-700 border-amber-200',
    disconnected: 'bg-red-50 text-red-700 border-red-200',
  };
  return map[status] || 'bg-slate-50 text-slate-600 border-slate-200';
}

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    CREATED: 'Created',
    BALANCE_CHECK: 'Balance Check',
    KYC_CHECK: 'KYC Check',
    KYT_SCREENING: 'KYT Screening',
    TRAVEL_RULE_CHECK: 'Travel Rule',
    CONVERSION_PENDING: 'Converting',
    PAYOUT_INITIATED: 'Payout Initiated',
    PAYOUT_PROCESSING: 'Processing',
    COMPLETED: 'Completed',
    PAYOUT_FAILED: 'Failed',
    KYT_BLOCKED: 'KYT Blocked',
    TRAVEL_RULE_BLOCKED: 'Travel Rule Blocked',
    KYC_REQUIRED: 'KYC Required',
    REFUND_INITIATED: 'Refunding',
    REFUND_COMPLETED: 'Refunded',
    approved: 'Approved',
    auto_approved: 'Auto Approved',
    manually_approved: 'Approved',
    needs_review: 'Needs Review',
    pending: 'Pending',
    processing: 'Processing',
    not_started: 'Not Started',
    rejected: 'Rejected',
    auto_declined: 'Declined',
    under_review: 'Under Review',
    low: 'Low Risk',
    medium: 'Medium Risk',
    high: 'High Risk',
    severe: 'Severe',
    passed: 'Passed',
    flagged: 'Flagged',
    blocked: 'Blocked',
    compliant: 'Compliant',
    not_required: 'Not Required',
    connected: 'Connected',
    degraded: 'Degraded',
    disconnected: 'Disconnected',
  };
  return map[status] || status;
}

export function getDayVolume(transactions: Transaction[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    result[key] = 0;
  }
  transactions
    .filter(t => t.status === 'COMPLETED')
    .forEach(t => {
      const key = new Date(t.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      if (result[key] !== undefined) result[key] += t.cryptoAmount;
    });
  return result;
}

export function getKYTRiskColor(level: string): string {
  const map: Record<string, string> = {
    low: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    medium: 'text-amber-600 bg-amber-50 border-amber-200',
    high: 'text-orange-600 bg-orange-50 border-orange-200',
    severe: 'text-red-600 bg-red-50 border-red-200',
  };
  return map[level] || 'text-slate-600 bg-slate-50 border-slate-200';
}

export function randomIP(): string {
  return `${Math.floor(Math.random() * 200 + 50)}.${Math.floor(Math.random() * 200 + 50)}.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`;
}
