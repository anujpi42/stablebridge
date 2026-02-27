import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, XCircle, Clock, ChevronDown, ChevronUp, Plus, Layers } from 'lucide-react';
import { useApp, createBulkJobSimulator } from '../../context/AppContext';
import { formatDate, formatCrypto, generateId } from '../../utils/helpers';
import { BulkPaymentJob, BulkPaymentRow, CryptoToken } from '../../types';
import clsx from 'clsx';

const SAMPLE_ROWS: BulkPaymentRow[] = [
  { rowId: 'r1', beneficiaryName: 'Ananya Krishnan', accountNumber: '1122334455', ifsc: 'HDFC0002345', bankName: 'HDFC Bank', amount: 500, token: 'USDT', status: 'pending' },
  { rowId: 'r2', beneficiaryName: 'Suresh Babu', accountNumber: '5566778899', ifsc: 'SBIN0003456', bankName: 'State Bank of India', amount: 250, token: 'USDT', status: 'pending' },
  { rowId: 'r3', beneficiaryName: 'Meena Iyer', accountNumber: '9900112233', ifsc: 'ICIC0004567', bankName: 'ICICI Bank', amount: 1500, token: 'USDT', status: 'pending' },
  { rowId: 'r4', beneficiaryName: 'Rajesh Kumar', accountNumber: '4455667788', ifsc: 'KKBK0005678', bankName: 'Kotak Mahindra Bank', amount: 750, token: 'USDT', status: 'pending' },
  { rowId: 'r5', beneficiaryName: 'Deepa Nair', accountNumber: '7788990011', ifsc: 'UTIB0006789', bankName: 'Axis Bank', amount: 1000, token: 'USDT', status: 'pending' },
];

function RowStatusIcon({ status }: { status: BulkPaymentRow['status'] }) {
  if (status === 'completed') return <CheckCircle size={14} className="text-emerald-500" />;
  if (status === 'failed') return <XCircle size={14} className="text-red-500" />;
  if (status === 'processing') return <Clock size={14} className="text-blue-500 animate-pulse" />;
  return <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-300" />;
}

function JobCard({ job }: { job: BulkPaymentJob }) {
  const [expanded, setExpanded] = useState(false);
  const pct = job.totalRows ? Math.round((job.processedRows / job.totalRows) * 100) : 0;
  const statusColors: Record<BulkPaymentJob['status'], string> = {
    pending: 'bg-slate-50 text-slate-600 border-slate-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    partial: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  return (
    <div className="card overflow-hidden">
      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-bold text-brand-900">{job.name}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{formatDate(job.createdAt)} · {job.id}</p>
          </div>
          <span className={clsx('status-badge', statusColors[job.status])}>{job.status.charAt(0).toUpperCase() + job.status.slice(1)}</span>
        </div>
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[{ label: 'Total', value: job.totalRows, color: 'text-brand-900' }, { label: 'Processed', value: job.processedRows, color: 'text-blue-600' }, { label: 'Success', value: job.successRows, color: 'text-emerald-600' }, { label: 'Failed', value: job.failedRows, color: 'text-red-600' }].map(s => (
            <div key={s.label} className="text-center">
              <p className={clsx('text-xl font-bold', s.color)}>{s.value}</p>
              <p className="text-xs text-slate-400">{s.label}</p>
            </div>
          ))}
        </div>
        {job.status === 'processing' && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Progress</span><span>{pct}%</span></div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-brand-900">{formatCrypto(job.totalAmount, job.token)}</p>
            <p className="text-xs text-slate-400">Total Amount</p>
          </div>
          <button onClick={() => setExpanded(!expanded)} className="flex items-center gap-1 text-sm text-teal-600 hover:text-teal-800 font-medium">
            {expanded ? <><ChevronUp size={14} />Hide rows</> : <><ChevronDown size={14} />Show rows</>}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="border-t border-slate-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-slate-50">{['', 'Beneficiary', 'Bank', 'IFSC', 'Amount', 'Status'].map(h => <th key={h} className="text-left px-4 py-2 text-xs font-semibold text-slate-500">{h}</th>)}</tr></thead>
            <tbody>
              {job.rows.map(row => (
                <tr key={row.rowId} className="border-t border-slate-50 hover:bg-slate-50">
                  <td className="px-4 py-2"><RowStatusIcon status={row.status} /></td>
                  <td className="px-4 py-2 font-medium text-brand-900">{row.beneficiaryName}</td>
                  <td className="px-4 py-2 text-slate-600 text-xs">{row.bankName} ···{row.accountNumber.slice(-4)}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">{row.ifsc}</td>
                  <td className="px-4 py-2 font-semibold text-brand-900">{formatCrypto(row.amount, row.token)}</td>
                  <td className="px-4 py-2">{row.status === 'failed' && row.error ? <span className="text-red-600 text-xs">{row.error}</span> : <span className={clsx('text-xs', row.status === 'completed' ? 'text-emerald-600' : row.status === 'processing' ? 'text-blue-600' : 'text-slate-400')}>{row.status}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function BulkPayments() {
  const { state, dispatch } = useApp();
  const [showNew, setShowNew] = useState(false);
  const [jobName, setJobName] = useState('');
  const [token, setToken] = useState<CryptoToken>('USDT');
  const [rows, setRows] = useState<BulkPaymentRow[]>(SAMPLE_ROWS);
  const [csvUploaded, setCsvUploaded] = useState(false);

  const jobs = state.bulkJobs || [];
  const totalSuccessRows = jobs.reduce((s, j) => s + j.successRows, 0);
  const totalVolume = jobs.reduce((s, j) => s + j.totalAmount, 0);

  const handleSubmit = () => {
    if (!jobName || rows.length === 0) return;
    const job: BulkPaymentJob = {
      id: generateId('bulk'), merchantId: state.merchant?.id || '', name: jobName,
      status: 'processing', totalRows: rows.length, processedRows: 0, successRows: 0, failedRows: 0,
      totalAmount: rows.reduce((s, r) => s + r.amount, 0), token,
      createdAt: new Date().toISOString(),
      rows: rows.map(r => ({ ...r, status: 'pending' })),
    };
    dispatch({ type: 'ADD_BULK_JOB', payload: job });
    createBulkJobSimulator(dispatch, job);
    setShowNew(false); setJobName(''); setCsvUploaded(false); setRows(SAMPLE_ROWS);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Bulk Payments</h1>
          <p className="text-slate-500 text-sm mt-1">Process multiple payouts in a single batch job</p>
        </div>
        <button onClick={() => setShowNew(true)} className="btn-primary text-sm px-4 py-2"><Plus size={14} className="inline mr-1.5" />New Batch</button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[{ label: 'Total Jobs', value: jobs.length, color: 'text-brand-900' }, { label: 'Successful Payouts', value: totalSuccessRows, color: 'text-emerald-600' }, { label: 'Total Volume', value: formatCrypto(totalVolume, 'USDT'), color: 'text-brand-900' }].map(s => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-slate-500 mb-1">{s.label}</p>
            <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        {jobs.length === 0 ? (
          <div className="card p-12 text-center">
            <Layers size={48} className="text-slate-200 mx-auto mb-4" />
            <p className="text-slate-500">No bulk payment jobs yet</p>
            <button onClick={() => setShowNew(true)} className="btn-primary mt-4 text-sm px-4 py-2">Create First Batch</button>
          </div>
        ) : jobs.map(job => <JobCard key={job.id} job={job} />)}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="font-bold text-brand-900 text-lg">New Bulk Payment Job</h3>
              <button onClick={() => setShowNew(false)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">Job Name</label>
                  <input value={jobName} onChange={e => setJobName(e.target.value)} className="input-field" placeholder="e.g. March Vendor Payouts" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">Token</label>
                  <select value={token} onChange={e => setToken(e.target.value as CryptoToken)} className="input-field">
                    <option value="USDT">USDT</option><option value="USDC">USDC</option>
                  </select>
                </div>
              </div>
              {!csvUploaded ? (
                <div onClick={() => setCsvUploaded(true)} className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:border-teal-400 hover:bg-teal-50 transition-colors">
                  <Upload size={32} className="text-slate-300 mx-auto mb-3" />
                  <p className="font-semibold text-slate-700">Upload CSV file</p>
                  <p className="text-sm text-slate-400 mt-1">Click to simulate uploading</p>
                  <p className="text-xs text-slate-300 mt-2">Columns: beneficiary_name, account_number, ifsc, bank_name, amount</p>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-3 text-emerald-700">
                    <FileText size={16} /><span className="text-sm font-semibold">bulk_payouts.csv — {rows.length} rows loaded</span><CheckCircle size={16} className="text-emerald-500" />
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead><tr className="bg-slate-50 border-b">{['#', 'Beneficiary', 'IFSC', 'Amount'].map(h => <th key={h} className="text-left px-3 py-2 text-xs font-semibold text-slate-500">{h}</th>)}</tr></thead>
                      <tbody>{rows.map((r, i) => <tr key={r.rowId} className="border-b border-slate-50"><td className="px-3 py-2 text-slate-400 text-xs">{i + 1}</td><td className="px-3 py-2 font-medium">{r.beneficiaryName}</td><td className="px-3 py-2 font-mono text-xs text-slate-500">{r.ifsc}</td><td className="px-3 py-2 font-semibold">{r.amount} {r.token}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
                    <span>Total: <strong className="text-brand-900">{formatCrypto(rows.reduce((s, r) => s + r.amount, 0), token)}</strong></span>
                    <span>{rows.length} recipients</span>
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowNew(false)} className="flex-1 btn-secondary py-2.5">Cancel</button>
                <button onClick={handleSubmit} disabled={!jobName || !csvUploaded} className="flex-1 btn-primary py-2.5 disabled:opacity-50">Process {rows.length} Payouts</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
