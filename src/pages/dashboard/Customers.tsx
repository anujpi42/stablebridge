import React, { useState } from 'react';
import {
  UserPlus, Search, ChevronRight, Building2, CreditCard,
  CheckCircle2, Clock, XCircle, AlertCircle, Plus, Trash2, X,
  Camera, Upload, ScanLine, Wallet, ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Customer, BankAccount, KYCStatus, HypervergeDocType, HypervergeKYCResult } from '../../types';
import { generateId, formatDate, getStatusColor, getStatusLabel, generateWalletAddress, generateLiminalWalletId } from '../../utils/helpers';
import clsx from 'clsx';

interface AddCustomerForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  isNRI: boolean;
}

interface AddBankForm {
  accountNumber: string;
  ifsc: string;
  bankName: string;
  accountHolderName: string;
}

const INITIAL_CUST_FORM: AddCustomerForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  country: 'IN',
  isNRI: false,
};

const INITIAL_BANK_FORM: AddBankForm = {
  accountNumber: '',
  ifsc: '',
  bankName: '',
  accountHolderName: '',
};

function KYCIcon({ status }: { status: KYCStatus }) {
  if (status === 'approved') return <CheckCircle2 size={14} className="text-emerald-500" />;
  if (status === 'pending') return <Clock size={14} className="text-amber-500" />;
  if (status === 'rejected') return <XCircle size={14} className="text-red-500" />;
  return <AlertCircle size={14} className="text-slate-400" />;
}

export default function Customers() {
  const { state, dispatch } = useApp();
  const { customers, transactions, merchant } = state;

  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [addForm, setAddForm] = useState<AddCustomerForm>(INITIAL_CUST_FORM);
  const [addErrors, setAddErrors] = useState<Partial<AddCustomerForm>>({});
  const [addBankForm, setAddBankForm] = useState<AddBankForm>(INITIAL_BANK_FORM);
  const [showAddBank, setShowAddBank] = useState(false);
  const [bankErrors, setBankErrors] = useState<Partial<AddBankForm>>({});
  const [simulatingKYC, setSimulatingKYC] = useState<string | null>(null);
  const [showHVModal, setShowHVModal] = useState(false);
  const [hvStep, setHVStep] = useState<'select_doc' | 'upload' | 'liveness' | 'processing' | 'result'>('select_doc');
  const [hvDocType, setHVDocType] = useState<HypervergeDocType>('aadhaar');
  const [hvResult, setHVResult] = useState<HypervergeKYCResult | null>(null);
  const [hvCustomer, setHVCustomer] = useState<Customer | null>(null);

  const filtered = customers.filter(c =>
    `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase().includes(search.toLowerCase())
  );

  function validateCustomerForm(): boolean {
    const errs: Partial<AddCustomerForm> = {};
    if (!addForm.firstName.trim()) errs.firstName = 'Required';
    if (!addForm.lastName.trim()) errs.lastName = 'Required';
    if (!addForm.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) errs.email = 'Valid email required';
    if (!addForm.phone.trim()) errs.phone = 'Required';
    setAddErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleAddCustomer() {
    if (!validateCustomerForm()) return;
    const cust: Customer = {
      id: generateId('cust'),
      merchantId: merchant!.id,
      firstName: addForm.firstName,
      lastName: addForm.lastName,
      email: addForm.email,
      phone: addForm.phone,
      country: addForm.country,
      kycStatus: 'not_started',
      isNRI: addForm.isNRI,
      bankAccounts: [],
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_CUSTOMER', payload: cust });
    setAddForm(INITIAL_CUST_FORM);
    setShowAddModal(false);
  }

  function openHypervergeKYC(customer: Customer) {
    setHVCustomer(customer);
    setHVStep('select_doc');
    setHVDocType('aadhaar');
    setHVResult(null);
    setShowHVModal(true);
  }

  async function runHypervergeFlow() {
    // Step: upload
    setHVStep('upload');
    await new Promise(r => setTimeout(r, 1500));
    // Step: liveness
    setHVStep('liveness');
    await new Promise(r => setTimeout(r, 2000));
    // Step: processing
    setHVStep('processing');
    if (hvCustomer) {
      dispatch({ type: 'UPDATE_CUSTOMER', payload: { ...hvCustomer, kycStatus: 'pending', kycProvider: 'hyperverge' } });
    }
    await new Promise(r => setTimeout(r, 2500));
    // Build Hyperverge result
    const name = hvCustomer ? `${hvCustomer.firstName} ${hvCustomer.lastName}` : 'Unknown';
    const result: HypervergeKYCResult = {
      requestId: `HV-REQ-${Date.now()}`,
      status: 'auto_approved',
      documentType: hvDocType,
      confidence: 94 + Math.random() * 5,
      matchScore: 91 + Math.random() * 8,
      livenessScore: 96 + Math.random() * 3,
      extractedData: {
        name,
        dob: '1990-05-15',
        documentNumber: hvDocType === 'aadhaar'
          ? `${Math.floor(Math.random() * 9000 + 1000)} ${Math.floor(Math.random() * 9000 + 1000)} ${Math.floor(Math.random() * 9000 + 1000)}`
          : `${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Math.floor(Math.random() * 900000 + 100000)}`,
        address: '123, MG Road, Bengaluru, Karnataka - 560001',
      },
      riskFlags: [],
      completedAt: new Date().toISOString(),
    };
    setHVResult(result);
    setHVStep('result');

    if (hvCustomer) {
      const walletAddr = generateWalletAddress('ETH');
      const liminalId = generateLiminalWalletId();
      const updated = {
        ...hvCustomer,
        kycStatus: 'approved' as KYCStatus,
        kycProvider: 'hyperverge' as const,
        hypervergeResult: result,
        walletAddress: walletAddr,
        liminalWalletId: liminalId,
      };
      dispatch({ type: 'UPDATE_CUSTOMER', payload: updated });
      // Add Liminal wallet
      dispatch({
        type: 'ADD_WALLET', payload: {
          id: generateId('wal'),
          walletId: liminalId,
          address: walletAddr,
          network: 'ETH' as const,
          token: 'USDT' as const,
          balance: 0,
          type: 'customer' as const,
          ownerId: hvCustomer.id,
          label: name,
          createdAt: new Date().toISOString(),
        },
      });
      dispatch({
        type: 'ADD_AUDIT_LOG', payload: {
          id: generateId('log'),
          action: 'kyc_approved',
          actor: 'system',
          entityType: 'customer',
          entityId: hvCustomer.id,
          description: `Hyperverge KYC auto-approved for ${name} (confidence: ${result.confidence.toFixed(1)}%)`,
          metadata: { confidence: parseFloat(result.confidence.toFixed(1)), documentType: hvDocType },
          ipAddress: '10.0.0.1',
          timestamp: new Date().toISOString(),
        },
      });
      if (selectedCustomer?.id === hvCustomer.id) setSelectedCustomer(updated);
    }
  }

  async function initiateKYC(customer: Customer) {
    if (customer.kycStatus !== 'not_started') return;
    openHypervergeKYC(customer);
  }

  function validateBankForm(): boolean {
    const errs: Partial<AddBankForm> = {};
    if (!addBankForm.accountNumber.trim()) errs.accountNumber = 'Required';
    if (!addBankForm.ifsc.match(/^[A-Z]{4}0[A-Z0-9]{6}$/)) errs.ifsc = 'Invalid IFSC (e.g. HDFC0001234)';
    if (!addBankForm.bankName.trim()) errs.bankName = 'Required';
    if (!addBankForm.accountHolderName.trim()) errs.accountHolderName = 'Required';
    setBankErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleAddBank() {
    if (!selectedCustomer || !validateBankForm()) return;
    const bank: BankAccount = {
      id: generateId('bank'),
      accountNumber: addBankForm.accountNumber,
      ifsc: addBankForm.ifsc.toUpperCase(),
      bankName: addBankForm.bankName,
      accountHolderName: addBankForm.accountHolderName,
      verified: true,
    };
    const updated: Customer = {
      ...selectedCustomer,
      bankAccounts: [...selectedCustomer.bankAccounts, bank],
    };
    dispatch({ type: 'UPDATE_CUSTOMER', payload: updated });
    setSelectedCustomer(updated);
    setAddBankForm(INITIAL_BANK_FORM);
    setShowAddBank(false);
  }

  function removeBank(customerId: string, bankId: string) {
    const cust = customers.find(c => c.id === customerId);
    if (!cust) return;
    const updated: Customer = {
      ...cust,
      bankAccounts: cust.bankAccounts.filter(b => b.id !== bankId),
    };
    dispatch({ type: 'UPDATE_CUSTOMER', payload: updated });
    if (selectedCustomer?.id === customerId) {
      setSelectedCustomer(updated);
    }
  }

  function getCustomerTxnCount(customerId: string): number {
    return transactions.filter(t => t.customerId === customerId).length;
  }

  const inputErr = (err?: string) =>
    `input-field ${err ? 'border-red-400 focus:ring-red-400' : ''}`;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-slate-500 text-sm mt-1">{customers.length} registered · {customers.filter(c => c.kycStatus === 'approved').length} KYC approved</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary text-sm py-2 px-4 flex items-center gap-2"
        >
          <UserPlus size={15} /> Add Customer
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-5">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className="input-field pl-10 max-w-sm"
          placeholder="Search by name, email or phone..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Customer table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Customer</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">KYC Status</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Type</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Bank Accounts</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Transactions</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Added</th>
              <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                  {search ? 'No customers match your search.' : 'No customers yet. Add your first customer to get started.'}
                </td>
              </tr>
            ) : (
              filtered.map(customer => (
                <tr key={customer.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-brand-800 text-xs font-bold">
                          {customer.firstName.charAt(0)}{customer.lastName.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium text-slate-900">{customer.firstName} {customer.lastName}</div>
                        <div className="text-xs text-slate-400">{customer.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className={clsx('status-badge border text-xs', getStatusColor(customer.kycStatus))}>
                        <KYCIcon status={customer.kycStatus} />
                        {getStatusLabel(customer.kycStatus)}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={clsx(
                      'text-xs font-medium px-2 py-0.5 rounded-full',
                      customer.isNRI ? 'bg-blue-50 text-blue-700' : 'bg-slate-50 text-slate-600'
                    )}>
                      {customer.isNRI ? 'NRI' : 'Resident'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <CreditCard size={13} className="text-slate-400" />
                      <span className="text-slate-700">{customer.bankAccounts.length}</span>
                      {customer.bankAccounts.some(b => !b.verified) && (
                        <span className="text-amber-500 text-xs">unverified</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {getCustomerTxnCount(customer.id)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">
                    {new Date(customer.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => setSelectedCustomer(customer)}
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

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add New Customer</h3>
              <button onClick={() => { setShowAddModal(false); setAddErrors({}); }} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">First Name *</label>
                  <input className={inputErr(addErrors.firstName as string | undefined)} placeholder="Rahul" value={addForm.firstName} onChange={e => setAddForm(p => ({ ...p, firstName: e.target.value }))} />
                  {addErrors.firstName && <p className="text-red-500 text-xs mt-0.5">{addErrors.firstName}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Last Name *</label>
                  <input className={inputErr(addErrors.lastName as string | undefined)} placeholder="Sharma" value={addForm.lastName} onChange={e => setAddForm(p => ({ ...p, lastName: e.target.value }))} />
                  {addErrors.lastName && <p className="text-red-500 text-xs mt-0.5">{addErrors.lastName}</p>}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
                <input type="email" className={inputErr(addErrors.email as string | undefined)} placeholder="rahul@example.com" value={addForm.email} onChange={e => setAddForm(p => ({ ...p, email: e.target.value }))} />
                {addErrors.email && <p className="text-red-500 text-xs mt-0.5">{addErrors.email}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone *</label>
                  <input className={inputErr(addErrors.phone as string | undefined)} placeholder="+919876543210" value={addForm.phone} onChange={e => setAddForm(p => ({ ...p, phone: e.target.value }))} />
                  {addErrors.phone && <p className="text-red-500 text-xs mt-0.5">{addErrors.phone}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
                  <select className="input-field" value={addForm.country} onChange={e => setAddForm(p => ({ ...p, country: e.target.value }))}>
                    <option value="IN">India (IN)</option>
                    <option value="US">United States (US)</option>
                    <option value="GB">UK (GB)</option>
                    <option value="AE">UAE (AE)</option>
                    <option value="AU">Australia (AU)</option>
                    <option value="SG">Singapore (SG)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={addForm.isNRI} onChange={e => setAddForm(p => ({ ...p, isNRI: e.target.checked }))} className="w-4 h-4 rounded border-slate-300 text-brand-900" />
                <span className="text-sm text-slate-700">Mark as NRI (Non-Resident Indian)</span>
              </label>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700">Customer will be added with KYC <strong>Not Started</strong> status. You can initiate KYC from the customer detail view.</p>
              </div>
            </div>
            <div className="px-6 pb-6 flex justify-end gap-3">
              <button onClick={() => { setShowAddModal(false); setAddErrors({}); }} className="btn-secondary text-sm py-2 px-4">Cancel</button>
              <button onClick={handleAddCustomer} className="btn-primary text-sm py-2 px-5 flex items-center gap-2">
                <UserPlus size={14} /> Add Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand-100 rounded-full flex items-center justify-center">
                  <span className="text-brand-800 font-bold text-sm">
                    {selectedCustomer.firstName.charAt(0)}{selectedCustomer.lastName.charAt(0)}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{selectedCustomer.firstName} {selectedCustomer.lastName}</h3>
                  <p className="text-xs text-slate-400">{selectedCustomer.email}</p>
                </div>
              </div>
              <button onClick={() => { setSelectedCustomer(null); setShowAddBank(false); }} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* KYC Status */}
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">KYC Verification via Hyperverge</h4>
                <div className="flex items-center justify-between bg-slate-50 rounded-xl p-4 mb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className={selectedCustomer.kycStatus === 'approved' ? 'text-emerald-500' : 'text-slate-400'} />
                    <span className={clsx('text-sm font-medium', getStatusColor(selectedCustomer.kycStatus).split(' ')[1])}>
                      {getStatusLabel(selectedCustomer.kycStatus)}
                    </span>
                    {selectedCustomer.kycProvider === 'hyperverge' && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">via Hyperverge</span>
                    )}
                  </div>
                  {selectedCustomer.kycStatus === 'not_started' && (
                    <button onClick={() => openHypervergeKYC(selectedCustomer)} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5">
                      <ScanLine size={12} /> Start KYC
                    </button>
                  )}
                  {selectedCustomer.kycStatus === 'approved' && (
                    <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full font-semibold">✓ Verified</span>
                  )}
                </div>
                {selectedCustomer.hypervergeResult && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-500 uppercase">Hyperverge Result</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Confidence', value: `${selectedCustomer.hypervergeResult.confidence.toFixed(1)}%` },
                        { label: 'Match Score', value: `${selectedCustomer.hypervergeResult.matchScore.toFixed(1)}%` },
                        { label: 'Liveness', value: `${selectedCustomer.hypervergeResult.livenessScore.toFixed(1)}%` },
                      ].map(({ label, value }) => (
                        <div key={label} className="bg-slate-50 rounded-lg p-2 text-center">
                          <p className="text-xs text-slate-400">{label}</p>
                          <p className="text-sm font-bold text-emerald-700">{value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-slate-500 space-y-1">
                      <p>Doc: <strong className="text-brand-900">{selectedCustomer.hypervergeResult.documentType.toUpperCase()}</strong> · ID: <span className="font-mono">{selectedCustomer.hypervergeResult.extractedData.documentNumber}</span></p>
                      <p>Request ID: <span className="font-mono">{selectedCustomer.hypervergeResult.requestId}</span></p>
                    </div>
                  </div>
                )}
                {selectedCustomer.walletAddress && (
                  <div className="mt-3 bg-slate-50 rounded-xl p-3 flex items-center gap-3">
                    <Wallet size={14} className="text-teal-600 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">Liminal Wallet (auto-generated on KYC approval)</p>
                      <p className="text-xs font-mono text-brand-700 truncate">{selectedCustomer.walletAddress}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Customer Info */}
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Details</h4>
                <div className="space-y-2.5">
                  {[
                    { label: 'Phone', value: selectedCustomer.phone },
                    { label: 'Country', value: selectedCustomer.country },
                    { label: 'Type', value: selectedCustomer.isNRI ? 'NRI (Non-Resident Indian)' : 'Indian Resident' },
                    { label: 'Added', value: formatDate(selectedCustomer.createdAt) },
                    { label: 'Transactions', value: `${getCustomerTxnCount(selectedCustomer.id)} transactions` },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-slate-500">{item.label}</span>
                      <span className="font-medium text-slate-800">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bank Accounts */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-slate-700">Bank Accounts</h4>
                  <button
                    onClick={() => setShowAddBank(true)}
                    className="text-xs text-brand-700 hover:text-brand-900 font-medium flex items-center gap-1"
                    disabled={selectedCustomer.kycStatus !== 'approved'}
                  >
                    <Plus size={13} /> Add Bank
                  </button>
                </div>

                {selectedCustomer.kycStatus !== 'approved' && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3">
                    KYC must be approved before adding bank accounts.
                  </div>
                )}

                {selectedCustomer.bankAccounts.length === 0 ? (
                  <div className="text-sm text-slate-400 text-center py-4 bg-slate-50 rounded-lg">No bank accounts linked yet.</div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedCustomer.bankAccounts.map(bank => (
                      <div key={bank.id} className="bg-slate-50 rounded-lg p-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Building2 size={16} className="text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800">{bank.bankName}</div>
                            <div className="text-xs text-slate-500">••••{bank.accountNumber.slice(-4)} · {bank.ifsc}</div>
                            <div className="text-xs text-slate-400">{bank.accountHolderName}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {bank.verified ? (
                            <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">✓ Verified</span>
                          ) : (
                            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">Unverified</span>
                          )}
                          <button
                            onClick={() => removeBank(selectedCustomer.id, bank.id)}
                            className="text-slate-300 hover:text-red-500 transition-colors p-1"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Bank Form */}
                {showAddBank && (
                  <div className="mt-3 bg-brand-50 border border-brand-200 rounded-xl p-4 space-y-3">
                    <h5 className="text-sm font-semibold text-brand-900">Add Bank Account</h5>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Account Number *</label>
                        <input className={inputErr(bankErrors.accountNumber)} placeholder="1234567890" value={addBankForm.accountNumber} onChange={e => setAddBankForm(p => ({ ...p, accountNumber: e.target.value }))} />
                        {bankErrors.accountNumber && <p className="text-red-500 text-xs mt-0.5">{bankErrors.accountNumber}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">IFSC Code *</label>
                        <input className={inputErr(bankErrors.ifsc)} placeholder="HDFC0001234" value={addBankForm.ifsc} onChange={e => setAddBankForm(p => ({ ...p, ifsc: e.target.value.toUpperCase() }))} />
                        {bankErrors.ifsc && <p className="text-red-500 text-xs mt-0.5">{bankErrors.ifsc}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Bank Name *</label>
                      <select className="input-field text-sm" value={addBankForm.bankName} onChange={e => setAddBankForm(p => ({ ...p, bankName: e.target.value }))}>
                        <option value="">Select bank</option>
                        {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank', 'Yes Bank', 'Punjab National Bank', 'Bank of Baroda', 'Union Bank of India', 'Canara Bank', 'IndusInd Bank', 'Indian Bank', 'Shivalik Bank'].map(b => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                      {bankErrors.bankName && <p className="text-red-500 text-xs mt-0.5">{bankErrors.bankName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Account Holder Name *</label>
                      <input className={inputErr(bankErrors.accountHolderName)} placeholder="As per bank records" value={addBankForm.accountHolderName} onChange={e => setAddBankForm(p => ({ ...p, accountHolderName: e.target.value }))} />
                      {bankErrors.accountHolderName && <p className="text-red-500 text-xs mt-0.5">{bankErrors.accountHolderName}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setShowAddBank(false)} className="btn-secondary text-xs py-1.5 px-3">Cancel</button>
                      <button onClick={handleAddBank} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5">
                        <CheckCircle2 size={12} /> Add & Verify
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hyperverge KYC Modal */}
      {showHVModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                  <ShieldCheck size={16} className="text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-brand-900">Hyperverge KYC</h3>
                  <p className="text-xs text-slate-400">{hvCustomer?.firstName} {hvCustomer?.lastName}</p>
                </div>
              </div>
              {hvStep === 'result' && (
                <button onClick={() => setShowHVModal(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
              )}
            </div>
            <div className="p-6">
              {hvStep === 'select_doc' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">Select the document type to verify</p>
                  <div className="grid grid-cols-2 gap-3">
                    {([
                      { value: 'aadhaar', label: 'Aadhaar Card', icon: '🪪' },
                      { value: 'pan', label: 'PAN Card', icon: '💳' },
                      { value: 'passport', label: 'Passport', icon: '📘' },
                      { value: 'driving_license', label: 'Driving License', icon: '🚗' },
                    ] as { value: HypervergeDocType; label: string; icon: string }[]).map(doc => (
                      <div
                        key={doc.value}
                        onClick={() => setHVDocType(doc.value)}
                        className={clsx(
                          'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                          hvDocType === doc.value ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'
                        )}
                      >
                        <span className="text-2xl">{doc.icon}</span>
                        <span className="text-sm font-medium text-brand-900">{doc.label}</span>
                      </div>
                    ))}
                  </div>
                  <button onClick={runHypervergeFlow} className="w-full btn-primary py-3 flex items-center justify-center gap-2">
                    <Upload size={14} />Proceed to Upload
                  </button>
                </div>
              )}

              {hvStep === 'upload' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mx-auto">
                    <Upload size={32} className="text-blue-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-900">Uploading Document</p>
                    <p className="text-sm text-slate-400 mt-1">Processing {hvDocType.replace('_', ' ').toUpperCase()} image...</p>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full animate-pulse" style={{ width: '65%' }} />
                  </div>
                </div>
              )}

              {hvStep === 'liveness' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-20 h-20 rounded-full bg-purple-50 flex items-center justify-center mx-auto">
                    <Camera size={32} className="text-purple-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-900">Liveness Check</p>
                    <p className="text-sm text-slate-400 mt-1">Verifying face match and liveness...</p>
                  </div>
                  <div className="flex justify-center gap-1">
                    {[0,1,2].map(i => (
                      <div key={i} className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              )}

              {hvStep === 'processing' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-20 h-20 rounded-full bg-amber-50 flex items-center justify-center mx-auto">
                    <ScanLine size={32} className="text-amber-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-brand-900">AI Processing</p>
                    <p className="text-sm text-slate-400 mt-1">Hyperverge AI is analysing your document...</p>
                  </div>
                  <div className="space-y-2 text-left">
                    {['Document authenticity', 'Face matching', 'Data extraction', 'Risk screening'].map((step, i) => (
                      <div key={step} className="flex items-center gap-2 text-sm">
                        <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                          <span className="text-white text-[8px] font-bold">✓</span>
                        </div>
                        <span className="text-slate-600">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hvStep === 'result' && hvResult && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <CheckCircle2 size={24} className="text-emerald-600 flex-shrink-0" />
                    <div>
                      <p className="font-bold text-emerald-800">KYC Auto-Approved</p>
                      <p className="text-xs text-emerald-600">Hyperverge AI verified the identity successfully</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Confidence', value: `${hvResult.confidence.toFixed(1)}%` },
                      { label: 'Match Score', value: `${hvResult.matchScore.toFixed(1)}%` },
                      { label: 'Liveness', value: `${hvResult.livenessScore.toFixed(1)}%` },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-slate-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-slate-400 mb-0.5">{label}</p>
                        <p className="font-bold text-emerald-700">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-sm">
                    <p><span className="text-slate-400">Name: </span><strong>{hvResult.extractedData.name}</strong></p>
                    <p><span className="text-slate-400">DOB: </span><strong>{hvResult.extractedData.dob}</strong></p>
                    <p><span className="text-slate-400">Doc #: </span><span className="font-mono">{hvResult.extractedData.documentNumber}</span></p>
                    <p><span className="text-slate-400">Request ID: </span><span className="font-mono text-xs">{hvResult.requestId}</span></p>
                  </div>
                  <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex items-center gap-2">
                    <Wallet size={14} className="text-teal-600" />
                    <p className="text-xs text-teal-700"><strong>Liminal wallet auto-generated</strong> for this customer</p>
                  </div>
                  <button onClick={() => setShowHVModal(false)} className="w-full btn-primary py-3">Done</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
