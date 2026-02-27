import React, { useState } from 'react';
import { Plus, Search, Building2, Trash2, CheckCircle2, X, Edit2, Copy, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Beneficiary, BankAccount } from '../../types';
import { generateId, formatDate } from '../../utils/helpers';
import clsx from 'clsx';

const BANK_NAMES = [
  'HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank',
  'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'IndusInd Bank', 'Yes Bank',
];

const RELATIONSHIP_META: Record<Beneficiary['relationship'], { label: string; color: string }> = {
  employee:   { label: 'Employee',   color: 'bg-blue-50 text-blue-700' },
  vendor:     { label: 'Vendor',     color: 'bg-purple-50 text-purple-700' },
  freelancer: { label: 'Freelancer', color: 'bg-amber-50 text-amber-700' },
  partner:    { label: 'Partner',    color: 'bg-teal-50 text-teal-700' },
  other:      { label: 'Other',      color: 'bg-slate-50 text-slate-600' },
};

const INITIAL_FORM = {
  name: '', email: '', phone: '',
  relationship: 'vendor' as Beneficiary['relationship'],
  bankName: '', accountNumber: '', confirmAccount: '', ifsc: '',
};

type FormState = typeof INITIAL_FORM;

export default function Beneficiaries() {
  const { state, dispatch } = useApp();
  const beneficiaries: Beneficiary[] = state.beneficiaries || [];

  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ ...INITIAL_FORM });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [maskMap, setMaskMap] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const filtered = beneficiaries.filter(b => {
    const q = search.toLowerCase();
    if (!q) return true;
    const ba = b.bankAccounts[0];
    return b.name.toLowerCase().includes(q)
      || (ba?.bankName || '').toLowerCase().includes(q)
      || (ba?.ifsc || '').toLowerCase().includes(q)
      || (ba?.accountNumber || '').includes(q);
  });

  function openNew() {
    setForm({ ...INITIAL_FORM });
    setErrors({});
    setEditId(null);
    setShowModal(true);
  }

  function openEdit(b: Beneficiary) {
    const ba = b.bankAccounts[0];
    setForm({
      name: b.name,
      email: b.email || '',
      phone: b.phone || '',
      relationship: b.relationship,
      bankName: ba?.bankName || '',
      accountNumber: ba?.accountNumber || '',
      confirmAccount: ba?.accountNumber || '',
      ifsc: ba?.ifsc || '',
    });
    setErrors({});
    setEditId(b.id);
    setShowModal(true);
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.bankName) e.bankName = 'Select a bank';
    if (!form.accountNumber.match(/^\d{9,18}$/)) e.accountNumber = 'Account number must be 9–18 digits';
    if (form.confirmAccount !== form.accountNumber) e.confirmAccount = 'Account numbers do not match';
    if (!form.ifsc.match(/^[A-Z]{4}0[A-Z0-9]{6}$/)) e.ifsc = 'Invalid IFSC code (e.g. HDFC0001234)';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    await new Promise(r => setTimeout(r, 600));

    const bankAccount: BankAccount = {
      id: generateId('bbank'),
      accountNumber: form.accountNumber,
      ifsc: form.ifsc.toUpperCase(),
      bankName: form.bankName,
      accountHolderName: form.name,
      verified: false,
    };

    if (editId) {
      const existing = beneficiaries.find(b => b.id === editId)!;
      const updated: Beneficiary = {
        ...existing,
        name: form.name,
        email: form.email || undefined,
        phone: form.phone || undefined,
        relationship: form.relationship,
        bankAccounts: [bankAccount, ...existing.bankAccounts.slice(1)],
      };
      dispatch({ type: 'UPDATE_BENEFICIARY', payload: updated });
      dispatch({
        type: 'ADD_AUDIT_LOG',
        payload: {
          id: generateId('audit'), action: 'beneficiary_created',
          actor: state.merchant?.email || 'admin',
          entityType: 'merchant', entityId: updated.id,
          description: `Updated beneficiary ${form.name}`,
          metadata: { name: form.name, bank: form.bankName },
          ipAddress: '127.0.0.1', timestamp: new Date().toISOString(),
        },
      });
    } else {
      const newBenef: Beneficiary = {
        id: generateId('ben'),
        merchantId: state.merchant?.id || '',
        name: form.name,
        email: form.email || undefined,
        phone: form.phone || undefined,
        country: 'IN',
        relationship: form.relationship,
        bankAccounts: [bankAccount],
        kycStatus: 'not_started',
        totalPaid: 0,
        transactionCount: 0,
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_BENEFICIARY', payload: newBenef });
      dispatch({
        type: 'ADD_AUDIT_LOG',
        payload: {
          id: generateId('audit'), action: 'beneficiary_created',
          actor: state.merchant?.email || 'admin',
          entityType: 'merchant', entityId: newBenef.id,
          description: `Added beneficiary ${form.name} (${form.bankName})`,
          metadata: { name: form.name, bank: form.bankName, ifsc: form.ifsc },
          ipAddress: '127.0.0.1', timestamp: new Date().toISOString(),
        },
      });
    }

    setSaving(false);
    setShowModal(false);
    setEditId(null);
    setForm({ ...INITIAL_FORM });
  }

  function remove(id: string) {
    dispatch({ type: 'REMOVE_BENEFICIARY', payload: id });
  }

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  }

  function toggleMask(id: string) {
    setMaskMap(m => ({ ...m, [id]: !m[id] }));
  }

  function maskAccount(num: string) {
    return '•••• ' + num.slice(-4);
  }

  const f = (k: keyof FormState, v: string) => {
    setForm(prev => ({ ...prev, [k]: v }));
    setErrors(prev => ({ ...prev, [k]: '' }));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Beneficiaries</h1>
          <p className="text-slate-500 text-sm mt-1">{beneficiaries.length} registered bank accounts</p>
        </div>
        <button onClick={openNew} className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5">
          <Plus size={14} /> Add Beneficiary
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total',       value: beneficiaries.length,                                               color: 'text-brand-900' },
          { label: 'Verified',    value: beneficiaries.filter(b => b.bankAccounts[0]?.verified).length,      color: 'text-emerald-600' },
          { label: 'Employees',   value: beneficiaries.filter(b => b.relationship === 'employee').length,    color: 'text-blue-600' },
          { label: 'Vendors',     value: beneficiaries.filter(b => b.relationship === 'vendor').length,      color: 'text-purple-600' },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-slate-500 mb-1">{s.label}</p>
            <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative w-80">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className="input-field pl-9 text-sm"
          placeholder="Search by name, bank, IFSC…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {['Beneficiary', 'Type', 'Bank Account', 'IFSC', 'Status', 'Total Paid', ''].map(h => (
                <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <Building2 size={32} className="text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">
                    {search ? 'No beneficiaries match your search.' : 'No beneficiaries yet. Add one to get started.'}
                  </p>
                </td>
              </tr>
            ) : filtered.map(b => {
              const ba = b.bankAccounts[0];
              const show = maskMap[b.id];
              return (
                <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-brand-900">{b.name}</div>
                    {b.email && <div className="text-xs text-slate-400">{b.email}</div>}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', RELATIONSHIP_META[b.relationship].color)}>
                      {RELATIONSHIP_META[b.relationship].label}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    {ba ? (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-brand-900">
                          {show ? ba.accountNumber : maskAccount(ba.accountNumber)}
                        </span>
                        <button onClick={() => toggleMask(b.id)} className="text-slate-400 hover:text-slate-600">
                          {show ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                        <button
                          onClick={() => copyToClipboard(ba.accountNumber, b.id)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          {copied === b.id ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    ) : <span className="text-slate-300">—</span>}
                    {ba && <div className="text-xs text-slate-400">{ba.bankName}</div>}
                  </td>
                  <td className="px-5 py-3.5">
                    {ba && <span className="font-mono text-xs text-slate-600">{ba.ifsc}</span>}
                  </td>
                  <td className="px-5 py-3.5">
                    {ba?.verified
                      ? <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 size={12} />Verified</span>
                      : <span className="text-xs text-amber-600">Pending</span>}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="text-sm font-medium text-brand-900">
                      ₹{b.totalPaid.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs text-slate-400">{b.transactionCount} txns</div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(b)} className="p-1.5 text-slate-400 hover:text-brand-600 rounded-lg hover:bg-brand-50">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => remove(b.id)} className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white rounded-t-2xl">
              <h3 className="font-bold text-brand-900">{editId ? 'Edit Beneficiary' : 'Add Beneficiary'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              {/* Personal Info */}
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Personal Details</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Full Name *</label>
                  <input className={clsx('input-field', errors.name && 'border-red-400')} placeholder="Ananya Krishnan"
                    value={form.name} onChange={e => f('name', e.target.value)} />
                  {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Email</label>
                  <input className="input-field" placeholder="ananya@vendor.com" type="email"
                    value={form.email} onChange={e => f('email', e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Phone</label>
                  <input className="input-field" placeholder="+91 9876543210"
                    value={form.phone} onChange={e => f('phone', e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Relationship *</label>
                  <select className="input-field" value={form.relationship} onChange={e => f('relationship', e.target.value)}>
                    {(Object.keys(RELATIONSHIP_META) as Beneficiary['relationship'][]).map(r => (
                      <option key={r} value={r}>{RELATIONSHIP_META[r].label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bank Info */}
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4">Bank Account</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Bank Name *</label>
                  <select className={clsx('input-field', errors.bankName && 'border-red-400')}
                    value={form.bankName} onChange={e => f('bankName', e.target.value)}>
                    <option value="">Select bank…</option>
                    {BANK_NAMES.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                  {errors.bankName && <p className="text-red-500 text-xs mt-1">{errors.bankName}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Account Number *</label>
                  <input className={clsx('input-field font-mono', errors.accountNumber && 'border-red-400')}
                    placeholder="1234567890" value={form.accountNumber}
                    onChange={e => f('accountNumber', e.target.value.replace(/\D/g, ''))} />
                  {errors.accountNumber && <p className="text-red-500 text-xs mt-1">{errors.accountNumber}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">Confirm Account *</label>
                  <input className={clsx('input-field font-mono', errors.confirmAccount && 'border-red-400')}
                    placeholder="Re-enter account" value={form.confirmAccount}
                    onChange={e => f('confirmAccount', e.target.value.replace(/\D/g, ''))} />
                  {errors.confirmAccount && <p className="text-red-500 text-xs mt-1">{errors.confirmAccount}</p>}
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-brand-900 mb-1.5">IFSC Code *</label>
                  <input className={clsx('input-field font-mono uppercase', errors.ifsc && 'border-red-400')}
                    placeholder="HDFC0001234" value={form.ifsc}
                    onChange={e => f('ifsc', e.target.value.toUpperCase())} maxLength={11} />
                  {errors.ifsc
                    ? <p className="text-red-500 text-xs mt-1">{errors.ifsc}</p>
                    : <p className="text-slate-400 text-xs mt-1">Format: 4 letters + 0 + 6 alphanumeric (e.g. HDFC0001234)</p>}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowModal(false)} className="flex-1 btn-secondary py-2.5">Cancel</button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 btn-primary py-2.5 flex items-center justify-center gap-2">
                  {saving
                    ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving…</>
                    : <>{editId ? 'Update' : 'Add'} Beneficiary</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
