import React from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp, ArrowRightLeft, Users, CheckCircle2,
  ArrowUpRight, Plus, Zap, Shield, Activity, Wallet,
  AlertTriangle, ShieldCheck
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatDateShort, getStatusColor, getStatusLabel, getDayVolume } from '../../utils/helpers';
import clsx from 'clsx';

function IntegrationDot({ connected }: { connected: boolean }) {
  return (
    <span className={clsx('w-2 h-2 rounded-full flex-shrink-0', connected ? 'bg-emerald-500' : 'bg-slate-300')} />
  );
}

export default function Overview() {
  const { state } = useApp();
  const { merchant, customers, transactions, kytResults, travelRuleData, wallets, bulkJobs, integrationStatuses } = state;

  const completedTxns = transactions.filter(t => t.status === 'COMPLETED');
  const activeTxns = transactions.filter(t => !['COMPLETED', 'PAYOUT_FAILED', 'KYC_REQUIRED', 'REFUND_COMPLETED', 'KYT_BLOCKED', 'TRAVEL_RULE_BLOCKED'].includes(t.status));
  const totalVolume = completedTxns.reduce((sum, t) => sum + t.cryptoAmount, 0);
  const totalINR = completedTxns.reduce((sum, t) => sum + t.netAmount, 0);
  const approvedCustomers = customers.filter(c => c.kycStatus === 'approved').length;
  const successRate = transactions.length > 0
    ? Math.round((completedTxns.length / transactions.length) * 100)
    : 0;

  const dayVol = getDayVolume(transactions);
  const chartData = Object.entries(dayVol).map(([date, volume]) => ({ date, volume }));
  const recentTxns = [...transactions].slice(0, 5);

  // Compliance metrics
  const kytFlagged = (kytResults || []).filter(k => k.requiresReview).length;
  const kytCleared = (kytResults || []).filter(k => !k.requiresReview).length;
  const kytHigh = (kytResults || []).filter(k => k.riskLevel === 'high' || k.riskLevel === 'severe').length;
  const travelRuleCompliant = (travelRuleData || []).filter(t => t.status === 'compliant').length;
  const travelRulePending = (travelRuleData || []).filter(t => t.status === 'pending').length;
  const poolWallet = wallets?.find(w => w.type === 'merchant_pool');
  const bulkCompleted = (bulkJobs || []).filter(j => j.status === 'completed').length;

  // Integration status
  const integrations = integrationStatuses || [];
  const getIntegration = (provider: string) => integrations.find(i => i.provider === provider);

  const stats = [
    {
      label: 'Total Volume (USDT)',
      value: `${totalVolume.toLocaleString()} USDT`,
      sub: `≈ ${formatCurrency(totalVolume * 83.5)}`,
      icon: <TrendingUp className="text-teal-600" size={20} />,
      bg: 'bg-teal-50',
      change: '+12.4%',
      up: true,
    },
    {
      label: 'Total Transactions',
      value: transactions.length.toString(),
      sub: `${activeTxns.length} in progress`,
      icon: <ArrowRightLeft className="text-blue-600" size={20} />,
      bg: 'bg-blue-50',
      change: `${completedTxns.length} completed`,
      up: true,
    },
    {
      label: 'Active Customers',
      value: approvedCustomers.toString(),
      sub: `${customers.length} total registered`,
      icon: <Users className="text-purple-600" size={20} />,
      bg: 'bg-purple-50',
      change: `${customers.length - approvedCustomers} pending KYC`,
      up: false,
    },
    {
      label: 'Success Rate',
      value: `${successRate}%`,
      sub: 'Transaction completion',
      icon: <CheckCircle2 className="text-emerald-600" size={20} />,
      bg: 'bg-emerald-50',
      change: 'Last 7 days',
      up: true,
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Welcome */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {merchant?.companyName?.split(' ')[0]} 👋
          </h1>
          <p className="text-slate-500 text-sm mt-1">Here's what's happening with your StableBridge account today.</p>
        </div>
        <Link to="/dashboard/transactions" className="btn-primary text-sm py-2 px-4 flex items-center gap-2">
          <Plus size={15} /> New Transaction
        </Link>
      </div>

      {/* Pool Balance Alert */}
      {merchant && merchant.poolBalance < 1000 && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
              <Zap className="text-amber-600" size={16} />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-800">Pool balance is running low</p>
              <p className="text-xs text-amber-600">Current: {merchant.poolBalance.toFixed(2)} USDT. Top up to continue processing.</p>
            </div>
          </div>
          <Link to="/dashboard/wallets" className="text-sm font-semibold text-amber-700 bg-amber-100 hover:bg-amber-200 px-4 py-1.5 rounded-lg transition-colors">
            Top Up Pool
          </Link>
        </div>
      )}

      {/* KYT alert */}
      {kytFlagged > 0 && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="text-red-600" size={18} />
            <div>
              <p className="text-sm font-semibold text-red-800">{kytFlagged} transaction{kytFlagged > 1 ? 's' : ''} require compliance review</p>
              <p className="text-xs text-red-600">Chainalysis KYT has flagged transactions with elevated risk scores.</p>
            </div>
          </div>
          <Link to="/dashboard/compliance" className="text-sm font-semibold text-red-700 bg-red-100 hover:bg-red-200 px-4 py-1.5 rounded-lg transition-colors">
            Review Now
          </Link>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map(stat => (
          <div key={stat.label} className="bg-white rounded-xl border border-slate-100 shadow-card p-5">
            <div className="flex items-start justify-between mb-3">
              <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center', stat.bg)}>
                {stat.icon}
              </div>
              <span className={clsx('text-xs font-semibold flex items-center gap-0.5', stat.up ? 'text-emerald-600' : 'text-slate-500')}>
                {stat.up && <ArrowUpRight size={12} />}
                {stat.change}
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mb-0.5">{stat.value}</div>
            <div className="text-xs text-slate-500">{stat.label}</div>
            <div className="text-xs text-slate-400 mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Chart + Pool balance */}
      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-card p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900">Off-Ramp Volume</h3>
              <p className="text-xs text-slate-500 mt-0.5">Last 7 days · USDT</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0D9488" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#1E3A5F', border: 'none', borderRadius: '8px', color: '#fff', fontSize: 12 }}
                formatter={(v: number) => [`${v.toFixed(0)} USDT`, 'Volume']}
              />
              <Area type="monotone" dataKey="volume" stroke="#0D9488" strokeWidth={2.5} fill="url(#volumeGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-4">
          <div className="bg-brand-900 rounded-xl p-5 text-white">
            <div className="text-xs text-white/50 mb-1">Pool Wallet Balance</div>
            <div className="text-3xl font-bold text-teal-400 mb-1">
              {merchant?.poolBalance?.toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
            </div>
            <div className="text-xs text-white/40">≈ {formatCurrency((merchant?.poolBalance || 0) * 83.5)}</div>
            <div className="mt-4 border-t border-white/10 pt-4 grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-white/40">Daily Limit</div>
                <div className="text-sm font-semibold text-white mt-0.5">2,500 USDT</div>
              </div>
              <div>
                <div className="text-xs text-white/40">Lifetime Limit</div>
                <div className="text-sm font-semibold text-white mt-0.5">12,500 USDT</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-100 shadow-card p-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3">Quick Stats</h4>
            <div className="space-y-3">
              {[
                { label: 'Avg Settlement', value: '< 30s', color: 'text-teal-600' },
                { label: 'Total INR Settled', value: formatCurrency(totalINR), color: 'text-brand-900' },
                { label: 'Exchange Rate', value: '₹83.50/USDT', color: 'text-slate-700' },
                { label: 'KYC Approved', value: `${approvedCustomers}/${customers.length}`, color: 'text-emerald-600' },
                { label: 'Bulk Jobs Done', value: `${bulkCompleted}`, color: 'text-blue-600' },
              ].map(item => (
                <div key={item.label} className="flex justify-between text-sm">
                  <span className="text-slate-500">{item.label}</span>
                  <span className={clsx('font-semibold', item.color)}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Compliance & Integration Status */}
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        {/* Compliance cards */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck size={16} className="text-teal-600" /> Compliance Overview
            </h3>
            <Link to="/dashboard/compliance" className="text-xs text-brand-700 hover:text-brand-900 font-medium">
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-emerald-600">{kytCleared}</p>
              <p className="text-xs text-emerald-700 mt-0.5">KYT Cleared</p>
            </div>
            <div className={clsx('border rounded-xl p-3 text-center', kytFlagged > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100')}>
              <p className={clsx('text-2xl font-bold', kytFlagged > 0 ? 'text-red-600' : 'text-slate-400')}>{kytFlagged}</p>
              <p className={clsx('text-xs mt-0.5', kytFlagged > 0 ? 'text-red-700' : 'text-slate-400')}>KYT Flagged</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-blue-600">{travelRuleCompliant}</p>
              <p className="text-xs text-blue-700 mt-0.5">Travel Rule ✓</p>
            </div>
            <div className={clsx('border rounded-xl p-3 text-center', travelRulePending > 0 ? 'bg-amber-50 border-amber-100' : 'bg-slate-50 border-slate-100')}>
              <p className={clsx('text-2xl font-bold', travelRulePending > 0 ? 'text-amber-600' : 'text-slate-400')}>{travelRulePending}</p>
              <p className={clsx('text-xs mt-0.5', travelRulePending > 0 ? 'text-amber-700' : 'text-slate-400')}>Travel Rule Pending</p>
            </div>
          </div>
        </div>

        {/* Integration status */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Activity size={16} className="text-brand-700" /> Integration Status
            </h3>
            <Link to="/dashboard/settings" className="text-xs text-brand-700 hover:text-brand-900 font-medium">
              Settings →
            </Link>
          </div>
          <div className="space-y-3">
            {[
              { provider: 'hyperverge', label: 'Hyperverge KYC', icon: '🪪' },
              { provider: 'liminal', label: 'Liminal Custody', icon: '🔐' },
              { provider: 'chainalysis', label: 'Chainalysis KYT', icon: '🔍' },
              { provider: 'notabene', label: 'Notabene Travel Rule', icon: '🌐' },
            ].map(item => {
              const intg = getIntegration(item.provider as any);
              const connected = intg?.status === 'connected';
              return (
                <div key={item.provider} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">{item.icon}</span>
                    <span className="text-sm font-medium text-slate-700">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IntegrationDot connected={connected} />
                    <span className={clsx('text-xs font-medium', connected ? 'text-emerald-600' : 'text-slate-400')}>
                      {connected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Recent Transactions</h3>
          <Link to="/dashboard/transactions" className="text-sm text-brand-700 hover:text-brand-900 font-medium flex items-center gap-1">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="divide-y divide-slate-50">
          {recentTxns.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">No transactions yet.</div>
          ) : (
            recentTxns.map(txn => (
              <div key={txn.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center">
                    <ArrowRightLeft size={15} className="text-slate-600" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">{txn.customerName}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {txn.cryptoAmount} {txn.cryptoToken} · {txn.cryptoNetwork} · {formatDateShort(txn.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {txn.kytResult && (
                    <span className={clsx('text-xs px-1.5 py-0.5 rounded font-mono font-medium',
                      txn.kytResult.riskLevel === 'low' ? 'bg-emerald-50 text-emerald-600' :
                      txn.kytResult.riskLevel === 'medium' ? 'bg-amber-50 text-amber-600' :
                      'bg-red-50 text-red-600'
                    )}>
                      KYT {txn.kytResult.riskScore.toFixed(1)}
                    </span>
                  )}
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900">{formatCurrency(txn.netAmount)}</div>
                    <div className="text-xs text-slate-400">via {txn.type === 'pool_sell' ? 'Pool' : 'Direct'}</div>
                  </div>
                  <span className={clsx('status-badge border text-xs', getStatusColor(txn.status))}>
                    {getStatusLabel(txn.status)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
