import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle, Eye, CheckCircle, XCircle, Search, Globe } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, getStatusColor, getStatusLabel, getKYTRiskColor } from '../../utils/helpers';
import { KYTResult, TravelRuleData } from '../../types';
import clsx from 'clsx';

function KYTBadge({ result }: { result: KYTResult }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border', getKYTRiskColor(result.riskLevel))}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {result.riskLevel.toUpperCase()} · {result.riskScore.toFixed(1)}/10
    </span>
  );
}

function KYTDetailPanel({ result, onClose }: { result: KYTResult; onClose: () => void }) {
  const { state } = useApp();
  const txn = state.transactions.find(t => t.id === result.transactionId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h3 className="font-bold text-brand-900 text-lg">Chainalysis KYT Report</h3>
            <p className="text-sm text-slate-500 mt-0.5">ID: {result.chainalysisId}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 text-xl">✕</button>
        </div>
        <div className="p-6 space-y-5">
          <div className="bg-slate-50 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">Risk Score</p>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold text-brand-900">{result.riskScore.toFixed(1)}</span>
                <span className="text-slate-400 text-lg">/10</span>
              </div>
            </div>
            <KYTBadge result={result} />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>0 — Low</span><span>5 — Medium</span><span>10 — Severe</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={clsx('h-full rounded-full', result.riskLevel === 'low' ? 'bg-emerald-500' : result.riskLevel === 'medium' ? 'bg-amber-500' : result.riskLevel === 'high' ? 'bg-orange-500' : 'bg-red-600')}
                style={{ width: `${(result.riskScore / 10) * 100}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Status', value: getStatusLabel(result.status) },
              { label: 'Screened At', value: formatDate(result.screenedAt) },
              { label: 'Transaction ID', value: result.transactionId },
              { label: 'Amount', value: txn ? `${txn.cryptoAmount} ${txn.cryptoToken}` : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-0.5">{label}</p>
                <p className="text-sm font-semibold text-brand-900 truncate">{value}</p>
              </div>
            ))}
          </div>
          {result.alerts.length > 0 ? result.alerts.map((a, i) => (
            <div key={i} className="flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertTriangle size={16} className="text-red-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">{a.category.replace(/_/g, ' ').toUpperCase()}</p>
                <p className="text-xs text-red-600">{a.description} · Exposure: {a.exposure}%</p>
              </div>
            </div>
          )) : (
            <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
              <CheckCircle size={20} className="text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-emerald-800">No Risk Alerts</p>
                <p className="text-xs text-emerald-600">All exposure categories within acceptable limits</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TravelRulePanel({ data, onClose }: { data: TravelRuleData; onClose: () => void }) {
  const { state } = useApp();
  const txn = state.transactions.find(t => t.id === data.transactionId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h3 className="font-bold text-brand-900 text-lg">Notabene Travel Rule</h3>
            <p className="text-sm text-slate-500 mt-0.5">ID: {data.notabeneId}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 text-xl">✕</button>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
            <div>
              <p className="text-xs text-slate-500 mb-1">Status</p>
              <span className={clsx('inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border', getStatusColor(data.status))}>
                {getStatusLabel(data.status)}
              </span>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500 mb-1">Amount (USD)</p>
              <p className="text-xl font-bold text-brand-900">${data.amountUSD.toFixed(2)}</p>
              <p className="text-xs text-slate-400">Threshold: ${data.threshold}</p>
            </div>
          </div>
          <div className={clsx('flex items-center gap-3 p-3 rounded-xl border', data.required ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-200')}>
            {data.required ? <CheckCircle size={16} className="text-blue-600" /> : <XCircle size={16} className="text-slate-400" />}
            <p className="text-sm font-medium text-slate-700">
              {data.required ? `Travel Rule required (amount exceeds $${data.threshold} threshold)` : `Not required (below $${data.threshold} threshold)`}
            </p>
          </div>
          {data.ivms101 && (
            <div>
              <p className="text-sm font-semibold text-brand-900 mb-3">IVMS101 Data</p>
              <div className="space-y-2">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Originator (VASP)</p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-slate-500">Name: </span><span className="font-medium">{data.ivms101.originatorName}</span></div>
                    <div><span className="text-slate-500">Country: </span><span className="font-medium">{data.ivms101.originatorCountry}</span></div>
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Beneficiary</p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-slate-500">Name: </span><span className="font-medium">{data.ivms101.beneficiaryName}</span></div>
                    <div><span className="text-slate-500">Country: </span><span className="font-medium">{data.ivms101.beneficiaryCountry}</span></div>
                  </div>
                </div>
              </div>
            </div>
          )}
          {data.counterpartyVASP && (
            <div>
              <p className="text-sm font-semibold text-brand-900 mb-2">Counterparty VASP</p>
              <div className="p-3 border border-slate-200 rounded-xl space-y-1">
                <div className="flex items-center gap-2">
                  <Globe size={14} className="text-slate-400" />
                  <span className="text-sm font-semibold">{data.counterpartyVASP.name}</span>
                </div>
                <p className="text-xs text-slate-500 font-mono">{data.counterpartyVASP.did}</p>
                <p className="text-xs text-slate-500">Jurisdiction: {data.counterpartyVASP.jurisdiction}</p>
              </div>
            </div>
          )}
          {data.sentAt && <p className="text-xs text-slate-400 text-center">Sent at {formatDate(data.sentAt)}</p>}
        </div>
      </div>
    </div>
  );
}

export default function Compliance() {
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState<'kyt' | 'travel_rule'>('kyt');
  const [selectedKYT, setSelectedKYT] = useState<KYTResult | null>(null);
  const [selectedTR, setSelectedTR] = useState<TravelRuleData | null>(null);
  const [search, setSearch] = useState('');

  const kytResults = state.kytResults || [];
  const travelRuleData = state.travelRuleData || [];

  const filteredKYT = kytResults.filter(k => {
    const txn = state.transactions.find(t => t.id === k.transactionId);
    return !search || k.transactionId.includes(search) || txn?.customerName.toLowerCase().includes(search.toLowerCase());
  });

  const filteredTR = travelRuleData.filter(t => {
    const txn = state.transactions.find(tx => tx.id === t.transactionId);
    return !search || t.transactionId.includes(search) || txn?.customerName.toLowerCase().includes(search.toLowerCase());
  });

  const kytStats = { total: kytResults.length, passed: kytResults.filter(k => k.status === 'passed').length, flagged: kytResults.filter(k => k.status === 'flagged').length, blocked: kytResults.filter(k => k.status === 'blocked').length };
  const trStats = { total: travelRuleData.length, required: travelRuleData.filter(t => t.required).length, compliant: travelRuleData.filter(t => t.status === 'compliant').length, notRequired: travelRuleData.filter(t => t.status === 'not_required').length };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Compliance Center</h1>
        <p className="text-slate-500 text-sm mt-1">Chainalysis KYT screening & Notabene Travel Rule compliance</p>
      </div>

      <div className="flex gap-3 flex-wrap">
        {[{ name: 'Chainalysis KYT', color: 'bg-blue-50 border-blue-200 text-blue-800', dot: 'bg-blue-500' }, { name: 'Notabene', color: 'bg-purple-50 border-purple-200 text-purple-800', dot: 'bg-purple-500' }].map(b => (
          <div key={b.name} className={clsx('flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border', b.color)}>
            <span className={clsx('w-1.5 h-1.5 rounded-full', b.dot)} />{b.name} · Connected
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(activeTab === 'kyt' ? [
          { label: 'Total Screened', value: kytStats.total, color: 'text-brand-900' },
          { label: 'Passed', value: kytStats.passed, color: 'text-emerald-600' },
          { label: 'Flagged', value: kytStats.flagged, color: 'text-amber-600' },
          { label: 'Blocked', value: kytStats.blocked, color: 'text-red-600' },
        ] : [
          { label: 'Total Checked', value: trStats.total, color: 'text-brand-900' },
          { label: 'Rule Required', value: trStats.required, color: 'text-blue-600' },
          { label: 'Compliant', value: trStats.compliant, color: 'text-emerald-600' },
          { label: 'Not Required', value: trStats.notRequired, color: 'text-slate-600' },
        ]).map(s => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-slate-500 mb-1">{s.label}</p>
            <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex border-b border-slate-100 items-center">
          {(['kyt', 'travel_rule'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={clsx('px-5 py-3 text-sm font-semibold border-b-2 transition-colors', activeTab === tab ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-brand-900')}>
              {tab === 'kyt' ? '🔍 Chainalysis KYT' : '✈️ Travel Rule (Notabene)'}
            </button>
          ))}
          <div className="flex-1 flex items-center justify-end px-4">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="input-field pl-8 py-1.5 text-sm w-52" />
            </div>
          </div>
        </div>

        {activeTab === 'kyt' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-100 bg-slate-50">{['Transaction', 'Customer', 'Amount', 'Risk Score', 'Status', 'Screened At', ''].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {filteredKYT.length === 0 ? <tr><td colSpan={7} className="text-center py-12 text-slate-400">No KYT results</td></tr> : filteredKYT.map(result => {
                  const txn = state.transactions.find(t => t.id === result.transactionId);
                  return (
                    <tr key={result.transactionId} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-brand-700">{result.transactionId}</td>
                      <td className="px-4 py-3 font-medium">{txn?.customerName || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{txn ? `${txn.cryptoAmount} ${txn.cryptoToken}` : '—'}</td>
                      <td className="px-4 py-3"><KYTBadge result={result} /></td>
                      <td className="px-4 py-3"><span className={clsx('status-badge', getStatusColor(result.status))}>{getStatusLabel(result.status)}</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(result.screenedAt)}</td>
                      <td className="px-4 py-3"><button onClick={() => setSelectedKYT(result)} className="flex items-center gap-1 text-teal-600 hover:text-teal-800 text-xs font-medium"><Eye size={12} />View</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'travel_rule' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-100 bg-slate-50">{['Transaction', 'Customer', 'Amount (USD)', 'Required', 'Status', 'IVMS101', ''].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {filteredTR.length === 0 ? <tr><td colSpan={7} className="text-center py-12 text-slate-400">No travel rule data</td></tr> : filteredTR.map(tr => {
                  const txn = state.transactions.find(t => t.id === tr.transactionId);
                  return (
                    <tr key={tr.transactionId} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-brand-700">{tr.transactionId}</td>
                      <td className="px-4 py-3 font-medium">{txn?.customerName || '—'}</td>
                      <td className="px-4 py-3 font-semibold">${tr.amountUSD.toFixed(2)}</td>
                      <td className="px-4 py-3">{tr.required ? <span className="text-blue-700 font-semibold text-xs">Yes (&gt;$1000)</span> : <span className="text-slate-400 text-xs">No</span>}</td>
                      <td className="px-4 py-3"><span className={clsx('status-badge', getStatusColor(tr.status))}>{getStatusLabel(tr.status)}</span></td>
                      <td className="px-4 py-3">{tr.ivms101 ? <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">✓ Complete</span> : <span className="text-xs text-slate-400">N/A</span>}</td>
                      <td className="px-4 py-3"><button onClick={() => setSelectedTR(tr)} className="flex items-center gap-1 text-teal-600 hover:text-teal-800 text-xs font-medium"><Eye size={12} />View</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedKYT && <KYTDetailPanel result={selectedKYT} onClose={() => setSelectedKYT(null)} />}
      {selectedTR && <TravelRulePanel data={selectedTR} onClose={() => setSelectedTR(null)} />}
    </div>
  );
}
