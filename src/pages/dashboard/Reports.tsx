import React, { useState } from 'react';
import { FileText, Download, RefreshCw, Plus, CheckCircle2, Clock, X, BarChart2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Report, ReportType, ReportFormat } from '../../types';
import { generateId, formatDate } from '../../utils/helpers';
import clsx from 'clsx';

const REPORT_TYPES: { value: ReportType; label: string; description: string }[] = [
  { value: 'settlement',           label: 'Settlement Report',      description: 'Daily/monthly settlement summaries with INR amounts and exchange rates.' },
  { value: 'firc_bundle',          label: 'FIRC Bundle',             description: 'Foreign Inward Remittance Certificates for completed off-ramp transactions.' },
  { value: 'transaction_summary',  label: 'Transaction Summary',     description: 'Full export of transactions with all fields, statuses, and KYT results.' },
  { value: 'compliance_summary',   label: 'Compliance Summary',      description: 'Chainalysis KYT screening results, Travel Rule status, and risk scores.' },
  { value: 'reconciliation',       label: 'Reconciliation Report',   description: 'Pool wallet balance reconciliation and USDT movement audit trail.' },
];

const FORMAT_OPTIONS: { value: ReportFormat; label: string; icon: string }[] = [
  { value: 'pdf', label: 'PDF', icon: '📄' },
  { value: 'csv', label: 'CSV', icon: '📊' },
  { value: 'xlsx', label: 'Excel', icon: '📋' },
];

function statusIcon(status: Report['status']) {
  if (status === 'ready') return <CheckCircle2 size={14} className="text-emerald-500" />;
  if (status === 'generating') return <RefreshCw size={14} className="text-blue-500 animate-spin" />;
  if (status === 'failed') return <X size={14} className="text-red-500" />;
  return <Clock size={14} className="text-slate-400" />;
}

function statusBadge(status: Report['status']) {
  const map = {
    ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    generating: 'bg-blue-50 text-blue-700 border-blue-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    pending: 'bg-slate-50 text-slate-600 border-slate-200',
  };
  return map[status] || map.pending;
}

export default function Reports() {
  const { state, dispatch } = useApp();
  const reports: Report[] = (state.reports || []).slice().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const [showModal, setShowModal] = useState(false);
  const [reportType, setReportType] = useState<ReportType>('settlement');
  const [format, setFormat] = useState<ReportFormat>('pdf');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().slice(0, 10));
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    setGenerating(true);
    const typeMeta = REPORT_TYPES.find(t => t.value === reportType);
    const newReport: Report = {
      id: generateId('report'),
      merchantId: state.merchant?.id || '',
      type: reportType,
      name: `${typeMeta?.label || reportType} — ${dateFrom} to ${dateTo}`,
      format,
      status: 'generating',
      periodFrom: dateFrom,
      periodTo: dateTo,
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_REPORT', payload: newReport });
    dispatch({
      type: 'ADD_AUDIT_LOG',
      payload: {
        id: generateId('audit'),
        action: 'report_generated',
        actor: state.merchant?.email || 'admin',
        entityType: 'system',
        entityId: newReport.id,
        description: `Generated ${typeMeta?.label || reportType} report (${format.toUpperCase()})`,
        metadata: { type: reportType, format, from: dateFrom, to: dateTo },
        ipAddress: '127.0.0.1',
        timestamp: new Date().toISOString(),
      },
    });

    // Simulate generation
    await new Promise(r => setTimeout(r, 2500));

    const sizeKb = Math.floor(Math.random() * 400) + 50;
    const txCount = Math.floor(Math.random() * 200) + 20;
    dispatch({
      type: 'UPDATE_REPORT',
      payload: {
        ...newReport,
        status: 'ready',
        generatedAt: new Date().toISOString(),
        fileSize: `${sizeKb} KB`,
        transactionCount: txCount,
      },
    });

    setGenerating(false);
    setShowModal(false);
  }

  const readyCount = reports.filter(r => r.status === 'ready').length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Reports</h1>
          <p className="text-slate-500 text-sm mt-1">{reports.length} generated · {readyCount} ready to download</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5">
          <Plus size={14} /> Generate Report
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Reports',  value: reports.length,                                                  color: 'text-brand-900' },
          { label: 'Ready',          value: readyCount,                                                        color: 'text-emerald-600' },
          { label: 'Generating',     value: reports.filter(r => r.status === 'generating').length,            color: 'text-blue-600' },
          { label: 'FIRC Bundles',   value: reports.filter(r => r.type === 'firc_bundle').length,             color: 'text-teal-600' },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <p className="text-xs text-slate-500 mb-1">{s.label}</p>
            <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Report list */}
      {reports.length === 0 ? (
        <div className="card p-12 text-center">
          <BarChart2 size={48} className="text-slate-200 mx-auto mb-4" />
          <p className="text-slate-500 mb-4">No reports generated yet.</p>
          <button onClick={() => setShowModal(true)} className="btn-primary text-sm px-4 py-2">Generate First Report</button>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {['Type', 'Format', 'Date Range', 'Status', 'Size', 'Created', 'Action'].map(h => (
                  <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {reports.map(report => {
                const typeMeta = REPORT_TYPES.find(t => t.value === report.type);
                const fmtMeta = FORMAT_OPTIONS.find(f => f.value === report.format);
                return (
                  <tr key={report.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <FileText size={14} className="text-brand-500" />
                        <div>
                          <div className="font-medium text-brand-900">{typeMeta?.label || report.type}</div>
                          <div className="text-xs text-slate-400 font-mono">{report.id.slice(0, 14)}...</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-medium">
                        {fmtMeta?.icon} {report.format.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {report.periodFrom} → {report.periodTo}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={clsx('text-xs px-2 py-0.5 rounded-full border flex items-center gap-1.5 w-fit', statusBadge(report.status))}>
                        {statusIcon(report.status)}
                        {report.status.charAt(0).toUpperCase() + report.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {report.status === 'ready' && report.fileSize
                        ? `${report.fileSize}${report.transactionCount ? ` · ${report.transactionCount} rows` : ''}`
                        : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {new Date(report.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-5 py-3.5">
                      {report.status === 'ready' ? (
                        <button className="flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 font-semibold">
                          <Download size={12} /> Download
                        </button>
                      ) : report.status === 'generating' ? (
                        <span className="text-xs text-slate-400">Generating...</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Generate Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="font-bold text-brand-900 text-lg">Generate Report</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-5">
              {/* Report Type */}
              <div>
                <label className="block text-sm font-medium text-brand-900 mb-2">Report Type</label>
                <div className="space-y-2">
                  {REPORT_TYPES.map(t => (
                    <label key={t.value} className={clsx(
                      'flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all',
                      reportType === t.value ? 'border-brand-900 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                    )}>
                      <input type="radio" name="rtype" checked={reportType === t.value} onChange={() => setReportType(t.value)} className="mt-0.5" />
                      <div>
                        <div className="text-sm font-semibold text-brand-900">{t.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Date range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">From</label>
                  <input type="date" className="input-field text-sm" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">To</label>
                  <input type="date" className="input-field text-sm" value={dateTo} onChange={e => setDateTo(e.target.value)} />
                </div>
              </div>

              {/* Format */}
              <div>
                <label className="block text-sm font-medium text-brand-900 mb-2">Export Format</label>
                <div className="grid grid-cols-3 gap-2">
                  {FORMAT_OPTIONS.map(f => (
                    <button
                      key={f.value}
                      onClick={() => setFormat(f.value)}
                      className={clsx(
                        'flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all',
                        format === f.value ? 'border-brand-900 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                      )}
                    >
                      <span className="text-xl">{f.icon}</span>
                      <span className="text-xs font-semibold text-brand-900">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowModal(false)} className="flex-1 btn-secondary py-2.5">Cancel</button>
                <button
                  onClick={handleGenerate}
                  disabled={generating}
                  className="flex-1 btn-primary py-2.5 flex items-center justify-center gap-2"
                >
                  {generating ? (
                    <><RefreshCw size={14} className="animate-spin" />Generating...</>
                  ) : (
                    <><FileText size={14} />Generate</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
