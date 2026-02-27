import React, { useState } from 'react';
import {
  Key, Webhook, Copy, CheckCircle2, RefreshCw, Eye, EyeOff,
  Shield, AlertTriangle, Globe, Save, Zap, Bell, Activity,
  ChevronRight, ExternalLink, X, Check
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { generateApiKey, generateSecret, maskApiKey, formatDate } from '../../utils/helpers';
import { IntegrationProvider } from '../../types';
import clsx from 'clsx';

const INTEGRATION_META: Record<IntegrationProvider, { label: string; icon: string; description: string; docs: string }> = {
  hyperverge: { label: 'Hyperverge KYC', icon: '🪪', description: 'Document verification, liveness detection, face match for customer onboarding.', docs: 'https://docs.hyperverge.co' },
  liminal: { label: 'Liminal Custody', icon: '🔐', description: 'MPC multi-signature wallet infrastructure and USDT/USDC custody solution.', docs: 'https://www.liminalcustody.com/docs' },
  chainalysis: { label: 'Chainalysis KYT', icon: '🔍', description: 'Transaction risk scoring, exposure analysis, and alert management.', docs: 'https://docs.chainalysis.com' },
  notabene: { label: 'Notabene Travel Rule', icon: '🌐', description: 'FATF Travel Rule compliance for VASP-to-VASP transfers above $1,000.', docs: 'https://docs.notabene.id' },
};

const NOTIFICATION_LABELS: Record<string, string> = {
  transactionCompleted: 'Transaction completed',
  transactionFailed: 'Transaction failed',
  kytAlert: 'KYT risk alert',
  travelRuleUpdate: 'Travel Rule status update',
  kycStatusChange: 'KYC status change',
  poolBalanceLow: 'Pool balance low',
  bulkJobComplete: 'Bulk job complete',
  webhookFailure: 'Webhook delivery failure',
};

export default function Settings() {
  const { state, dispatch } = useApp();
  const merchant = state.merchant!;
  const integrations = state.integrationStatuses || [];
  const webhookDeliveries = (state.webhookDeliveries || []).slice().sort(
    (a, b) => new Date(b.lastAttemptAt).getTime() - new Date(a.lastAttemptAt).getTime()
  );
  const notifPrefs = state.notificationPrefs || {};

  const [activeTab, setActiveTab] = useState<'api' | 'integrations' | 'webhooks' | 'notifications' | 'plan'>('api');
  const [copied, setCopied] = useState<string | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(merchant.webhookUrl);
  const [webhookSaved, setWebhookSaved] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [showRotateConfirm, setShowRotateConfirm] = useState(false);

  function copy(text: string, id: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  async function rotateKey() {
    setRotatingKey(true);
    setShowRotateConfirm(false);
    await new Promise(r => setTimeout(r, 1000));
    dispatch({ type: 'UPDATE_MERCHANT', payload: { apiKey: generateApiKey(), clientSecret: generateSecret() } });
    dispatch({
      type: 'ADD_AUDIT_LOG',
      payload: {
        id: `audit_${Date.now()}`,
        action: 'api_key_rotated',
        actor: merchant.email,
        entityType: 'merchant',
        entityId: merchant.id,
        description: 'API keys rotated',
        metadata: {},
        ipAddress: '127.0.0.1',
        timestamp: new Date().toISOString(),
      },
    });
    setRotatingKey(false);
  }

  async function saveWebhook() {
    dispatch({ type: 'UPDATE_MERCHANT', payload: { webhookUrl } });
    dispatch({
      type: 'ADD_AUDIT_LOG',
      payload: {
        id: `audit_${Date.now()}`,
        action: 'webhook_configured',
        actor: merchant.email,
        entityType: 'merchant',
        entityId: merchant.id,
        description: `Webhook URL updated to ${webhookUrl}`,
        metadata: { url: webhookUrl },
        ipAddress: '127.0.0.1',
        timestamp: new Date().toISOString(),
      },
    });
    setWebhookSaved(true);
    await new Promise(r => setTimeout(r, 2000));
    setWebhookSaved(false);
  }

  function toggleNotif(event: string) {
    const updated = (state.notificationPrefs || []).map(p =>
      p.event === event ? { ...p, email: !p.email } : p
    );
    dispatch({ type: 'UPDATE_NOTIFICATION_PREFS', payload: updated });
  }

  const tierFeatures: Record<string, string[]> = {
    starter: ['USDT & USDC off-ramp', 'INR via IMPS/UPI', 'Pool wallet', 'REST API + Postman', '100 req/min rate limit', 'Sandbox environment'],
    growth: ['Everything in Starter', 'Multi-currency (EUR, GBP)', 'Webhook retry + DLQ', 'Advanced analytics', 'Node.js SDK', '1,000 req/min rate limit'],
    enterprise: ['Everything in Growth', 'Custom SLA', 'White-label dashboard', 'Batch payout API', 'Custom rate limits', 'Dedicated support'],
  };

  const tierFees: Record<string, string> = {
    starter: '0.8% per transaction',
    growth: '0.5% per transaction',
    enterprise: '0.3%+ (negotiable)',
  };

  const TABS = [
    { id: 'api' as const, label: 'API & Keys' },
    { id: 'integrations' as const, label: 'Integrations' },
    { id: 'webhooks' as const, label: 'Webhooks' },
    { id: 'notifications' as const, label: 'Notifications' },
    { id: 'plan' as const, label: 'Plan & Limits' },
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & API</h1>
        <p className="text-slate-500 text-sm mt-1">Manage API credentials, integrations, webhooks, and notifications.</p>
      </div>

      {/* Tab nav */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={clsx(
              'px-4 py-2 rounded-lg text-sm font-medium transition-all',
              activeTab === tab.id ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── API & Keys ─── */}
      {activeTab === 'api' && (
        <>
          {/* Account Info */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Shield size={18} className="text-brand-700" /> Account Information
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Company Name', value: merchant.companyName },
                { label: 'Business Email', value: merchant.email },
                { label: 'Phone', value: merchant.phone },
                { label: 'Country', value: merchant.country },
                { label: 'Business Type', value: merchant.businessType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) },
                { label: 'KYB Status', value: 'Approved ✓', color: 'text-emerald-600 font-semibold' },
                { label: 'Current Tier', value: merchant.tier.charAt(0).toUpperCase() + merchant.tier.slice(1), color: 'text-brand-700 font-semibold' },
                { label: 'Platform Fee', value: tierFees[merchant.tier] },
              ].map(item => (
                <div key={item.label} className="text-sm">
                  <span className="text-slate-500">{item.label}</span>
                  <div className={clsx('mt-0.5 font-medium text-slate-800', item.color)}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* API Credentials */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <Key size={18} className="text-brand-700" /> API Credentials
              </h3>
              <button onClick={() => setShowRotateConfirm(true)} className="text-sm text-amber-600 hover:text-amber-800 font-medium flex items-center gap-1.5">
                <RefreshCw size={14} /> Rotate Keys
              </button>
            </div>
            <div className="space-y-4">
              {[
                { label: 'API Key (Client ID)', key: 'apiKey', value: merchant.apiKey, masked: false },
                { label: 'Client Secret', key: 'secret', value: merchant.clientSecret, masked: !showSecret, toggle: true },
                { label: 'Webhook Secret', key: 'wSecret', value: merchant.webhookSecret, masked: true },
              ].map(item => (
                <div key={item.key}>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">{item.label}</label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 font-mono text-sm text-slate-800 overflow-hidden">
                      {item.masked ? maskApiKey(item.value) : item.value}
                    </div>
                    {item.toggle && (
                      <button onClick={() => setShowSecret(s => !s)} className="p-2.5 text-slate-400 hover:text-brand-700 bg-slate-50 border border-slate-200 rounded-lg">
                        {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    )}
                    <button onClick={() => copy(item.value, item.key)} className="p-2.5 text-slate-400 hover:text-brand-700 bg-slate-50 border border-slate-200 rounded-lg">
                      {copied === item.key ? <CheckCircle2 size={15} className="text-emerald-500" /> : <Copy size={15} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 bg-slate-900 rounded-xl p-4">
              <div className="text-xs text-slate-400 mb-2 flex items-center gap-2"><Key size={12} /> HMAC-SHA256 Signature Generation</div>
              <pre className="text-xs text-teal-300 overflow-x-auto leading-relaxed">{`const signature = HMAC_SHA256(
  clientSecret,
  clientId + timestamp + requestBodyHash
);
X-Api-Key: ${merchant.apiKey.slice(0, 20)}...
X-Signature: <computed_signature>
X-Timestamp: <unix_timestamp>`}</pre>
            </div>
            {showRotateConfirm && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-start gap-2 mb-3">
                  <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-800">Rotate API Keys?</p>
                    <p className="text-xs text-amber-700 mt-0.5">Old keys get a 24-hour grace period. Update all integrations before expiry.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowRotateConfirm(false)} className="btn-secondary text-xs py-1.5 px-3">Cancel</button>
                  <button onClick={rotateKey} disabled={rotatingKey} className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700">
                    {rotatingKey ? <><RefreshCw size={12} className="animate-spin" /> Rotating...</> : 'Confirm'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* API Reference */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Globe size={18} className="text-brand-700" /> API Reference
            </h3>
            <div className="grid grid-cols-2 gap-4 mb-4">
              {[
                { env: 'Sandbox', url: 'https://api.sandbox.stablebridge.io', color: 'text-amber-600 bg-amber-50 border-amber-200' },
                { env: 'Production', url: 'https://api.stablebridge.io', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
              ].map(item => (
                <div key={item.env} className={`border rounded-lg p-3 ${item.color}`}>
                  <div className="text-xs font-bold uppercase mb-1">{item.env}</div>
                  <code className="text-xs font-mono">{item.url}</code>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { method: 'POST', path: '/v1/offramp/pool-sell', desc: 'Pool sell' },
                { method: 'GET', path: '/v1/offramp/quote', desc: 'Get quote' },
                { method: 'GET', path: '/v1/offramp/transactions/{id}', desc: 'Txn status' },
                { method: 'POST', path: '/v1/users', desc: 'Create user' },
                { method: 'POST', path: '/v1/users/{id}/kyc/share', desc: 'Share KYC' },
                { method: 'GET', path: '/v1/wallets/pool/balance', desc: 'Pool balance' },
              ].map(endpoint => (
                <div key={endpoint.path} className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <span className={clsx('text-xs font-bold', endpoint.method === 'POST' ? 'text-green-600' : 'text-blue-600')}>{endpoint.method}</span>
                  <code className="text-xs text-slate-700 font-mono leading-tight block mt-0.5">{endpoint.path}</code>
                  <div className="text-xs text-slate-400 mt-0.5">{endpoint.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ─── Integrations ─── */}
      {activeTab === 'integrations' && (
        <div className="space-y-4">
          {(Object.entries(INTEGRATION_META) as [IntegrationProvider, typeof INTEGRATION_META[IntegrationProvider]][]).map(([provider, meta]) => {
            const intg = integrations.find(i => i.provider === provider);
            const connected = intg?.status === 'connected';
            return (
              <div key={provider} className="card">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{meta.icon}</span>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="font-semibold text-slate-900">{meta.label}</h3>
                        <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium',
                          connected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        )}>
                          {connected ? '● Connected' : '○ Disconnected'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500">{meta.description}</p>
                      {intg && connected && (
                        <div className="mt-2 flex gap-4 text-xs text-slate-400">
                          {intg.lastPing && <span>Last ping: {formatDate(intg.lastPing)}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a href={meta.docs} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-brand-700 hover:text-brand-900 flex items-center gap-1">
                      Docs <ExternalLink size={11} />
                    </a>
                    {connected ? (
                      <button className="btn-secondary text-xs py-1.5 px-3">Configure</button>
                    ) : (
                      <button className="btn-primary text-xs py-1.5 px-3">Connect</button>
                    )}
                  </div>
                </div>
                {intg && connected && (
                  <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-3 gap-4">
                    {[
                      { label: 'API Calls Today', value: intg.apiCallsToday?.toLocaleString() ?? '—' },
                      { label: 'Success Rate', value: intg.successRate != null ? `${intg.successRate}%` : '—' },
                      { label: 'Avg Latency', value: intg.latencyMs != null ? `${intg.latencyMs}ms` : '—' },
                    ].map(s => (
                      <div key={s.label}>
                        <p className="text-xs text-slate-400">{s.label}</p>
                        <p className="text-sm font-semibold text-brand-900 mt-0.5">{s.value}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Webhooks ─── */}
      {activeTab === 'webhooks' && (
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Webhook size={18} className="text-brand-700" /> Webhook Configuration
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Webhook Endpoint URL</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Globe size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      className="input-field pl-9"
                      placeholder="https://your-app.com/webhooks/stablebridge"
                      value={webhookUrl}
                      onChange={e => setWebhookUrl(e.target.value)}
                    />
                  </div>
                  <button onClick={saveWebhook} className="btn-primary text-sm py-2 px-4 flex items-center gap-2 min-w-[90px] justify-center">
                    {webhookSaved ? <><CheckCircle2 size={14} /> Saved</> : <><Save size={14} /> Save</>}
                  </button>
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-600 mb-3 uppercase tracking-wide">Webhook Events</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'deposit.completed', 'offramp.created', 'offramp.conversion_done',
                    'offramp.payout_initiated', 'offramp.completed', 'offramp.failed',
                    'kyc.status_changed', 'kyt.flagged', 'travel_rule.updated',
                  ].map(event => (
                    <div key={event} className="flex items-center gap-2 text-xs">
                      <div className="w-1.5 h-1.5 bg-teal-500 rounded-full flex-shrink-0" />
                      <code className="text-slate-600 font-mono">{event}</code>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-slate-900 rounded-xl p-4">
                <div className="text-xs text-slate-400 mb-2">EXAMPLE: offramp.completed payload</div>
                <pre className="text-xs text-green-300 overflow-x-auto leading-relaxed">{`{
  "event": "offramp.completed",
  "timestamp": "2026-02-26T10:30:00Z",
  "partner_id": "${merchant.id.slice(0, 20)}...",
  "data": {
    "txn_id": "txn_xxx",
    "fiat_amount": 83500.00,
    "fiat_currency": "INR",
    "bank_reference_id": "IMPS20260226001",
    "firc_number": "FIRC-2026-XXXXX",
    "status": "COMPLETED"
  }
}`}</pre>
              </div>
            </div>
          </div>

          {/* Webhook delivery logs */}
          <div className="card overflow-hidden p-0">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Recent Deliveries</h3>
            </div>
            {webhookDeliveries.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">No webhook deliveries yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    {['Event', 'Status', 'Response', 'Duration', 'Timestamp', ''].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {webhookDeliveries.slice(0, 10).map(d => (
                    <tr key={d.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3"><code className="text-xs text-slate-700">{d.event}</code></td>
                      <td className="px-5 py-3">
                        <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium',
                          d.status === 'success' ? 'bg-emerald-50 text-emerald-700' :
                          d.status === 'failed' ? 'bg-red-50 text-red-700' :
                          'bg-amber-50 text-amber-700'
                        )}>
                          {d.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={clsx('text-xs font-mono font-medium',
                          d.statusCode && d.statusCode < 300 ? 'text-emerald-600' : 'text-red-600'
                        )}>
                          {d.statusCode ?? '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-400">{d.duration ? `${d.duration}ms` : '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-400">
                        {new Date(d.lastAttemptAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-5 py-3">
                        {d.status === 'failed' && (
                          <button className="text-xs text-brand-700 hover:text-brand-900 font-medium flex items-center gap-1">
                            Retry <RefreshCw size={10} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ─── Notifications ─── */}
      {activeTab === 'notifications' && (
        <div className="card">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Bell size={18} className="text-brand-700" /> Notification Preferences
          </h3>
          <p className="text-sm text-slate-500 mb-5">Choose which events trigger email and in-app notifications.</p>
          <div className="space-y-3">
            {(state.notificationPrefs || []).map(pref => (
              <div key={pref.event} className="flex items-center justify-between py-3 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-800">{pref.label}</p>
                  <p className="text-xs text-slate-400">{pref.category}</p>
                </div>
                <button
                  onClick={() => toggleNotif(pref.event)}
                  className={clsx(
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                    pref.email ? 'bg-teal-500' : 'bg-slate-200'
                  )}
                >
                  <span className={clsx(
                    'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                    pref.email ? 'translate-x-6' : 'translate-x-1'
                  )} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Plan & Limits ─── */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Zap size={18} className="text-brand-700" />
              Current Plan: {merchant.tier.charAt(0).toUpperCase() + merchant.tier.slice(1)}
            </h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Included Features</h4>
                <ul className="space-y-2">
                  {tierFeatures[merchant.tier].map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm text-slate-600">
                      <CheckCircle2 size={14} className="text-emerald-500 flex-shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Transaction Limits</h4>
                {[
                  { label: 'Per Transaction', value: '2,500 USDT' },
                  { label: 'Daily Limit', value: '10,000 USDT' },
                  { label: 'Lifetime Limit', value: '12,500 USDT (Basic KYC)' },
                  { label: 'Platform Fee', value: tierFees[merchant.tier], color: 'text-brand-700' },
                  { label: 'API Rate Limit', value: merchant.tier === 'starter' ? '100 req/min' : '1,000 req/min' },
                ].map(item => (
                  <div key={item.label} className="flex justify-between text-sm py-2 border-b border-slate-50 last:border-0">
                    <span className="text-slate-500">{item.label}</span>
                    <span className={clsx('font-medium text-slate-800', item.color)}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
            {merchant.tier !== 'enterprise' && (
              <div className="mt-5 bg-brand-50 border border-brand-200 rounded-lg p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-brand-900">Upgrade to {merchant.tier === 'starter' ? 'Growth' : 'Enterprise'}</p>
                  <p className="text-xs text-brand-700 mt-0.5">
                    {merchant.tier === 'starter' ? 'Get 0.5% fees, 1,000 req/min, and multi-currency.' : 'Custom pricing, unlimited volume, and dedicated support.'}
                  </p>
                </div>
                <button className="btn-primary text-sm py-2 px-4">Upgrade Plan</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
