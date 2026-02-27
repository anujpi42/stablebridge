import React, { useState } from 'react';
import { Search, ChevronDown, ChevronRight, Shield, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AuditLog, AuditAction } from '../../types';
import clsx from 'clsx';

const ACTION_META: Record<AuditAction, { label: string; color: string; icon: string }> = {
  merchant_onboarded:      { label: 'Merchant Onboarded',     color: 'bg-purple-50 text-purple-700 border-purple-200',   icon: '🏢' },
  kyb_approved:            { label: 'KYB Approved',           color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '✅' },
  customer_created:        { label: 'Customer Created',       color: 'bg-blue-50 text-blue-700 border-blue-200',         icon: '👤' },
  kyc_initiated:           { label: 'KYC Initiated',          color: 'bg-brand-50 text-brand-700 border-brand-200',       icon: '📋' },
  kyc_approved:            { label: 'KYC Approved',           color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '✅' },
  kyc_declined:            { label: 'KYC Declined',           color: 'bg-red-50 text-red-700 border-red-200',             icon: '❌' },
  transaction_created:     { label: 'Transaction Created',    color: 'bg-brand-50 text-brand-700 border-brand-200',       icon: '💸' },
  transaction_completed:   { label: 'Transaction Completed',  color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '✅' },
  transaction_failed:      { label: 'Transaction Failed',     color: 'bg-red-50 text-red-700 border-red-200',             icon: '❌' },
  kyt_screened:            { label: 'KYT Screened',           color: 'bg-teal-50 text-teal-700 border-teal-200',          icon: '🛡️' },
  kyt_flagged:             { label: 'KYT Flagged',            color: 'bg-amber-50 text-amber-700 border-amber-200',       icon: '⚠️' },
  kyt_blocked:             { label: 'KYT Blocked',            color: 'bg-red-50 text-red-700 border-red-200',             icon: '🚫' },
  travel_rule_sent:        { label: 'Travel Rule Sent',       color: 'bg-blue-50 text-blue-700 border-blue-200',         icon: '📨' },
  travel_rule_compliant:   { label: 'Travel Rule Compliant',  color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '🌐' },
  api_key_rotated:         { label: 'API Key Rotated',        color: 'bg-amber-50 text-amber-700 border-amber-200',       icon: '🔑' },
  webhook_configured:      { label: 'Webhook Configured',     color: 'bg-blue-50 text-blue-700 border-blue-200',         icon: '🔗' },
  team_member_added:       { label: 'Member Added',           color: 'bg-purple-50 text-purple-700 border-purple-200',   icon: '👋' },
  team_member_removed:     { label: 'Member Removed',         color: 'bg-red-50 text-red-700 border-red-200',             icon: '🚫' },
  pool_topup_requested:    { label: 'Pool Top-Up Requested',  color: 'bg-teal-50 text-teal-700 border-teal-200',          icon: '💰' },
  pool_topup_completed:    { label: 'Pool Top-Up Completed',  color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '💰' },
  bulk_payment_created:    { label: 'Bulk Payment Created',   color: 'bg-brand-50 text-brand-700 border-brand-200',       icon: '📋' },
  bulk_payment_completed:  { label: 'Bulk Payment Completed', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '📋' },
  report_generated:        { label: 'Report Generated',       color: 'bg-slate-50 text-slate-700 border-slate-200',       icon: '📊' },
  wallet_generated:        { label: 'Wallet Generated',       color: 'bg-purple-50 text-purple-700 border-purple-200',   icon: '👛' },
  beneficiary_created:     { label: 'Beneficiary Created',    color: 'bg-teal-50 text-teal-700 border-teal-200',          icon: '🏦' },
};

const ENTITY_COLORS: Record<string, string> = {
  merchant:     'bg-purple-100 text-purple-700',
  customer:     'bg-blue-100 text-blue-700',
  transaction:  'bg-brand-100 text-brand-700',
  team:         'bg-amber-100 text-amber-700',
  wallet:       'bg-teal-100 text-teal-700',
  compliance:   'bg-emerald-100 text-emerald-700',
  system:       'bg-slate-100 text-slate-600',
};

function LogRow({ log }: { log: AuditLog }) {
  const [expanded, setExpanded] = useState(false);
  const meta = ACTION_META[log.action] ?? { label: log.action.replace(/_/g, ' '), color: 'bg-slate-50 text-slate-700 border-slate-200', icon: '📌' };
  const entColor = ENTITY_COLORS[log.entityType] ?? 'bg-slate-100 text-slate-600';
  const hasMeta = log.metadata && Object.keys(log.metadata).length > 0;

  return (
    <>
      <tr
        className={clsx('hover:bg-slate-50/60 transition-colors', hasMeta && 'cursor-pointer')}
        onClick={() => hasMeta && setExpanded(e => !e)}
      >
        <td className="px-5 py-3 text-xs text-slate-400 whitespace-nowrap">
          {new Date(log.timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </td>
        <td className="px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-base leading-none">{meta.icon}</span>
            <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium', meta.color)}>{meta.label}</span>
          </div>
        </td>
        <td className="px-5 py-3">
          <div className="font-medium text-brand-900 text-sm">{log.actor}</div>
        </td>
        <td className="px-5 py-3">
          <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium capitalize', entColor)}>
            {log.entityType}
          </span>
          <div className="text-xs font-mono text-slate-400 mt-0.5">{log.entityId.slice(0, 16)}…</div>
        </td>
        <td className="px-5 py-3 text-sm text-slate-600 max-w-xs truncate">{log.description}</td>
        <td className="px-5 py-3">
          {log.ipAddress && <div className="text-xs font-mono text-slate-400">{log.ipAddress}</div>}
        </td>
        <td className="px-5 py-3 text-right">
          {hasMeta && (
            expanded
              ? <ChevronDown size={14} className="text-slate-400 ml-auto" />
              : <ChevronRight size={14} className="text-slate-400 ml-auto" />
          )}
        </td>
      </tr>
      {expanded && hasMeta && (
        <tr className="bg-slate-50">
          <td colSpan={7} className="px-5 py-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Metadata</p>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(log.metadata).map(([k, v]) => (
                  <div key={k} className="text-xs">
                    <span className="text-slate-400">{k.replace(/_/g, ' ')}: </span>
                    <span className="font-mono font-medium text-slate-700">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

const ALL_ACTIONS = Object.keys(ACTION_META) as AuditAction[];

export default function AuditLogs() {
  const { state } = useApp();
  const logs: AuditLog[] = (state.auditLogs || []).slice().sort((a, b) =>
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');

  const entityTypes = [...new Set(logs.map(l => l.entityType))];

  const filtered = logs.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = !q || l.description.toLowerCase().includes(q)
      || l.actor.toLowerCase().includes(q)
      || l.entityId.toLowerCase().includes(q);
    const matchAction = actionFilter === 'all' || l.action === actionFilter;
    const matchEntity = entityFilter === 'all' || l.entityType === entityFilter;
    return matchSearch && matchAction && matchEntity;
  });

  const actionCounts = ALL_ACTIONS.reduce((acc, a) => {
    acc[a] = logs.filter(l => l.action === a).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Audit Logs</h1>
          <p className="text-slate-500 text-sm mt-1">{logs.length} events recorded · immutable compliance trail</p>
        </div>
        <button className="btn-secondary text-sm px-3 py-2 flex items-center gap-1.5">
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Events',    value: logs.length,                                                color: 'text-brand-900' },
          { label: 'KYT Flags',       value: logs.filter(l => l.action === 'kyt_flagged').length,       color: 'text-amber-600' },
          { label: 'Transactions',    value: logs.filter(l => l.action === 'transaction_created').length, color: 'text-blue-600' },
          { label: 'KYC Events',      value: logs.filter(l => l.action.startsWith('kyc_')).length,      color: 'text-purple-600' },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-slate-500 mb-1">{s.label}</p>
            <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input-field pl-9 w-64 text-sm"
            placeholder="Search logs…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field text-sm w-52"
          value={actionFilter}
          onChange={e => setActionFilter(e.target.value)}
        >
          <option value="all">All Actions</option>
          {ALL_ACTIONS.filter(a => actionCounts[a] > 0).map(a => (
            <option key={a} value={a}>{ACTION_META[a].label} ({actionCounts[a]})</option>
          ))}
        </select>
        <select
          className="input-field text-sm w-44"
          value={entityFilter}
          onChange={e => setEntityFilter(e.target.value)}
        >
          <option value="all">All Entities</option>
          {entityTypes.map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <div className="flex items-center gap-2 text-xs text-slate-500 ml-auto">
          <Shield size={12} className="text-teal-500" />
          Tamper-proof · stored on-chain
        </div>
      </div>

      {/* Logs table */}
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {['Timestamp', 'Action', 'Actor', 'Entity', 'Description', 'IP', ''].map(h => (
                <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                  {search || actionFilter !== 'all' || entityFilter !== 'all'
                    ? 'No logs match your filters.'
                    : 'No audit logs yet. Activity will appear here as you use the platform.'}
                </td>
              </tr>
            ) : filtered.map(log => <LogRow key={log.id} log={log} />)}
          </tbody>
        </table>
      </div>

      {filtered.length > 0 && (
        <p className="text-xs text-slate-400 text-center">
          Showing {filtered.length} of {logs.length} events
        </p>
      )}
    </div>
  );
}
