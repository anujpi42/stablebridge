import React, { useState, useEffect } from 'react';
import {
  Plus, Search, X, ArrowRightLeft, CheckCircle2, Clock,
  RefreshCw, ChevronRight, Copy, ExternalLink, Zap, Info,
  Shield, AlertTriangle, Download, Activity
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Transaction, CryptoToken, CryptoNetwork, TransactionStatus, TRANSACTION_STATES, TERMINAL_STATES } from '../../types';
import {
  generateId, formatCurrency, formatCrypto, formatDate,
  getStatusColor, getStatusLabel, getExchangeRate, calculateQuote, getKYTRiskColor
} from '../../utils/helpers';
import { createTransactionSimulator } from '../../context/AppContext';
import clsx from 'clsx';

const NETWORKS: Record<CryptoToken, CryptoNetwork[]> = {
  USDT: ['TRX', 'BSC', 'MATIC', 'ETH', 'SOL', 'BASE'],
  USDC: ['ETH', 'MATIC', 'BSC', 'SOL', 'BASE'],
};

type ModalStep = 'select_customer' | 'configure' | 'quote' | 'confirm' | 'tracking';

interface NewTxnState {
  customerId: string;
  bankAccountId: string;
  cryptoToken: CryptoToken;
  cryptoNetwork: CryptoNetwork;
  cryptoAmount: string;
  type: 'pool_sell' | 'direct_sell';
}

const INITIAL_TXN: NewTxnState = {
  customerId: '',
  bankAccountId: '',
  cryptoToken: 'USDT',
  cryptoNetwork: 'TRX',
  cryptoAmount: '',
  type: 'pool_sell',
};

function KYTBadge({ result }: { result: NonNullable<Transaction['kytResult']> }) {
  const riskColors = {
    low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    high: 'bg-orange-50 text-orange-700 border-orange-200',
    severe: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 w-fit', riskColors[result.riskLevel])}>
      <Shield size={10} />
      KYT {result.riskScore.toFixed(1)}
    </span>
  );
}

function TravelRuleBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    compliant: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    rejected: 'bg-red-50 text-red-700 border-red-200',
    not_required: 'bg-slate-50 text-slate-500 border-slate-200',
    sent: 'bg-blue-50 text-blue-700 border-blue-200',
    acknowledged: 'bg-teal-50 text-teal-700 border-teal-200',
  };
  return (
    <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 w-fit', colors[status] || colors.pending)}>
      <Activity size={10} />
      TR {status.replace(/_/g, ' ')}
    </span>
  );
}

// Extended progress: includes KYT_SCREENING and TRAVEL_RULE_CHECK
function StatusProgress({ status }: { status: TransactionStatus }) {
  const progressStates: TransactionStatus[] = [
    'CREATED', 'BALANCE_CHECK', 'KYC_CHECK', 'KYT_SCREENING', 'TRAVEL_RULE_CHECK',
    'CONVERSION_PENDING', 'PAYOUT_INITIATED', 'PAYOUT_PROCESSING', 'COMPLETED'
  ];
  const failed = ['PAYOUT_FAILED', 'KYC_REQUIRED', 'KYT_BLOCKED', 'TRAVEL_RULE_BLOCKED'].includes(status);
  const currentIdx = progressStates.indexOf(status);

  const shortLabels: Record<string, string> = {
    CREATED: 'Created', BALANCE_CHECK: 'Balance', KYC_CHECK: 'KYC',
    KYT_SCREENING: 'KYT', TRAVEL_RULE_CHECK: 'Travel Rule',
    CONVERSION_PENDING: 'Convert', PAYOUT_INITIATED: 'Payout', PAYOUT_PROCESSING: 'Processing', COMPLETED: 'Done'
  };

  return (
    <div className="mt-4">
      <div className="flex items-start justify-between">
        {progressStates.map((s, i) => (
          <React.Fragment key={s}>
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className={clsx(
                'w-5 h-5 rounded-full flex items-center justify-center border-2 transition-all flex-shrink-0',
                failed && s === status ? 'bg-red-500 border-red-500 text-white' :
                i < currentIdx ? 'bg-brand-900 border-brand-900 text-white' :
                i === currentIdx && !failed ? 'bg-white border-brand-900 text-brand-900' :
                'bg-white border-slate-200 text-slate-300'
              )}>
                {i < currentIdx ? <CheckCircle2 size={10} /> :
                 i === currentIdx && s === 'COMPLETED' ? <CheckCircle2 size={10} /> :
                 <div className={clsx('w-1.5 h-1.5 rounded-full', i === currentIdx && !failed ? 'bg-brand-900' : 'bg-transparent')} />}
              </div>
              <span className={clsx('text-[9px] font-medium text-center leading-tight',
                i === currentIdx ? 'text-brand-900' : 'text-slate-400'
              )}>
                {shortLabels[s] || s}
              </span>
            </div>
            {i < progressStates.length - 1 && (
              <div className={clsx('flex-1 h-0.5 mx-0.5 mt-2.5 transition-colors', i < currentIdx ? 'bg-brand-900' : 'bg-slate-200')} />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

export default function Transactions() {
  const { state, dispatch } = useApp();
  const { transactions, customers, merchant } = state;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showNewModal, setShowNewModal] = useState(false);
  const [modalStep, setModalStep] = useState<ModalStep>('select_customer');
  const [newTxn, setNewTxn] = useState<NewTxnState>(INITIAL_TXN);
  const [exchangeRate, setExchangeRate] = useState(getExchangeRate());
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [txnErrors, setTxnErrors] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'kyt' | 'travel_rule'>('details');

  const feePercent = 0.5;
  const amountNum = parseFloat(newTxn.cryptoAmount) || 0;
  const quote = amountNum > 0 ? calculateQuote(amountNum, exchangeRate, feePercent) : null;

  useEffect(() => {
    const interval = setInterval(() => setExchangeRate(getExchangeRate()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedTxn) {
      const updated = transactions.find(t => t.id === selectedTxn.id);
      if (updated) setSelectedTxn(updated);
    }
  }, [transactions]);

  const filtered = transactions.filter(t => {
    const matchSearch = `${t.customerName} ${t.id} ${t.cryptoToken}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  function openNewModal() {
    setNewTxn(INITIAL_TXN);
    setModalStep('select_customer');
    setTxnErrors(null);
    setShowNewModal(true);
  }

  function validateAndNext() {
    if (modalStep === 'select_customer') {
      if (!newTxn.customerId) { setTxnErrors('Please select a customer.'); return; }
      const cust = customers.find(c => c.id === newTxn.customerId);
      if (!cust) return;
      if (cust.kycStatus !== 'approved') { setTxnErrors('Customer KYC must be approved before initiating transactions.'); return; }
      if (cust.bankAccounts.length === 0) { setTxnErrors('Customer must have at least one verified bank account.'); return; }
      if (!newTxn.bankAccountId) {
        setNewTxn(p => ({ ...p, bankAccountId: cust.bankAccounts[0].id }));
      }
      setTxnErrors(null);
      setModalStep('configure');
    } else if (modalStep === 'configure') {
      if (!newTxn.cryptoAmount || amountNum <= 0) { setTxnErrors('Please enter a valid amount.'); return; }
      if (amountNum < 10) { setTxnErrors('Minimum transaction amount is 10 USDT/USDC.'); return; }
      if (amountNum > 2500) { setTxnErrors('Maximum transaction amount is 2,500 USDT/USDC per transaction.'); return; }
      if (newTxn.type === 'pool_sell' && merchant && amountNum > merchant.poolBalance) {
        setTxnErrors(`Insufficient pool balance. Available: ${merchant.poolBalance.toFixed(2)} USDT.`); return;
      }
      setExchangeRate(getExchangeRate());
      setTxnErrors(null);
      setModalStep('quote');
    } else if (modalStep === 'quote') {
      setModalStep('confirm');
    }
  }

  function submitTransaction() {
    if (!quote || !merchant) return;
    const cust = customers.find(c => c.id === newTxn.customerId);
    if (!cust) return;
    const bank = cust.bankAccounts.find(b => b.id === newTxn.bankAccountId) || cust.bankAccounts[0];

    const txn: Transaction = {
      id: generateId('txn'),
      merchantId: merchant.id,
      customerId: cust.id,
      customerName: `${cust.firstName} ${cust.lastName}`,
      type: newTxn.type,
      cryptoToken: newTxn.cryptoToken,
      cryptoNetwork: newTxn.cryptoNetwork,
      cryptoAmount: amountNum,
      fiatCurrency: 'INR',
      fiatAmount: quote.grossFiat,
      exchangeRate,
      platformFee: feePercent,
      netAmount: quote.netFiat,
      status: 'CREATED',
      bankAccountId: bank.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    dispatch({ type: 'ADD_TRANSACTION', payload: txn });
    if (newTxn.type === 'pool_sell') {
      dispatch({ type: 'UPDATE_POOL_BALANCE', payload: merchant.poolBalance - amountNum });
    }
    createTransactionSimulator(dispatch, txn);
    setShowNewModal(false);
    setModalStep('select_customer');
    setSelectedTxn(txn);
  }

  function copyText(text: string, id: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  const selectedCustomer = customers.find(c => c.id === newTxn.customerId);

  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'PAYOUT_PROCESSING', label: 'Processing' },
    { value: 'KYT_SCREENING', label: 'KYT Screening' },
    { value: 'TRAVEL_RULE_CHECK', label: 'Travel Rule' },
    { value: 'KYT_BLOCKED', label: 'KYT Blocked' },
    { value: 'PAYOUT_FAILED', label: 'Failed' },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transactions</h1>
          <p className="text-slate-500 text-sm mt-1">{transactions.length} total · {transactions.filter(t => t.status === 'COMPLETED').length} completed</p>
        </div>
        <button onClick={openNewModal} className="btn-primary text-sm py-2 px-4 flex items-center gap-2">
          <Plus size={15} /> New Transaction
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input-field pl-9 w-56 text-sm" placeholder="Search transactions..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input-field text-sm w-48" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
      </div>

      {/* Transactions table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {['Transaction ID', 'Customer', 'Crypto', 'INR Amount', 'Compliance', 'Status', 'Date', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-slate-400 text-sm">
                  {search || statusFilter !== 'all' ? 'No transactions match your filters.' : 'No transactions yet.'}
                </td>
              </tr>
            ) : (
              filtered.map(txn => (
                <tr key={txn.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs text-slate-500">{txn.id.slice(0, 16)}...</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800 text-sm">{txn.customerName}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800">{formatCrypto(txn.cryptoAmount, txn.cryptoToken)}</div>
                    <div className="text-xs text-slate-400">{txn.cryptoNetwork}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">{formatCurrency(txn.netAmount)}</div>
                    <div className="text-xs text-slate-400">@ ₹{txn.exchangeRate.toFixed(2)}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="space-y-1">
                      {txn.kytResult && <KYTBadge result={txn.kytResult} />}
                      {txn.travelRuleData && txn.travelRuleData.status !== 'not_required' && (
                        <TravelRuleBadge status={txn.travelRuleData.status} />
                      )}
                      {!txn.kytResult && !txn.travelRuleData && (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={clsx('status-badge border text-xs', getStatusColor(txn.status))}>
                      {!TERMINAL_STATES.includes(txn.status) && txn.status !== 'CREATED' && (
                        <RefreshCw size={10} className="animate-spin" />
                      )}
                      {getStatusLabel(txn.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-400">
                    {new Date(txn.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      onClick={() => { setSelectedTxn(txn); setActiveTab('details'); }}
                      className="text-brand-700 hover:text-brand-900 text-xs font-medium flex items-center gap-1 ml-auto"
                    >
                      View <ChevronRight size={13} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ───────── New Transaction Modal ───────── */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">New Off-Ramp Transaction</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Step {modalStep === 'select_customer' ? 1 : modalStep === 'configure' ? 2 : modalStep === 'quote' ? 3 : 4} of 4
                </p>
              </div>
              <button onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>

            <div className="p-6">
              {/* Step 1 */}
              {modalStep === 'select_customer' && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-slate-800">Select Customer</h4>
                  <div className="space-y-2">
                    {customers.map(cust => {
                      const isSelected = newTxn.customerId === cust.id;
                      const canSelect = cust.kycStatus === 'approved' && cust.bankAccounts.length > 0;
                      return (
                        <button
                          key={cust.id}
                          onClick={() => canSelect && setNewTxn(p => ({ ...p, customerId: cust.id, bankAccountId: cust.bankAccounts[0]?.id || '' }))}
                          className={clsx(
                            'w-full flex items-center justify-between p-3.5 rounded-xl border-2 text-left transition-all',
                            isSelected ? 'border-brand-900 bg-brand-50' :
                            canSelect ? 'border-slate-200 hover:border-slate-300' :
                            'border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-brand-100 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-brand-800 text-xs font-bold">
                                {cust.firstName.charAt(0)}{cust.lastName.charAt(0)}
                              </span>
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-slate-900">{cust.firstName} {cust.lastName}</div>
                              <div className="text-xs text-slate-500">{cust.email}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {cust.kycStatus !== 'approved' ? (
                              <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">KYC needed</span>
                            ) : cust.bankAccounts.length === 0 ? (
                              <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">No bank</span>
                            ) : (
                              <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">✓ Ready</span>
                            )}
                            {isSelected && <CheckCircle2 size={16} className="text-brand-900" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {selectedCustomer && selectedCustomer.bankAccounts.length > 1 && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Select Bank Account</label>
                      <div className="space-y-2">
                        {selectedCustomer.bankAccounts.map(bank => (
                          <label key={bank.id} className={clsx(
                            'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all',
                            newTxn.bankAccountId === bank.id ? 'border-brand-900 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                          )}>
                            <input type="radio" name="bank" checked={newTxn.bankAccountId === bank.id} onChange={() => setNewTxn(p => ({ ...p, bankAccountId: bank.id }))} />
                            <div className="text-sm">
                              <div className="font-medium text-slate-800">{bank.bankName}</div>
                              <div className="text-xs text-slate-500">••••{bank.accountNumber.slice(-4)} · {bank.ifsc}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 2 */}
              {modalStep === 'configure' && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-slate-800">Configure Transaction</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Token</label>
                      <select className="input-field text-sm" value={newTxn.cryptoToken} onChange={e => {
                        const t = e.target.value as CryptoToken;
                        setNewTxn(p => ({ ...p, cryptoToken: t, cryptoNetwork: NETWORKS[t][0] }));
                      }}>
                        <option value="USDT">USDT</option>
                        <option value="USDC">USDC</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Network</label>
                      <select className="input-field text-sm" value={newTxn.cryptoNetwork} onChange={e => setNewTxn(p => ({ ...p, cryptoNetwork: e.target.value as CryptoNetwork }))}>
                        {NETWORKS[newTxn.cryptoToken].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Amount ({newTxn.cryptoToken})</label>
                    <div className="relative">
                      <input
                        type="number" className="input-field pr-16" placeholder="0.00"
                        min="10" max="2500" value={newTxn.cryptoAmount}
                        onChange={e => setNewTxn(p => ({ ...p, cryptoAmount: e.target.value }))}
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">{newTxn.cryptoToken}</span>
                    </div>
                  </div>
                  {/* Compliance info box */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <div className="flex gap-2 text-xs text-blue-700">
                      <Shield size={14} className="flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold mb-1">Compliance checks included</p>
                        <p>· Chainalysis KYT screening · Notabene Travel Rule{amountNum >= 1000 ? ' (required — amount ≥ $1,000)' : ' (if amount ≥ $1,000)'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Quote */}
              {modalStep === 'quote' && quote && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-slate-800">Transaction Quote</h4>
                  <div className="bg-slate-900 text-white rounded-xl p-5">
                    <div className="text-xs text-white/50 mb-3 flex items-center justify-between">
                      <span>EXCHANGE DETAILS</span>
                      <span className="flex items-center gap-1.5 text-teal-400 font-semibold"><Clock size={11} /> Rate valid 60s</span>
                    </div>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <div className="text-3xl font-bold">{amountNum.toLocaleString()} {newTxn.cryptoToken}</div>
                        <div className="text-xs text-white/50 mt-0.5">{newTxn.cryptoNetwork} network</div>
                      </div>
                      <div className="text-white/30">→</div>
                      <div className="text-right">
                        <div className="text-3xl font-bold text-teal-400">{formatCurrency(quote.netFiat)}</div>
                        <div className="text-xs text-white/50 mt-0.5">INR via IMPS/UPI</div>
                      </div>
                    </div>
                    <div className="border-t border-white/10 pt-3 space-y-2">
                      {[
                        { label: 'Exchange Rate', value: `₹${exchangeRate.toFixed(4)} / ${newTxn.cryptoToken}` },
                        { label: 'Gross INR', value: formatCurrency(quote.grossFiat) },
                        { label: `Fee (${feePercent}%)`, value: `- ${formatCurrency(quote.feeAmount)}` },
                        { label: 'Net INR to Recipient', value: formatCurrency(quote.netFiat), bold: true },
                      ].map(item => (
                        <div key={item.label} className={clsx('flex justify-between text-sm', item.bold && 'font-semibold text-teal-400 border-t border-white/10 pt-2 mt-1')}>
                          <span className="text-white/60">{item.label}</span>
                          <span>{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 flex gap-2">
                    <Zap size={14} className="text-teal-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-teal-700">
                      Settlement via <strong>IMPS/UPI</strong> — typically within <strong>30 seconds</strong>. KYT screening + FIRC auto-generated on completion.
                    </p>
                  </div>
                </div>
              )}

              {/* Step 4: Confirm */}
              {modalStep === 'confirm' && quote && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-slate-800">Confirm Transaction</h4>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
                    <Info size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700">Once confirmed, this transaction will be processed immediately. This action cannot be reversed.</p>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { label: 'Customer', value: selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : '' },
                      { label: 'Send', value: `${amountNum} ${newTxn.cryptoToken} (${newTxn.cryptoNetwork})` },
                      { label: 'Receive', value: formatCurrency(quote.netFiat) },
                      { label: 'To Bank', value: `${selectedCustomer?.bankAccounts.find(b => b.id === newTxn.bankAccountId)?.bankName || ''} ••••${selectedCustomer?.bankAccounts.find(b => b.id === newTxn.bankAccountId)?.accountNumber.slice(-4)}` },
                    ].map(item => (
                      <div key={item.label} className="flex justify-between text-sm border-b border-slate-100 pb-2.5">
                        <span className="text-slate-500">{item.label}</span>
                        <span className="font-semibold text-slate-900">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {txnErrors && (
                <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{txnErrors}</div>
              )}
            </div>

            <div className="px-6 pb-6 flex justify-between gap-3">
              <button
                onClick={() => {
                  if (modalStep === 'select_customer') setShowNewModal(false);
                  else if (modalStep === 'configure') setModalStep('select_customer');
                  else if (modalStep === 'quote') setModalStep('configure');
                  else if (modalStep === 'confirm') setModalStep('quote');
                  setTxnErrors(null);
                }}
                className="btn-secondary text-sm py-2 px-4"
              >
                {modalStep === 'select_customer' ? 'Cancel' : 'Back'}
              </button>
              {modalStep !== 'confirm' ? (
                <button onClick={validateAndNext} className="btn-primary text-sm py-2 px-5 flex items-center gap-2">
                  Continue <ChevronRight size={14} />
                </button>
              ) : (
                <button onClick={submitTransaction} className="btn-teal text-sm py-2 px-5 flex items-center gap-2">
                  <Zap size={14} /> Confirm & Send
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ───────── Transaction Detail Modal ───────── */}
      {selectedTxn && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">Transaction Details</h3>
                <p className="font-mono text-xs text-slate-400 mt-0.5">{selectedTxn.id}</p>
              </div>
              <button onClick={() => setSelectedTxn(null)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-100 px-6">
              {[
                { id: 'details' as const, label: 'Details' },
                { id: 'kyt' as const, label: 'KYT Result', disabled: !selectedTxn.kytResult },
                { id: 'travel_rule' as const, label: 'Travel Rule', disabled: !selectedTxn.travelRuleData },
              ].map(tab => (
                <button
                  key={tab.id}
                  disabled={tab.disabled}
                  onClick={() => setActiveTab(tab.id)}
                  className={clsx(
                    'px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                    tab.disabled ? 'text-slate-300 cursor-not-allowed border-transparent' :
                    activeTab === tab.id ? 'border-brand-900 text-brand-900' : 'border-transparent text-slate-500 hover:text-slate-700'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-5">
              {activeTab === 'details' && (
                <>
                  {/* Status */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-slate-700">Transaction Status</span>
                      <span className={clsx('status-badge border', getStatusColor(selectedTxn.status))}>
                        {!TERMINAL_STATES.includes(selectedTxn.status) && selectedTxn.status !== 'CREATED' && (
                          <RefreshCw size={10} className="animate-spin" />
                        )}
                        {selectedTxn.status === 'COMPLETED' && <CheckCircle2 size={12} />}
                        {getStatusLabel(selectedTxn.status)}
                      </span>
                    </div>
                    <StatusProgress status={selectedTxn.status} />
                  </div>

                  {/* KYT_BLOCKED / TRAVEL_RULE_BLOCKED warning */}
                  {selectedTxn.status === 'KYT_BLOCKED' && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                      <div className="flex gap-2">
                        <AlertTriangle size={16} className="text-red-600 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-red-800">Transaction Blocked — KYT Flag</p>
                          <p className="text-xs text-red-600 mt-1">This transaction was blocked by Chainalysis KYT due to high risk score. Risk level: {selectedTxn.kytResult?.riskLevel}.</p>
                        </div>
                      </div>
                    </div>
                  )}
                  {selectedTxn.status === 'TRAVEL_RULE_BLOCKED' && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                      <div className="flex gap-2">
                        <AlertTriangle size={16} className="text-red-600 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-red-800">Transaction Blocked — Travel Rule</p>
                          <p className="text-xs text-red-600 mt-1">Notabene Travel Rule exchange rejected or timed out. Contact counterparty VASP.</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Amount summary */}
                  <div className="bg-slate-900 text-white rounded-xl p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-xs text-white/40">CRYPTO SENT</div>
                        <div className="text-xl font-bold mt-0.5">{selectedTxn.cryptoAmount} {selectedTxn.cryptoToken}</div>
                        <div className="text-xs text-white/40">{selectedTxn.cryptoNetwork} Network</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-white/40">INR RECEIVED</div>
                        <div className="text-xl font-bold text-teal-400 mt-0.5">{formatCurrency(selectedTxn.netAmount)}</div>
                        <div className="text-xs text-white/40">via IMPS/UPI</div>
                      </div>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="space-y-2.5">
                    {[
                      { label: 'Customer', value: selectedTxn.customerName },
                      { label: 'Exchange Rate', value: `₹${selectedTxn.exchangeRate.toFixed(4)} / ${selectedTxn.cryptoToken}` },
                      { label: 'Gross Amount', value: formatCurrency(selectedTxn.fiatAmount) },
                      { label: `Fee (${selectedTxn.platformFee}%)`, value: `- ${formatCurrency(selectedTxn.fiatAmount - selectedTxn.netAmount)}` },
                      { label: 'Type', value: selectedTxn.type === 'pool_sell' ? 'Pool Sell' : 'Direct Sell' },
                      { label: 'Created', value: formatDate(selectedTxn.createdAt) },
                      selectedTxn.bankRef ? { label: 'Bank Reference', value: selectedTxn.bankRef } : null,
                      selectedTxn.txnHash ? { label: 'Txn Hash', value: `${selectedTxn.txnHash.slice(0, 20)}...` } : null,
                      selectedTxn.fircNumber ? { label: 'FIRC Number', value: selectedTxn.fircNumber } : null,
                    ].filter(Boolean).map(item => item && (
                      <div key={item.label} className="flex justify-between text-sm border-b border-slate-50 pb-2.5">
                        <span className="text-slate-500">{item.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-800">{item.value}</span>
                          {(item.label === 'Bank Reference' || item.label === 'Txn Hash' || item.label === 'FIRC Number') && (
                            <button onClick={() => copyText(item.value || '', item.label)} className="text-slate-400 hover:text-brand-700">
                              {copied === item.label ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* FIRC */}
                  {selectedTxn.status === 'COMPLETED' && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 size={16} className="text-emerald-600" />
                        <span className="text-sm font-semibold text-emerald-800">FIRC Generated</span>
                        {selectedTxn.fircNumber && (
                          <span className="text-xs font-mono text-emerald-600 ml-auto">{selectedTxn.fircNumber}</span>
                        )}
                      </div>
                      <p className="text-xs text-emerald-700">
                        Foreign Inward Remittance Certificate issued via Authorised Dealer bank. Use for GST credits and FEMA compliance.
                      </p>
                      <button className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700 font-semibold hover:text-emerald-900">
                        <Download size={12} /> Download FIRC PDF
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* KYT Tab */}
              {activeTab === 'kyt' && selectedTxn.kytResult && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-slate-800">Chainalysis KYT Result</h4>
                    <span className="text-xs text-slate-400 font-mono">{selectedTxn.kytResult.chainalysisId}</span>
                  </div>

                  {/* Risk score bar */}
                  <div>
                    <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                      <span>Risk Score</span>
                      <span className={clsx('font-bold', getKYTRiskColor(selectedTxn.kytResult.riskLevel))}>
                        {selectedTxn.kytResult.riskScore.toFixed(1)} / 10 — {selectedTxn.kytResult.riskLevel.toUpperCase()}
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={clsx('h-full rounded-full transition-all', {
                          'bg-emerald-500': selectedTxn.kytResult.riskLevel === 'low',
                          'bg-amber-500': selectedTxn.kytResult.riskLevel === 'medium',
                          'bg-orange-500': selectedTxn.kytResult.riskLevel === 'high',
                          'bg-red-600': selectedTxn.kytResult.riskLevel === 'severe',
                        })}
                        style={{ width: `${selectedTxn.kytResult.riskScore * 10}%` }}
                      />
                    </div>
                  </div>

                  {/* Exposure */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'Alert Count', value: selectedTxn.kytResult.alerts.length.toString() },
                      { label: 'Total Exposure', value: `${selectedTxn.kytResult.alerts.reduce((s, a) => s + a.exposure, 0).toFixed(1)}%` },
                    ].map(item => (
                      <div key={item.label} className="bg-slate-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-slate-500">{item.label}</p>
                        <p className="text-lg font-bold text-brand-900 mt-0.5">{item.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Alerts */}
                  {selectedTxn.kytResult.alerts.length > 0 ? (
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Alerts ({selectedTxn.kytResult.alerts.length})</p>
                      <div className="space-y-2">
                        {selectedTxn.kytResult.alerts.map((alert, i) => (
                          <div key={i} className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-semibold text-amber-800 capitalize">{alert.category.replace(/_/g, ' ')}</span>
                              <span className="text-xs text-amber-600">{alert.severity}</span>
                            </div>
                            <p className="text-xs text-amber-700">{alert.description}</p>
                            {alert.exposure > 0 && (
                              <p className="text-xs text-amber-600 mt-1">Exposure: <strong>{alert.exposure.toFixed(1)}%</strong></p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-500" />
                      <p className="text-sm text-emerald-700">No alerts detected. Transaction cleared.</p>
                    </div>
                  )}

                  <div className="text-xs text-slate-400">
                    Screened: {formatDate(selectedTxn.kytResult.screenedAt)} · Powered by Chainalysis
                  </div>
                </div>
              )}

              {/* Travel Rule Tab */}
              {activeTab === 'travel_rule' && selectedTxn.travelRuleData && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-slate-800">Notabene Travel Rule</h4>
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium',
                      selectedTxn.travelRuleData.status === 'compliant' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      selectedTxn.travelRuleData.status === 'not_required' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                      'bg-amber-50 text-amber-700 border-amber-200'
                    )}>
                      {selectedTxn.travelRuleData.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {selectedTxn.travelRuleData.status === 'not_required' ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-sm text-slate-600">Travel Rule not required — transaction amount below $1,000 threshold.</p>
                    </div>
                  ) : (
                    <>
                      {/* VASP info */}
                      {selectedTxn.travelRuleData.counterpartyVASP && (
                        <div className="bg-slate-50 rounded-xl p-3">
                          <p className="text-xs font-semibold text-slate-500 mb-1">Counterparty VASP</p>
                          <p className="text-sm font-semibold text-brand-900">{selectedTxn.travelRuleData.counterpartyVASP.name}</p>
                          <p className="text-xs text-slate-400">{selectedTxn.travelRuleData.counterpartyVASP.did}</p>
                          {selectedTxn.travelRuleData.counterpartyVASP.jurisdiction && (
                            <p className="text-xs text-slate-400">{selectedTxn.travelRuleData.counterpartyVASP.jurisdiction}</p>
                          )}
                        </div>
                      )}

                      {/* IVMS101 */}
                      {selectedTxn.travelRuleData.ivms101 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">IVMS 101 Data</p>
                          <div className="bg-slate-900 rounded-xl p-4">
                            <pre className="text-xs text-green-300 overflow-x-auto leading-relaxed">
{JSON.stringify({
  originator: {
    name: selectedTxn.travelRuleData.ivms101.originatorName,
    accountNumber: selectedTxn.travelRuleData.ivms101.originatorAccount,
    address: selectedTxn.travelRuleData.ivms101.originatorAddress,
    country: selectedTxn.travelRuleData.ivms101.originatorCountry,
  },
  beneficiary: {
    name: selectedTxn.travelRuleData.ivms101.beneficiaryName,
    accountNumber: selectedTxn.travelRuleData.ivms101.beneficiaryAccount,
    country: selectedTxn.travelRuleData.ivms101.beneficiaryCountry,
  },
}, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}

                      <div className="text-xs text-slate-400">
                        Notabene ID: <span className="font-mono">{selectedTxn.travelRuleData.notabeneId}</span>
                        {selectedTxn.travelRuleData.sentAt && ` · Sent: ${formatDate(selectedTxn.travelRuleData.sentAt)}`}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
