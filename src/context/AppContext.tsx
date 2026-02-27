import React, { createContext, useContext, useReducer, useEffect } from 'react';
import {
  Merchant, Customer, Transaction, TransactionStatus, TERMINAL_STATES,
  Beneficiary, BulkPaymentJob, BulkPaymentRow, TeamMember, AuditLog,
  PoolTopup, Report, WebhookDelivery, LiminalWallet, KYTResult,
  TravelRuleData, NotificationPreference, IntegrationStatus,
} from '../types';
import { generateSeedData } from '../utils/helpers';

// ─── State ────────────────────────────────────────────────────────────────────
interface AppState {
  merchant: Merchant | null;
  customers: Customer[];
  transactions: Transaction[];
  isAuthenticated: boolean;
  // New entities
  beneficiaries: Beneficiary[];
  bulkJobs: BulkPaymentJob[];
  teamMembers: TeamMember[];
  auditLogs: AuditLog[];
  poolTopups: PoolTopup[];
  reports: Report[];
  webhookDeliveries: WebhookDelivery[];
  wallets: LiminalWallet[];
  kytResults: KYTResult[];
  travelRuleData: TravelRuleData[];
  notificationPrefs: NotificationPreference[];
  integrationStatuses: IntegrationStatus[];
}

// ─── Actions ──────────────────────────────────────────────────────────────────
type Action =
  | { type: 'SET_MERCHANT'; payload: Merchant }
  | { type: 'UPDATE_MERCHANT'; payload: Partial<Merchant> }
  | { type: 'ADD_CUSTOMER'; payload: Customer }
  | { type: 'UPDATE_CUSTOMER'; payload: Customer }
  | { type: 'ADD_TRANSACTION'; payload: Transaction }
  | { type: 'UPDATE_TRANSACTION'; payload: Transaction }
  | { type: 'UPDATE_POOL_BALANCE'; payload: number }
  | { type: 'ADD_BENEFICIARY'; payload: Beneficiary }
  | { type: 'UPDATE_BENEFICIARY'; payload: Beneficiary }
  | { type: 'REMOVE_BENEFICIARY'; payload: string }
  | { type: 'ADD_BULK_JOB'; payload: BulkPaymentJob }
  | { type: 'UPDATE_BULK_JOB'; payload: BulkPaymentJob }
  | { type: 'ADD_TEAM_MEMBER'; payload: TeamMember }
  | { type: 'UPDATE_TEAM_MEMBER'; payload: TeamMember }
  | { type: 'REMOVE_TEAM_MEMBER'; payload: string }
  | { type: 'ADD_AUDIT_LOG'; payload: AuditLog }
  | { type: 'ADD_POOL_TOPUP'; payload: PoolTopup }
  | { type: 'UPDATE_POOL_TOPUP'; payload: PoolTopup }
  | { type: 'ADD_REPORT'; payload: Report }
  | { type: 'UPDATE_REPORT'; payload: Report }
  | { type: 'ADD_WEBHOOK_DELIVERY'; payload: WebhookDelivery }
  | { type: 'ADD_WALLET'; payload: LiminalWallet }
  | { type: 'UPDATE_WALLET'; payload: LiminalWallet }
  | { type: 'SET_KYT_RESULT'; payload: KYTResult }
  | { type: 'SET_TRAVEL_RULE_DATA'; payload: TravelRuleData }
  | { type: 'UPDATE_NOTIFICATION_PREFS'; payload: NotificationPreference[] }
  | { type: 'UPDATE_INTEGRATION_STATUS'; payload: IntegrationStatus }
  | { type: 'LOGOUT' }
  | { type: 'LOAD_STATE'; payload: AppState };

// ─── Initial State ─────────────────────────────────────────────────────────────
const DEFAULT_NOTIFICATION_PREFS: NotificationPreference[] = [
  { event: 'transaction.completed', label: 'Transaction Completed', category: 'Transactions', email: true, sms: false, webhook: true },
  { event: 'transaction.failed', label: 'Transaction Failed', category: 'Transactions', email: true, sms: true, webhook: true },
  { event: 'transaction.kyt_flagged', label: 'KYT Alert Flagged', category: 'Compliance', email: true, sms: true, webhook: true },
  { event: 'transaction.travel_rule', label: 'Travel Rule Required', category: 'Compliance', email: true, sms: false, webhook: true },
  { event: 'customer.kyc_approved', label: 'KYC Approved', category: 'Customers', email: true, sms: false, webhook: true },
  { event: 'customer.kyc_rejected', label: 'KYC Rejected', category: 'Customers', email: true, sms: false, webhook: true },
  { event: 'pool.low_balance', label: 'Low Pool Balance', category: 'Wallet', email: true, sms: true, webhook: false },
  { event: 'pool.topup_credited', label: 'Pool Top-up Credited', category: 'Wallet', email: true, sms: false, webhook: true },
  { event: 'bulk.completed', label: 'Bulk Payment Completed', category: 'Bulk Payments', email: true, sms: false, webhook: true },
];

const DEFAULT_INTEGRATION_STATUSES: IntegrationStatus[] = [
  { provider: 'hyperverge', name: 'Hyperverge KYC', status: 'connected', lastPing: new Date().toISOString(), apiCallsToday: 47, successRate: 98.9, latencyMs: 312 },
  { provider: 'liminal', name: 'Liminal Custody', status: 'connected', lastPing: new Date().toISOString(), apiCallsToday: 103, successRate: 100, latencyMs: 189 },
  { provider: 'chainalysis', name: 'Chainalysis KYT', status: 'connected', lastPing: new Date().toISOString(), apiCallsToday: 29, successRate: 99.7, latencyMs: 445 },
  { provider: 'notabene', name: 'Notabene Travel Rule', status: 'connected', lastPing: new Date().toISOString(), apiCallsToday: 18, successRate: 100, latencyMs: 278 },
];

const initialState: AppState = {
  merchant: null,
  customers: [],
  transactions: [],
  isAuthenticated: false,
  beneficiaries: [],
  bulkJobs: [],
  teamMembers: [],
  auditLogs: [],
  poolTopups: [],
  reports: [],
  webhookDeliveries: [],
  wallets: [],
  kytResults: [],
  travelRuleData: [],
  notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  integrationStatuses: DEFAULT_INTEGRATION_STATUSES,
};

// ─── Reducer ──────────────────────────────────────────────────────────────────
function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_MERCHANT': {
      const seed = generateSeedData(action.payload.id);
      return {
        ...initialState,
        merchant: action.payload,
        customers: seed.customers,
        transactions: seed.transactions,
        beneficiaries: seed.beneficiaries,
        bulkJobs: seed.bulkJobs,
        teamMembers: seed.teamMembers,
        auditLogs: seed.auditLogs,
        reports: seed.reports,
        webhookDeliveries: seed.webhookDeliveries,
        wallets: seed.wallets,
        kytResults: seed.kytResults,
        travelRuleData: seed.travelRuleData,
        notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
        integrationStatuses: DEFAULT_INTEGRATION_STATUSES,
        isAuthenticated: true,
      };
    }
    case 'UPDATE_MERCHANT':
      return { ...state, merchant: state.merchant ? { ...state.merchant, ...action.payload } : null };
    case 'ADD_CUSTOMER':
      return { ...state, customers: [...state.customers, action.payload] };
    case 'UPDATE_CUSTOMER':
      return { ...state, customers: state.customers.map(c => c.id === action.payload.id ? action.payload : c) };
    case 'ADD_TRANSACTION':
      return { ...state, transactions: [action.payload, ...state.transactions] };
    case 'UPDATE_TRANSACTION':
      return { ...state, transactions: state.transactions.map(t => t.id === action.payload.id ? { ...t, ...action.payload } : t) };
    case 'UPDATE_POOL_BALANCE':
      return { ...state, merchant: state.merchant ? { ...state.merchant, poolBalance: action.payload } : null };
    case 'ADD_BENEFICIARY':
      return { ...state, beneficiaries: [...state.beneficiaries, action.payload] };
    case 'UPDATE_BENEFICIARY':
      return { ...state, beneficiaries: state.beneficiaries.map(b => b.id === action.payload.id ? action.payload : b) };
    case 'REMOVE_BENEFICIARY':
      return { ...state, beneficiaries: state.beneficiaries.filter(b => b.id !== action.payload) };
    case 'ADD_BULK_JOB':
      return { ...state, bulkJobs: [action.payload, ...state.bulkJobs] };
    case 'UPDATE_BULK_JOB':
      return { ...state, bulkJobs: state.bulkJobs.map(j => j.id === action.payload.id ? action.payload : j) };
    case 'ADD_TEAM_MEMBER':
      return { ...state, teamMembers: [...state.teamMembers, action.payload] };
    case 'UPDATE_TEAM_MEMBER':
      return { ...state, teamMembers: state.teamMembers.map(m => m.id === action.payload.id ? action.payload : m) };
    case 'REMOVE_TEAM_MEMBER':
      return { ...state, teamMembers: state.teamMembers.filter(m => m.id !== action.payload) };
    case 'ADD_AUDIT_LOG':
      return { ...state, auditLogs: [action.payload, ...state.auditLogs] };
    case 'ADD_POOL_TOPUP':
      return { ...state, poolTopups: [action.payload, ...state.poolTopups] };
    case 'UPDATE_POOL_TOPUP':
      return { ...state, poolTopups: state.poolTopups.map(t => t.id === action.payload.id ? action.payload : t) };
    case 'ADD_REPORT':
      return { ...state, reports: [action.payload, ...state.reports] };
    case 'UPDATE_REPORT':
      return { ...state, reports: state.reports.map(r => r.id === action.payload.id ? action.payload : r) };
    case 'ADD_WEBHOOK_DELIVERY':
      return { ...state, webhookDeliveries: [action.payload, ...state.webhookDeliveries].slice(0, 100) };
    case 'ADD_WALLET':
      return { ...state, wallets: [...state.wallets, action.payload] };
    case 'UPDATE_WALLET':
      return { ...state, wallets: state.wallets.map(w => w.id === action.payload.id ? action.payload : w) };
    case 'SET_KYT_RESULT':
      return {
        ...state,
        kytResults: [...state.kytResults.filter(k => k.transactionId !== action.payload.transactionId), action.payload],
        transactions: state.transactions.map(t =>
          t.id === action.payload.transactionId ? { ...t, kytResult: action.payload } : t
        ),
      };
    case 'SET_TRAVEL_RULE_DATA':
      return {
        ...state,
        travelRuleData: [...state.travelRuleData.filter(r => r.transactionId !== action.payload.transactionId), action.payload],
        transactions: state.transactions.map(t =>
          t.id === action.payload.transactionId ? { ...t, travelRuleData: action.payload } : t
        ),
      };
    case 'UPDATE_NOTIFICATION_PREFS':
      return { ...state, notificationPrefs: action.payload };
    case 'UPDATE_INTEGRATION_STATUS':
      return {
        ...state,
        integrationStatuses: state.integrationStatuses.map(s =>
          s.provider === action.payload.provider ? action.payload : s
        ),
      };
    case 'LOGOUT':
      localStorage.removeItem('stablebridge_state');
      return { ...initialState };
    case 'LOAD_STATE':
      return {
        ...initialState,
        ...action.payload,
        notificationPrefs: action.payload.notificationPrefs?.length ? action.payload.notificationPrefs : DEFAULT_NOTIFICATION_PREFS,
        integrationStatuses: action.payload.integrationStatuses?.length ? action.payload.integrationStatuses : DEFAULT_INTEGRATION_STATUSES,
      };
    default:
      return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────
interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    if (state.isAuthenticated) {
      localStorage.setItem('stablebridge_state', JSON.stringify(state));
    }
  }, [state]);

  useEffect(() => {
    const saved = localStorage.getItem('stablebridge_state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as AppState;
        dispatch({ type: 'LOAD_STATE', payload: parsed });
      } catch { /* ignore corrupt data */ }
    }
  }, []);

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

// ─── Transaction Simulator ────────────────────────────────────────────────────
const PROGRESS_DELAYS: Partial<Record<TransactionStatus, number>> = {
  CREATED: 800,
  BALANCE_CHECK: 1200,
  KYC_CHECK: 1000,
  KYT_SCREENING: 2200,        // Chainalysis takes a moment
  TRAVEL_RULE_CHECK: 1800,    // Notabene check
  CONVERSION_PENDING: 2000,
  PAYOUT_INITIATED: 1500,
  PAYOUT_PROCESSING: 3000,
};

const NEXT_STATUS: Partial<Record<TransactionStatus, TransactionStatus>> = {
  CREATED: 'BALANCE_CHECK',
  BALANCE_CHECK: 'KYC_CHECK',
  KYC_CHECK: 'KYT_SCREENING',
  KYT_SCREENING: 'TRAVEL_RULE_CHECK',
  TRAVEL_RULE_CHECK: 'CONVERSION_PENDING',
  CONVERSION_PENDING: 'PAYOUT_INITIATED',
  PAYOUT_INITIATED: 'PAYOUT_PROCESSING',
  PAYOUT_PROCESSING: 'COMPLETED',
};

function generateKYTResult(txnId: string, amount: number): KYTResult {
  const isLowRisk = amount < 2000;
  return {
    transactionId: txnId,
    chainalysisId: `CHA-${Date.now()}`,
    riskScore: isLowRisk ? Math.random() * 2 : Math.random() * 3 + 1,
    riskLevel: isLowRisk ? 'low' : 'medium',
    alerts: [],
    screenedAt: new Date().toISOString(),
    status: 'passed',
    requiresReview: false,
  };
}

function generateTravelRuleData(txnId: string, amountUSD: number, customerName: string, bankAccount: string): TravelRuleData {
  const required = amountUSD >= 1000;
  return {
    transactionId: txnId,
    notabeneId: `NTB-${Date.now()}`,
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
      beneficiaryAccount: bankAccount,
      beneficiaryCountry: 'IN',
    } : null,
    sentAt: required ? new Date().toISOString() : undefined,
    counterpartyVASP: required ? {
      did: 'did:ethr:0x1234567890abcdef',
      name: 'Reserve Bank of India VASP',
      jurisdiction: 'IN',
      leiCode: 'INR000RBICUSTODY',
      website: 'https://rbi.org.in',
    } : undefined,
  };
}

export function createTransactionSimulator(
  dispatch: React.Dispatch<Action>,
  initialTxn: Transaction
) {
  const runStep = (current: Transaction) => {
    const nextStatus = NEXT_STATUS[current.status];
    if (!nextStatus) return;
    const delay = PROGRESS_DELAYS[current.status] ?? 1000;

    setTimeout(() => {
      // Generate KYT result when entering KYT_SCREENING
      if (nextStatus === 'KYT_SCREENING') {
        const kytResult = generateKYTResult(current.id, current.cryptoAmount);
        dispatch({ type: 'SET_KYT_RESULT', payload: kytResult });
      }

      // Generate Travel Rule data when entering TRAVEL_RULE_CHECK
      if (nextStatus === 'TRAVEL_RULE_CHECK') {
        const travelRule = generateTravelRuleData(
          current.id,
          current.cryptoAmount,
          current.customerName,
          current.bankAccountId
        );
        dispatch({ type: 'SET_TRAVEL_RULE_DATA', payload: travelRule });
      }

      const bankRef = nextStatus === 'COMPLETED' ? `IMPS${Date.now()}` : current.bankRef;
      const fircNumber = nextStatus === 'COMPLETED' ? `FIRC${new Date().getFullYear()}${String(Date.now()).slice(-8)}` : undefined;

      const updated: Transaction = {
        ...current,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
        bankRef: bankRef ?? current.bankRef,
        fircNumber: fircNumber ?? current.fircNumber,
      };

      dispatch({ type: 'UPDATE_TRANSACTION', payload: updated });

      // Add audit log for key state transitions
      if (nextStatus === 'COMPLETED' || nextStatus === 'KYT_BLOCKED' || nextStatus === 'TRAVEL_RULE_BLOCKED') {
        dispatch({
          type: 'ADD_AUDIT_LOG',
          payload: {
            id: `log_${Date.now()}`,
            action: nextStatus === 'COMPLETED' ? 'transaction_completed' : nextStatus === 'KYT_BLOCKED' ? 'kyt_blocked' : 'travel_rule_sent',
            actor: 'system',
            entityType: 'transaction',
            entityId: current.id,
            description: `Transaction ${current.id} ${nextStatus.toLowerCase().replace('_', ' ')}`,
            metadata: { transactionId: current.id, amount: current.cryptoAmount, token: current.cryptoToken },
            ipAddress: '10.0.0.1',
            timestamp: new Date().toISOString(),
          },
        });
      }

      if (!TERMINAL_STATES.includes(nextStatus)) {
        runStep(updated);
      }
    }, delay);
  };

  runStep(initialTxn);
}

// ─── Bulk Job Simulator ───────────────────────────────────────────────────────
export function createBulkJobSimulator(
  dispatch: React.Dispatch<Action>,
  job: BulkPaymentJob
) {
  let processed = 0;
  const rows = [...job.rows];

  const processNext = () => {
    if (processed >= rows.length) {
      const successRows = rows.filter(r => r.status === 'completed').length;
      const failedRows = rows.filter(r => r.status === 'failed').length;
      const finalJob: BulkPaymentJob = {
        ...job,
        rows,
        status: failedRows === 0 ? 'completed' : successRows === 0 ? 'failed' : 'partial',
        processedRows: rows.length,
        successRows,
        failedRows,
        completedAt: new Date().toISOString(),
      };
      dispatch({ type: 'UPDATE_BULK_JOB', payload: finalJob });
      return;
    }

    rows[processed] = { ...rows[processed], status: 'processing' };
    dispatch({ type: 'UPDATE_BULK_JOB', payload: { ...job, rows: [...rows], processedRows: processed, status: 'processing' } });

    setTimeout(() => {
      const success = Math.random() > 0.08;
      rows[processed] = {
        ...rows[processed],
        status: success ? 'completed' : 'failed',
        transactionId: success ? `txn_bulk_${Date.now()}_${processed}` : undefined,
        error: success ? undefined : 'Bank account validation failed',
      };
      processed++;
      dispatch({ type: 'UPDATE_BULK_JOB', payload: { ...job, rows: [...rows], processedRows: processed, status: 'processing' } });
      setTimeout(processNext, 400 + Math.random() * 600);
    }, 800 + Math.random() * 1200);
  };

  processNext();
}

// ─── Pool Top-up Simulator ────────────────────────────────────────────────────
export function createTopupSimulator(
  dispatch: React.Dispatch<Action>,
  topup: PoolTopup,
  merchantCurrentBalance: number
) {
  // Simulate deposit detection after 5–8 seconds
  setTimeout(() => {
    dispatch({ type: 'UPDATE_POOL_TOPUP', payload: { ...topup, status: 'detected', confirmations: 0 } });

    setTimeout(() => {
      dispatch({ type: 'UPDATE_POOL_TOPUP', payload: { ...topup, status: 'confirming', confirmations: 3, txHash: `0x${Math.random().toString(16).substring(2, 66)}` } });

      setTimeout(() => {
        dispatch({ type: 'UPDATE_POOL_TOPUP', payload: { ...topup, status: 'credited', confirmations: 6, confirmedAt: new Date().toISOString() } });
        dispatch({ type: 'UPDATE_POOL_BALANCE', payload: merchantCurrentBalance + topup.amount });
        dispatch({
          type: 'ADD_AUDIT_LOG',
          payload: {
            id: `log_${Date.now()}`,
            action: 'pool_topup_completed',
            actor: 'system',
            entityType: 'wallet',
            entityId: topup.id,
            description: `Pool top-up of ${topup.amount} ${topup.token} credited`,
            metadata: { amount: topup.amount, token: topup.token },
            ipAddress: '10.0.0.1',
            timestamp: new Date().toISOString(),
          },
        });
      }, 4000);
    }, 3000);
  }, 5000 + Math.random() * 3000);
}
