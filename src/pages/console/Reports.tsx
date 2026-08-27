import React from 'react';
import clsx from 'clsx';
import {
  AlertTriangle, CalendarClock, CheckCircle2, Download, FileText, Loader2, Mail,
  Plus, Trash2, XCircle,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, EmptyState, ErrorState, Field, InlineNotice, Input, Modal,
  PageHeader, SectionHeader, Select, Tabs, Tag, Toggle,
} from '../../components/ui';
import { CORRIDORS, type Corridor, type Report, type ReportFormat, type ReportType } from '../../types';
import { formatDateTime, relativeTime } from '../../lib/time';
import { id as makeId, supportRef } from '../../lib/ids';

const REPORT_TYPES: { id: ReportType; label: string; description: string; formats: ReportFormat[] }[] = [
  { id: 'statement', label: 'Account statement', description: 'Every credit and debit with a running balance, per currency.', formats: ['pdf', 'csv', 'xlsx'] },
  { id: 'payout_export', label: 'Payout export', description: 'Transaction-level detail with rate, fees and UTR for each payout.', formats: ['csv', 'xlsx'] },
  { id: 'reconciliation_pack', label: 'Reconciliation pack', description: 'Settlement batches, matched and unmatched items, fee variance.', formats: ['xlsx', 'csv'] },
  { id: 'compliance_extract', label: 'Compliance extract', description: 'Screening decisions, document requests and holds for the period.', formats: ['pdf', 'csv'] },
  { id: 'fx_archive', label: 'FX rate archive', description: 'Every published rate for the period, with mid-market and spread.', formats: ['csv', 'xlsx'] },
  { id: 'sender_kyc_export', label: 'Sender KYC export', description: 'KYC status per sender, for your own records.', formats: ['xlsx', 'csv'] },
];

export default function Reports() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<'reports' | 'scheduled'>('reports');
  const [generating, setGenerating] = React.useState(false);

  return (
    <div className="p-4 md:p-6 max-w-[1300px] mx-auto">
      <PageHeader
        title="Reports"
        description="Statements, exports and regulatory extracts — on demand or on a schedule."
        action={<Button size="sm" onClick={() => setGenerating(true)}><Plus size={14} /> Generate report</Button>}
      />

      <Tabs
        tabs={[
          { id: 'reports' as const, label: 'Reports', count: state.reports.length },
          { id: 'scheduled' as const, label: 'Scheduled exports', count: state.schedules.filter((s) => s.active).length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'reports' && <ReportList onGenerate={() => setGenerating(true)} />}
      {tab === 'scheduled' && <ScheduleList />}

      {generating && <GenerateModal onClose={() => setGenerating(false)} />}
    </div>
  );
}

function ReportList({ onGenerate }: { onGenerate: () => void }) {
  const { state } = useApp();

  if (state.reports.length === 0) {
    return (
      <EmptyState
        icon={<FileText size={20} />}
        title="No reports yet"
        body="Generate a statement for your finance team, a payout export for your own books, or a compliance extract for a regulator. Large ranges run asynchronously and email you a link."
        actionLabel="Generate your first report"
        onAction={onGenerate}
      />
    );
  }

  return (
    <div className="space-y-3">
      {state.reports.map((r) => <ReportRow key={r.id} report={r} />)}
    </div>
  );
}

function ReportRow({ report }: { report: Report }) {
  const { state } = useApp();
  const typeMeta = REPORT_TYPES.find((t) => t.id === report.type);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={clsx(
              'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
              report.status === 'ready' ? 'bg-emerald-50 text-emerald-600'
                : report.status === 'failed' ? 'bg-red-50 text-red-600'
                : 'bg-blue-50 text-blue-600',
            )}
          >
            {report.status === 'ready' ? <CheckCircle2 size={17} />
              : report.status === 'failed' ? <XCircle size={17} />
              : <Loader2 size={17} className="animate-spin" />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="text-sm font-bold text-slate-900">{report.name}</h3>
              <Tag>{report.format.toUpperCase()}</Tag>
              {report.corridor && <Tag tone="teal">{CORRIDORS[report.corridor].shortLabel}</Tag>}
              {report.scheduleId && <Tag tone="amber">scheduled</Tag>}
            </div>
            <p className="text-xs text-slate-500">
              {typeMeta?.label} · {report.periodFrom} → {report.periodTo}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Requested by {report.requestedBy} ·{' '}
              <span title={formatDateTime(report.createdAt, state.timezoneMode)}>{relativeTime(report.createdAt)}</span>
              {report.rowCount !== undefined && <> · {report.rowCount.toLocaleString('en-IN')} rows</>}
              {report.fileSize && <> · {report.fileSize}</>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {report.status === 'ready' && (
            <Button variant="secondary" size="sm">
              <Download size={13} /> Download
            </Button>
          )}
          {report.status === 'generating' && (
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <Loader2 size={12} className="animate-spin" /> Generating…
            </span>
          )}
        </div>
      </div>

      {/* PRD §8.1 — what went wrong, why, what to do, plus a support reference. */}
      {report.status === 'failed' && report.failureReason && (
        <div className="mt-4">
          <ErrorState
            what="This report could not be generated"
            why={report.failureReason}
            whatToDo="Narrow the period, or split it into two exports and download them separately."
            supportRef={supportRef()}
          />
        </div>
      )}
    </Card>
  );
}

function GenerateModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useApp();
  const org = state.organisation!;

  const [type, setType] = React.useState<ReportType>('statement');
  const [format, setFormat] = React.useState<ReportFormat>('pdf');
  const [corridor, setCorridor] = React.useState<Corridor | ''>('');
  const [from, setFrom] = React.useState('2026-03-01');
  const [to, setTo] = React.useState('2026-03-31');

  const meta = REPORT_TYPES.find((t) => t.id === type)!;

  React.useEffect(() => {
    if (!meta.formats.includes(format)) setFormat(meta.formats[0]);
  }, [type, meta, format]);

  const generate = () => {
    const id = makeId('rep');
    const name = `${meta.label} — ${from} to ${to}`;

    dispatch({
      type: 'ADD_REPORT',
      report: {
        id, type, name, periodFrom: from, periodTo: to,
        corridor: corridor || undefined,
        format, status: 'generating',
        createdAt: new Date().toISOString(),
        requestedBy: state.currentUserEmail,
      },
    });

    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'report.requested', 'org', 'report', id,
        `Requested ${meta.label} for ${from} → ${to}`,
        undefined, { type, format, period_from: from, period_to: to },
      ),
    });

    // Reports generate asynchronously.
    setTimeout(() => {
      const rows = Math.floor(Math.random() * 400) + 20;
      dispatch({
        type: 'UPDATE_REPORT',
        id,
        patch: {
          status: 'ready',
          rowCount: rows,
          fileSize: `${Math.floor(rows * 1.8)} KB`,
          generatedAt: new Date().toISOString(),
        },
      });
    }, 2600);

    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Generate a report"
      subtitle="Large ranges run in the background and email you a link when ready."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={generate}>Generate</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Report type" required>
          <Select value={type} onChange={(e) => setType(e.target.value as ReportType)}>
            {REPORT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </Field>
        <p className="text-xs text-slate-500 -mt-2">{meta.description}</p>

        <div className="grid grid-cols-2 gap-4">
          <Field label="From" required>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To" required>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Format" required>
            <Select value={format} onChange={(e) => setFormat(e.target.value as ReportFormat)}>
              {meta.formats.map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
            </Select>
          </Field>
          <Field label="Corridor" hint="Leave blank for all corridors.">
            <Select value={corridor} onChange={(e) => setCorridor(e.target.value as Corridor | '')}>
              <option value="">All corridors</option>
              {org.corridorsEnabled.map((c) => <option key={c} value={c}>{CORRIDORS[c].label}</option>)}
            </Select>
          </Field>
        </div>

        {type === 'fx_archive' && (
          <InlineNotice tone="info" title="This export is a compliance artifact">
            Every published rate for the period, including non-business days and any superseded entries with their
            correction notes. This is what an auditor asks for.
          </InlineNotice>
        )}
      </div>
    </Modal>
  );
}

function ScheduleList() {
  const { state, dispatch } = useApp();

  if (state.schedules.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock size={20} />}
        title="No scheduled exports"
        body="Schedule a monthly statement to your finance inbox, or a weekly payout export to your ops team, and stop remembering to run it."
      />
    );
  }

  return (
    <div className="space-y-3">
      {state.schedules.map((s) => {
        const meta = REPORT_TYPES.find((t) => t.id === s.reportType);
        return (
          <Card key={s.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-bold text-slate-900">{meta?.label}</h3>
                  <Tag>{s.format.toUpperCase()}</Tag>
                  <Tag tone="teal">{s.cadence}</Tag>
                </div>
                <p className="text-xs text-slate-500">
                  {s.cadence === 'monthly' && s.dayOfMonth ? `On day ${s.dayOfMonth} of each month` : s.cadence}
                  {' · next '}{formatDateTime(s.nextRunAt, state.timezoneMode)}
                  {s.lastRunAt && <> · last {relativeTime(s.lastRunAt)}</>}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 inline-flex items-center gap-1.5">
                  <Mail size={11} /> {s.recipients.join(', ')}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">{s.active ? 'Active' : 'Paused'}</span>
                <Toggle
                  checked={s.active}
                  onChange={(v) => dispatch({ type: 'UPSERT_SCHEDULE', schedule: { ...s, active: v } })}
                  label={`Toggle ${meta?.label} schedule`}
                />
                <button
                  onClick={() => dispatch({ type: 'REMOVE_SCHEDULE', id: s.id })}
                  className="text-slate-400 hover:text-red-600 p-1"
                  aria-label="Delete schedule"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
