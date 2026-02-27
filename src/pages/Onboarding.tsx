import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Building2, FileText, Globe, Zap, Shield, Wallet, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Merchant } from '../types';
import { generateId, generateApiKey, generateSecret, generateWalletAddress, generateLiminalWalletId } from '../utils/helpers';

interface FormData {
  companyName: string;
  email: string;
  phone: string;
  country: string;
  businessType: string;
  website: string;
  estimatedVolume: string;
  panNumber: string;
  registrationNumber: string;
  address: string;
  agreeTerms: boolean;
}

const INITIAL_FORM: FormData = {
  companyName: '', email: '', phone: '', country: 'IN', businessType: '',
  website: '', estimatedVolume: '', panNumber: '', registrationNumber: '',
  address: '', agreeTerms: false,
};

const STEPS = [
  { id: 1, title: 'Company Info', icon: <Building2 size={16} /> },
  { id: 2, title: 'Business Details', icon: <Globe size={16} /> },
  { id: 3, title: 'KYB Documents', icon: <FileText size={16} /> },
  { id: 4, title: 'Review & Submit', icon: <CheckCircle2 size={16} /> },
];

type SetupStage = 'kyb_review' | 'kyb_approved' | 'liminal_setup' | 'wallet_ready' | 'done';

function SetupStep({ label, sublabel, icon, status }: {
  label: string; sublabel: string; icon: React.ReactNode; status: 'pending' | 'loading' | 'done';
}) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
        status === 'done' ? 'bg-emerald-100 text-emerald-600' :
        status === 'loading' ? 'bg-brand-100 text-brand-700' :
        'bg-slate-100 text-slate-400'
      }`}>
        {status === 'loading'
          ? <div className="w-5 h-5 border-2 border-brand-300 border-t-brand-700 rounded-full animate-spin" />
          : status === 'done'
          ? <CheckCircle2 size={18} />
          : icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${status === 'done' ? 'text-emerald-700' : status === 'loading' ? 'text-brand-900' : 'text-slate-400'}`}>
          {label}
        </p>
        <p className="text-xs text-slate-400 truncate">{sublabel}</p>
      </div>
      {status === 'done' && <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />}
    </div>
  );
}

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [setupStage, setSetupStage] = useState<SetupStage | null>(null);
  const [poolWalletAddress, setPoolWalletAddress] = useState('');
  const { dispatch } = useApp();
  const navigate = useNavigate();

  function update(field: keyof FormData, value: string | boolean) {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
  }

  function validateStep(s: number): boolean {
    const errs: Partial<Record<keyof FormData, string>> = {};
    if (s === 1) {
      if (!form.companyName.trim()) errs.companyName = 'Company name is required';
      if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) errs.email = 'Valid email required';
      if (!form.phone.trim()) errs.phone = 'Phone number is required';
      if (!form.country) errs.country = 'Country is required';
    }
    if (s === 2) {
      if (!form.businessType) errs.businessType = 'Business type is required';
      if (!form.estimatedVolume) errs.estimatedVolume = 'Estimated volume is required';
    }
    if (s === 3) {
      if (!form.panNumber.trim()) errs.panNumber = 'PAN/Tax ID is required';
      if (!form.registrationNumber.trim()) errs.registrationNumber = 'Registration number is required';
    }
    if (s === 4) {
      if (!form.agreeTerms) errs.agreeTerms = 'You must agree to the terms';
    }
    setErrors(errs as Partial<FormData>);
    return Object.keys(errs).length === 0;
  }

  function nextStep() {
    if (validateStep(step)) setStep(s => Math.min(s + 1, 4));
  }
  function prevStep() { setStep(s => Math.max(s - 1, 1)); }

  async function handleSubmit() {
    if (!validateStep(4)) return;
    setIsSubmitting(true);
    setSetupStage('kyb_review');

    // KYB review simulation
    await new Promise(r => setTimeout(r, 1500));
    setSetupStage('kyb_approved');
    await new Promise(r => setTimeout(r, 700));

    // Liminal wallet setup
    setSetupStage('liminal_setup');
    await new Promise(r => setTimeout(r, 1500));

    const poolAddr = generateWalletAddress('TRX');
    const hotAddr = generateWalletAddress('TRX');
    setPoolWalletAddress(poolAddr);
    setSetupStage('wallet_ready');
    await new Promise(r => setTimeout(r, 800));

    // Create merchant with Liminal wallet IDs
    const merchant: Merchant = {
      id: generateId('merch'),
      companyName: form.companyName,
      email: form.email,
      phone: form.phone,
      country: form.country,
      businessType: form.businessType,
      website: form.website,
      estimatedVolume: form.estimatedVolume,
      kybStatus: 'approved',
      apiKey: generateApiKey(),
      clientSecret: generateSecret(),
      webhookUrl: '',
      webhookSecret: generateSecret().slice(0, 24),
      tier: 'starter',
      poolBalance: 5000,
      createdAt: new Date().toISOString(),
      liminalPoolWalletId: generateLiminalWalletId(),
      liminalPoolWalletAddress: poolAddr,
      liminalHotWalletId: generateLiminalWalletId(),
      liminalHotWalletAddress: hotAddr,
    };

    dispatch({ type: 'SET_MERCHANT', payload: merchant });
    setSetupStage('done');
    setIsSubmitting(false);

    await new Promise(r => setTimeout(r, 1500));
    navigate('/dashboard');
  }

  const inputClass = (field: keyof FormData) =>
    `input-field ${errors[field] ? 'border-red-400 focus:ring-red-400' : ''}`;

  // Setup loading screen
  if (setupStage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-brand-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-8">
          <div className="text-center mb-8">
            <div className="w-14 h-14 bg-brand-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span className="text-white font-bold text-xl">SB</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Setting up your account</h2>
            <p className="text-slate-500 text-sm mt-1">Please wait while we configure your StableBridge environment</p>
          </div>

          <div className="space-y-3">
            <SetupStep
              label="KYB Verification"
              sublabel="Reviewing business documents via Hyperverge"
              icon={<Shield size={18} />}
              status={
                setupStage === 'kyb_review' ? 'loading' :
                ['kyb_approved', 'liminal_setup', 'wallet_ready', 'done'].includes(setupStage) ? 'done' : 'pending'
              }
            />
            <SetupStep
              label="Liminal MPC Wallet Setup"
              sublabel="Generating multi-sig pool & hot wallets"
              icon={<Lock size={18} />}
              status={
                ['kyb_review', 'kyb_approved'].includes(setupStage) ? 'pending' :
                setupStage === 'liminal_setup' ? 'loading' :
                ['wallet_ready', 'done'].includes(setupStage) ? 'done' : 'pending'
              }
            />
            <SetupStep
              label="Pool Wallet Funded"
              sublabel={poolWalletAddress ? `${poolWalletAddress.slice(0, 20)}... (TRX)` : 'Allocating 5,000 USDT sandbox balance'}
              icon={<Wallet size={18} />}
              status={
                ['wallet_ready', 'done'].includes(setupStage) ? 'done' :
                setupStage === 'liminal_setup' ? 'loading' : 'pending'
              }
            />
            <SetupStep
              label="API Keys & Dashboard Ready"
              sublabel="Sandbox credentials generated"
              icon={<Zap size={18} />}
              status={setupStage === 'done' ? 'done' : 'pending'}
            />
          </div>

          {setupStage === 'done' && (
            <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
              <CheckCircle2 size={24} className="text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-emerald-800">Account ready! Redirecting to dashboard...</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-brand-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-slate-600 hover:text-brand-900 transition-colors">
            <ArrowLeft size={16} />
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-brand-900 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xs">SB</span>
              </div>
              <span className="text-brand-900 font-bold text-lg">StableBridge</span>
            </div>
          </Link>
          <span className="text-sm text-slate-500">Merchant Onboarding</span>
        </div>
      </div>

      <div className="flex-1 py-10 px-4">
        <div className="max-w-2xl mx-auto">
          {/* Step indicator */}
          <div className="flex items-center justify-between mb-10">
            {STEPS.map((s, i) => (
              <React.Fragment key={s.id}>
                <div className="flex flex-col items-center gap-1.5">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all ${
                    s.id < step ? 'bg-brand-900 border-brand-900 text-white' :
                    s.id === step ? 'bg-white border-brand-900 text-brand-900' :
                    'bg-white border-slate-200 text-slate-400'
                  }`}>
                    {s.id < step ? <CheckCircle2 size={16} /> : s.icon}
                  </div>
                  <span className={`text-xs font-medium hidden sm:block ${s.id === step ? 'text-brand-900' : 'text-slate-400'}`}>
                    {s.title}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 transition-colors ${s.id < step ? 'bg-brand-900' : 'bg-slate-200'}`} />
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden">
            {/* Step 1 */}
            {step === 1 && (
              <div className="p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">Company Information</h2>
                <p className="text-slate-500 mb-8">Tell us about your business. This information will be used for KYB verification.</p>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Company Name *</label>
                    <input className={inputClass('companyName')} placeholder="e.g. Shark Exchange Private Limited" value={form.companyName} onChange={e => update('companyName', e.target.value)} />
                    {errors.companyName && <p className="text-red-500 text-xs mt-1">{errors.companyName}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Business Email *</label>
                      <input type="email" className={inputClass('email')} placeholder="admin@yourcompany.com" value={form.email} onChange={e => update('email', e.target.value)} />
                      {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Phone Number *</label>
                      <input className={inputClass('phone')} placeholder="+91 98765 43210" value={form.phone} onChange={e => update('phone', e.target.value)} />
                      {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Country of Incorporation *</label>
                    <select className={inputClass('country')} value={form.country} onChange={e => update('country', e.target.value)}>
                      <option value="IN">India</option>
                      <option value="US">United States</option>
                      <option value="GB">United Kingdom</option>
                      <option value="AE">UAE</option>
                      <option value="SG">Singapore</option>
                      <option value="AU">Australia</option>
                      <option value="CA">Canada</option>
                      <option value="EU">European Union</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2 */}
            {step === 2 && (
              <div className="p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">Business Details</h2>
                <p className="text-slate-500 mb-8">Help us understand your use case.</p>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Business Type *</label>
                    <select className={inputClass('businessType')} value={form.businessType} onChange={e => update('businessType', e.target.value)}>
                      <option value="">Select business type</option>
                      <option value="crypto_exchange">Crypto Exchange</option>
                      <option value="web3_wallet">Web3 Wallet</option>
                      <option value="remittance_platform">Remittance Platform</option>
                      <option value="neobank">Neobank / Fintech</option>
                      <option value="gaming_nft">Gaming / NFT Platform</option>
                      <option value="payroll">Payroll / HR Platform</option>
                      <option value="payment_gateway">Payment Gateway / PSP</option>
                      <option value="enterprise">Enterprise / Corporate</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.businessType && <p className="text-red-500 text-xs mt-1">{errors.businessType}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Website URL</label>
                    <input className={inputClass('website')} placeholder="https://yourcompany.com" value={form.website} onChange={e => update('website', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Expected Monthly Off-Ramp Volume *</label>
                    <select className={inputClass('estimatedVolume')} value={form.estimatedVolume} onChange={e => update('estimatedVolume', e.target.value)}>
                      <option value="">Select estimated volume</option>
                      <option value="< $10K">Less than $10,000 / month</option>
                      <option value="$10K – $50K">$10,000 – $50,000 / month</option>
                      <option value="$50K – $100K">$50,000 – $100,000 / month (Starter tier)</option>
                      <option value="$100K – $500K">$100,000 – $500,000 / month (Growth tier)</option>
                      <option value="> $1M">More than $1,000,000 / month (Enterprise tier)</option>
                    </select>
                    {errors.estimatedVolume && <p className="text-red-500 text-xs mt-1">{errors.estimatedVolume}</p>}
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex gap-2">
                    <Zap className="text-blue-600 flex-shrink-0 mt-0.5" size={16} />
                    <p className="text-sm text-blue-800">All merchants get INR off-ramp, USDT/USDC, Liminal MPC wallets, Hyperverge KYC, and Chainalysis KYT included.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3 */}
            {step === 3 && (
              <div className="p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">KYB Verification</h2>
                <p className="text-slate-500 mb-8">Required under PMLA and FIU-IND regulations.</p>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">PAN / Tax ID Number * <span className="text-slate-400 font-normal">(GST/PAN for Indian entities)</span></label>
                    <input className={inputClass('panNumber')} placeholder="e.g. AABCS1429B" value={form.panNumber} onChange={e => update('panNumber', e.target.value.toUpperCase())} />
                    {errors.panNumber && <p className="text-red-500 text-xs mt-1">{errors.panNumber}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Company Registration Number *</label>
                    <input className={inputClass('registrationNumber')} placeholder="e.g. U74900MH2020PTC123456" value={form.registrationNumber} onChange={e => update('registrationNumber', e.target.value)} />
                    {errors.registrationNumber && <p className="text-red-500 text-xs mt-1">{errors.registrationNumber}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Registered Business Address</label>
                    <textarea className={inputClass('address') + ' resize-none'} rows={3} placeholder="Full address including city, state, PIN, country" value={form.address} onChange={e => update('address', e.target.value)} />
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                    <p className="text-sm font-semibold text-amber-800">Documents Required (upload after registration)</p>
                    <ul className="text-sm text-amber-700 space-y-1">
                      {['Certificate of Incorporation', 'GST/PAN Certificate', 'Directors\' KYC (Aadhaar/Passport)', 'Bank Statement (last 3 months)', 'Proof of Business Address'].map(doc => (
                        <li key={doc} className="flex items-center gap-2"><CheckCircle2 size={13} className="text-amber-500" /> {doc}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-amber-600 mt-2">In sandbox mode, documents are not required.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4 */}
            {step === 4 && (
              <div className="p-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">Review & Submit</h2>
                <p className="text-slate-500 mb-8">Review your information before submitting.</p>
                <div className="space-y-4 mb-6">
                  {[
                    { label: 'Company Name', value: form.companyName },
                    { label: 'Email', value: form.email },
                    { label: 'Phone', value: form.phone },
                    { label: 'Country', value: form.country },
                    { label: 'Business Type', value: form.businessType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) },
                    { label: 'Est. Monthly Volume', value: form.estimatedVolume },
                    { label: 'PAN / Tax ID', value: form.panNumber },
                    { label: 'Registration No.', value: form.registrationNumber },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                      <span className="text-sm text-slate-500">{item.label}</span>
                      <span className="text-sm font-medium text-slate-900">{item.value || '—'}</span>
                    </div>
                  ))}
                </div>

                <div className="bg-brand-50 border border-brand-200 rounded-xl p-4 mb-6">
                  <p className="text-sm font-semibold text-brand-900 mb-2">What happens after submission:</p>
                  <div className="space-y-1.5">
                    {[
                      { icon: '🛡️', text: 'KYB review (instant in sandbox mode)' },
                      { icon: '🔐', text: 'Liminal MPC wallet generation (pool + hot wallets on TRX)' },
                      { icon: '💰', text: '5,000 USDT sandbox balance pre-funded in pool wallet' },
                      { icon: '⚡', text: 'API keys generated & compliance integrations activated' },
                    ].map(item => (
                      <p key={item.text} className="text-xs text-brand-800 flex items-center gap-1.5">
                        <span>{item.icon}</span> {item.text}
                      </p>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-brand-900 focus:ring-brand-500"
                    checked={form.agreeTerms}
                    onChange={e => update('agreeTerms', e.target.checked)}
                  />
                  <span className="text-sm text-slate-600">
                    I agree to StableBridge's <a href="#" className="text-brand-700 underline">Terms of Service</a>, <a href="#" className="text-brand-700 underline">Privacy Policy</a>, and <a href="#" className="text-brand-700 underline">AML/KYC Policy</a>. I confirm all information is accurate.
                  </span>
                </label>
                {errors.agreeTerms && <p className="text-red-500 text-xs mt-2">You must agree to the terms.</p>}
              </div>
            )}

            {/* Navigation */}
            <div className="px-8 pb-8 flex justify-between items-center">
              {step > 1 ? (
                <button onClick={prevStep} className="btn-secondary py-2 px-5 text-sm flex items-center gap-2">
                  <ArrowLeft size={14} /> Back
                </button>
              ) : (
                <Link to="/" className="btn-secondary py-2 px-5 text-sm flex items-center gap-2">
                  <ArrowLeft size={14} /> Back to Home
                </Link>
              )}
              {step < 4 ? (
                <button onClick={nextStep} className="btn-primary py-2 px-6 text-sm flex items-center gap-2">
                  Continue <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="btn-teal py-2 px-6 text-sm flex items-center gap-2 min-w-[180px] justify-center"
                >
                  {isSubmitting ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Setting up...</>
                  ) : (
                    <><Zap size={14} />Submit & Set Up Account</>
                  )}
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            All information is encrypted and stored securely. KYB verification conducted under FIU-IND and PMLA requirements.
          </p>
        </div>
      </div>
    </div>
  );
}
