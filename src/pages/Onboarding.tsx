import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowLeft, ArrowRight, Building2, CheckCircle2, Clock, Copy, FlaskConical,
  KeyRound, Loader2, Mail, ShieldCheck, Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card, Field, InlineNotice, Input, Select } from '../components/ui';

/**
 * PRD §6.1 — two parallel tracks, because making engineering wait on legal
 * kills momentum:
 *
 *   1. Immediate: email → org → sandbox keys → full Console in sandbox mode
 *      with seeded test data.
 *   2. Background: KYB, visible as a persistent progress card on Home.
 *
 * Target: sandbox access in under five minutes.
 */
type Step = 'email' | 'verify' | 'org' | 'provisioning';

export default function Onboarding() {
  const { dispatch } = useApp();
  const navigate = useNavigate();

  const [step, setStep] = React.useState<Step>('email');
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [legalName, setLegalName] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [country, setCountry] = React.useState('US');
  const [entityType, setEntityType] = React.useState('Licensed Money Services Business');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [provisionStage, setProvisionStage] = React.useState(0);

  const PROVISION_STAGES = [
    { label: 'Creating your organisation', icon: <Building2 size={16} /> },
    { label: 'Issuing sandbox API keys', icon: <KeyRound size={16} /> },
    { label: 'Seeding test data', icon: <FlaskConical size={16} /> },
    { label: 'Opening your Console', icon: <Zap size={16} /> },
  ];

  const sendCode = () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setErrors({ email: 'Enter a valid work email address.' });
      return;
    }
    setErrors({});
    setStep('verify');
  };

  const verify = () => {
    if (code.trim().length !== 6) {
      setErrors({ code: 'The code is six digits. Check your inbox — it may take a moment.' });
      return;
    }
    setErrors({});
    setStep('org');
  };

  const createOrg = () => {
    if (!legalName.trim()) {
      setErrors({ legalName: 'Enter the legal entity name exactly as it appears on your registration.' });
      return;
    }
    setErrors({});
    setStep('provisioning');

    // Immediate track: nothing here waits on KYB.
    PROVISION_STAGES.forEach((_, i) => {
      setTimeout(() => setProvisionStage(i + 1), 700 * (i + 1));
    });

    setTimeout(() => {
      dispatch({
        type: 'BOOTSTRAP',
        organisation: {
          legalName: legalName.trim(),
          displayName: displayName.trim() || legalName.trim().split(' ')[0],
          email: email.trim(),
          country,
          entityType,
        },
      });
      navigate('/console');
    }, 700 * (PROVISION_STAGES.length + 1));
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center">
              <span className="text-white font-bold text-[13px]">π</span>
            </div>
            <div>
              <div className="text-brand-900 font-bold text-[15px] leading-none">Pi42</div>
              <div className="text-slate-400 text-[10px] tracking-wide uppercase mt-0.5">Console</div>
            </div>
          </Link>
          {step !== 'provisioning' && (
            <Link to="/" className="text-sm text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5">
              <ArrowLeft size={14} /> Back
            </Link>
          )}
        </div>
      </header>

      <div className="flex-1 flex items-start justify-center px-4 py-12">
        <div className="w-full max-w-lg">
          {step !== 'provisioning' && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-4">
                {(['email', 'verify', 'org'] as Step[]).map((s, i) => {
                  const order = ['email', 'verify', 'org'];
                  const current = order.indexOf(step);
                  return (
                    <React.Fragment key={s}>
                      <span
                        className={clsx(
                          'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold',
                          i < current ? 'bg-emerald-100 text-emerald-700'
                            : i === current ? 'bg-brand-900 text-white'
                            : 'bg-slate-200 text-slate-400',
                        )}
                      >
                        {i < current ? <CheckCircle2 size={13} /> : i + 1}
                      </span>
                      {i < 2 && <div className="flex-1 h-px bg-slate-200" />}
                    </React.Fragment>
                  );
                })}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {step === 'email' && 'Start in sandbox today'}
                {step === 'verify' && 'Check your inbox'}
                {step === 'org' && 'Tell us who you are'}
              </h1>
              <p className="text-sm text-slate-500 mt-1.5">
                {step === 'email' && 'Sandbox keys and a fully seeded Console in under five minutes. KYB runs in the background — your engineers never wait on legal.'}
                {step === 'verify' && `We sent a six-digit code to ${email}.`}
                {step === 'org' && 'Just enough to create your organisation. The full KYB file comes later, and you can fill it in over several days.'}
              </p>
            </div>
          )}

          <Card>
            {step === 'email' && (
              <div className="space-y-4">
                <Field label="Work email" required error={errors.email}>
                  <Input
                    autoFocus
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendCode()}
                    placeholder="you@yourcompany.com"
                    invalid={!!errors.email}
                  />
                </Field>
                <Button onClick={sendCode} className="w-full">
                  <Mail size={15} /> Send verification code
                </Button>
                <p className="text-[11px] text-slate-400 text-center">
                  By continuing you agree to Pi42's terms of service and privacy policy.
                </p>
              </div>
            )}

            {step === 'verify' && (
              <div className="space-y-4">
                <Field label="Six-digit code" required error={errors.code} hint="Any six digits work in this demo.">
                  <Input
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    onKeyDown={(e) => e.key === 'Enter' && verify()}
                    placeholder="000000"
                    inputMode="numeric"
                    className="!text-center !text-lg !tracking-[0.4em] font-mono"
                    invalid={!!errors.code}
                  />
                </Field>
                <Button onClick={verify} className="w-full">
                  Verify <ArrowRight size={15} />
                </Button>
                <button
                  onClick={() => setStep('email')}
                  className="w-full text-xs text-slate-500 hover:text-slate-800"
                >
                  Use a different email
                </button>
              </div>
            )}

            {step === 'org' && (
              <div className="space-y-4">
                <Field label="Legal entity name" required error={errors.legalName}>
                  <Input
                    autoFocus
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="e.g. Northbeam Financial Services Inc."
                    invalid={!!errors.legalName}
                  />
                </Field>
                <Field label="Trading name" hint="What we show inside the Console. Defaults to your legal name.">
                  <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Northbeam" />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Country of incorporation" required>
                    <Select value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="US">United States</option>
                      <option value="AE">United Arab Emirates</option>
                      <option value="GB">United Kingdom</option>
                      <option value="SG">Singapore</option>
                    </Select>
                  </Field>
                  <Field label="Entity type" required>
                    <Select value={entityType} onChange={(e) => setEntityType(e.target.value)}>
                      <option>Licensed Money Services Business</option>
                      <option>Payment institution</option>
                      <option>Fintech / neobank</option>
                      <option>Payroll provider</option>
                      <option>Marketplace</option>
                    </Select>
                  </Field>
                </div>
                <Button onClick={createOrg} className="w-full">
                  Create organisation <ArrowRight size={15} />
                </Button>
              </div>
            )}

            {step === 'provisioning' && (
              <div className="py-4">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Setting up your sandbox</h2>
                <p className="text-sm text-slate-500 mb-6">This takes a few seconds. Nothing here waits on KYB.</p>

                <ul className="space-y-3">
                  {PROVISION_STAGES.map((s, i) => {
                    const done = provisionStage > i;
                    const active = provisionStage === i;
                    return (
                      <li key={s.label} className="flex items-center gap-3.5">
                        <span
                          className={clsx(
                            'w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors',
                            done ? 'bg-emerald-100 text-emerald-600'
                              : active ? 'bg-brand-100 text-brand-700'
                              : 'bg-slate-100 text-slate-300',
                          )}
                        >
                          {done ? <CheckCircle2 size={17} /> : active ? <Loader2 size={16} className="animate-spin" /> : s.icon}
                        </span>
                        <span
                          className={clsx(
                            'text-sm',
                            done ? 'text-emerald-700 font-medium' : active ? 'text-slate-900 font-medium' : 'text-slate-400',
                          )}
                        >
                          {s.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Card>

          {step !== 'provisioning' && (
            <div className="mt-6 space-y-3">
              <InlineNotice tone="info" title="Two tracks, running in parallel">
                Your sandbox is live the moment you finish here. The KYB file — entity details, licences, UBOs,
                documents — runs in the background with its own progress card on Home, and different people on your
                team can fill different sections on different days.
              </InlineNotice>

              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <ShieldCheck size={13} /> What unlocks production
                </p>
                <ul className="space-y-1.5">
                  <li className="text-xs text-slate-600 flex items-start gap-2">
                    <Clock size={12} className="text-slate-300 mt-0.5 flex-shrink-0" />
                    KYB approved by Pi42 compliance
                  </li>
                  <li className="text-xs text-slate-600 flex items-start gap-2">
                    <Clock size={12} className="text-slate-300 mt-0.5 flex-shrink-0" />
                    At least one successful sandbox payout of each type you intend to use
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
