import React from 'react';
import clsx from 'clsx';
import {
  AlertTriangle, BookOpen, Check, ChevronDown, Code2, Copy, Key, Play, Plus,
  RefreshCw, Send, Trash2, Webhook, Zap,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, CopyButton, EmptyState, Field, InlineNotice, Input, Modal,
  PageHeader, SectionHeader, Select, Tabs, Tag, Toggle,
} from '../../components/ui';
import {
  PAYOUT_STATUS,
} from '../../lib/status';
import type { ApiKey, ApiRequestLog, PayoutStatus, WebhookDelivery } from '../../types';
import { WEBHOOK_EVENTS } from '../../lib/seed';
import { formatDateTime, relativeTime } from '../../lib/time';
import { can, denialReason } from '../../lib/permissions';
import { apiKeySecret, id as makeId, supportRef } from '../../lib/ids';

type Tab = 'keys' | 'webhooks' | 'events' | 'requests' | 'sandbox';

export default function Developers() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<Tab>('keys');

  if (!can(state.currentRole, 'developers')) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <EmptyState
          icon={<Code2 size={20} />}
          title="Developer tools are restricted"
          body={denialReason(state.currentRole, 'developers')}
          actionLabel="Back to Home"
          actionHref="/console"
        />
      </div>
    );
  }

  const failedDeliveries = state.webhookDeliveries.filter((d) => d.status === 'failed').length;

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Developers"
        description="Keys, webhooks, and every request we have seen from you. Anything doable in the Console is doable via the API."
        action={
          <Button variant="secondary" size="sm">
            <BookOpen size={14} /> API reference
          </Button>
        }
      />

      <Tabs
        tabs={[
          { id: 'keys' as Tab, label: 'API keys', count: state.apiKeys.filter((k) => !k.revokedAt).length },
          { id: 'webhooks' as Tab, label: 'Webhooks' },
          { id: 'events' as Tab, label: 'Event log', count: failedDeliveries || undefined },
          { id: 'requests' as Tab, label: 'API requests' },
          { id: 'sandbox' as Tab, label: 'Sandbox controls' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'keys' && <KeysTab />}
      {tab === 'webhooks' && <WebhooksTab />}
      {tab === 'events' && <EventLogTab />}
      {tab === 'requests' && <RequestLogTab />}
      {tab === 'sandbox' && <SandboxTab />}
    </div>
  );
}

// ─── API keys ────────────────────────────────────────────────────────────────
function KeysTab() {
  const { state } = useApp();
  const [creating, setCreating] = React.useState(false);
  const [revealed, setRevealed] = React.useState<{ key: ApiKey; secret: string } | null>(null);

  const active = state.apiKeys.filter((k) => !k.revokedAt);
  const revoked = state.apiKeys.filter((k) => k.revokedAt);

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreating(true)}><Plus size={14} /> Create key</Button>
      </div>

      {(['sandbox', 'production'] as const).map((env) => {
        const keys = active.filter((k) => k.environment === env);
        if (!keys.length) return null;
        return (
          <Card key={env} padded={false}>
            <div className="px-5 pt-5">
              <SectionHeader
                title={env === 'sandbox' ? 'Sandbox keys' : 'Production keys'}
                description={
                  env === 'sandbox'
                    ? 'Issued immediately on signup. No real money moves.'
                    : 'Issued once KYB is approved. These move real money.'
                }
              />
            </div>
            <ul className="divide-y divide-slate-100">
              {keys.map((k) => <KeyRow key={k.id} apiKey={k} />)}
            </ul>
          </Card>
        );
      })}

      {revoked.length > 0 && (
        <Card padded={false}>
          <div className="px-5 pt-5">
            <SectionHeader title="Revoked keys" description="Retained for the audit trail." />
          </div>
          <ul className="divide-y divide-slate-100">
            {revoked.map((k) => <KeyRow key={k.id} apiKey={k} />)}
          </ul>
        </Card>
      )}

      {creating && <CreateKeyModal onClose={() => setCreating(false)} onCreated={setRevealed} />}
      {revealed && <RevealSecretModal data={revealed} onClose={() => setRevealed(null)} />}
    </div>
  );
}

function KeyRow({ apiKey }: { apiKey: ApiKey }) {
  const { state, dispatch } = useApp();
  const revoked = !!apiKey.revokedAt;

  return (
    <li className={clsx('flex flex-wrap items-center gap-4 px-5 py-3.5', revoked && 'opacity-60')}>
      <Key size={16} className="text-slate-400 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className={clsx('text-sm font-semibold', revoked ? 'text-slate-500 line-through' : 'text-slate-900')}>
            {apiKey.name}
          </p>
          {apiKey.ipAllowlist.length > 0 && <Tag tone="teal">IP restricted</Tag>}
        </div>
        <p className="text-xs text-slate-500 font-mono mt-0.5">
          {apiKey.prefix}_••••{apiKey.lastFour}
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Created {relativeTime(apiKey.createdAt)} by {apiKey.createdBy}
          {apiKey.lastUsedAt && !revoked && <> · last used {relativeTime(apiKey.lastUsedAt)}</>}
          {revoked && <> · revoked {relativeTime(apiKey.revokedAt!)}</>}
        </p>
        {apiKey.ipAllowlist.length > 0 && (
          <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
            Allowed from {apiKey.ipAllowlist.join(', ')}
          </p>
        )}
      </div>

      {!revoked && (
        <Button
          variant="ghost"
          size="sm"
          className="!text-red-600 hover:!bg-red-50"
          onClick={() => {
            dispatch({ type: 'REVOKE_API_KEY', id: apiKey.id });
            dispatch({
              type: 'ADD_AUDIT',
              entry: auditEntry(
                state, 'apikey.revoked', 'developer', 'api_key', apiKey.id,
                `Revoked ${apiKey.environment} API key "${apiKey.name}"`,
                { revoked: false }, { revoked: true },
              ),
            });
          }}
        >
          <Trash2 size={13} /> Revoke
        </Button>
      )}
    </li>
  );
}

function CreateKeyModal({
  onClose, onCreated,
}: { onClose: () => void; onCreated: (d: { key: ApiKey; secret: string }) => void }) {
  const { state, dispatch } = useApp();
  const [name, setName] = React.useState('');
  const [environment, setEnvironment] = React.useState<'sandbox' | 'production'>(state.environment);
  const [ipList, setIpList] = React.useState('');

  const productionBlocked = environment === 'production' && !state.organisation!.productionEnabled;

  const create = () => {
    const secret = apiKeySecret(environment);
    const key: ApiKey = {
      id: makeId('key'),
      name: name.trim() || `${environment} key`,
      environment,
      prefix: environment === 'sandbox' ? 'pi42_test_sk' : 'pi42_live_sk',
      lastFour: secret.slice(-4),
      createdAt: new Date().toISOString(),
      createdBy: state.currentUserEmail,
      ipAllowlist: ipList.split(',').map((s) => s.trim()).filter(Boolean),
    };
    dispatch({ type: 'ADD_API_KEY', key });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'apikey.created', 'developer', 'api_key', key.id,
        `Created ${environment} API key "${key.name}"`,
        undefined, { environment, name: key.name },
      ),
    });
    onCreated({ key, secret });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Create an API key"
      subtitle="You will see the secret exactly once."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={create} disabled={productionBlocked} disabledReason="Production keys require KYB approval.">
            Create key
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Key name" required hint="Name it after where it runs, so you know what breaks when you revoke it.">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Production — payouts service" />
        </Field>

        <Field label="Environment" required>
          <Select value={environment} onChange={(e) => setEnvironment(e.target.value as 'sandbox' | 'production')}>
            <option value="sandbox">Sandbox — no real money</option>
            <option value="production">Production — moves real money</option>
          </Select>
        </Field>

        <Field label="IP allowlist" hint="Comma-separated IPs or CIDR ranges. Leave blank to allow any origin.">
          <Input value={ipList} onChange={(e) => setIpList(e.target.value)} placeholder="34.201.12.0/24, 52.14.88.190" className="font-mono !text-xs" />
        </Field>

        {productionBlocked && (
          <InlineNotice tone="warning" title="Production keys are not available yet">
            Your KYB file has a section that needs attention. Production keys are issued once it is approved and you
            have completed at least one sandbox payout of each type you intend to use.
          </InlineNotice>
        )}
      </div>
    </Modal>
  );
}

function RevealSecretModal({
  data, onClose,
}: { data: { key: ApiKey; secret: string }; onClose: () => void }) {
  const [confirmed, setConfirmed] = React.useState(false);

  return (
    <Modal
      open
      onClose={confirmed ? onClose : () => {}}
      title="Copy your secret key now"
      subtitle="You will not see this again."
      footer={
        <div className="flex justify-end">
          <Button size="sm" onClick={onClose} disabled={!confirmed} disabledReason="Confirm you have stored the key.">
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <InlineNotice tone="warning" title="This is the only time we show this key">
          We store a hash, not the key itself. If you lose it, revoke this key and create a new one — there is no
          way to recover it.
        </InlineNotice>

        <div className="rounded-xl bg-slate-900 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            {data.key.name} · {data.key.environment}
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[12px] text-emerald-300 font-mono break-all">{data.secret}</code>
            <CopyButton value={data.secret} small className="!bg-slate-800 !border-slate-700 !text-slate-200" />
          </div>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-slate-300"
          />
          <span className="text-sm text-slate-700">
            I have stored this key in a secure location.
          </span>
        </label>
      </div>
    </Modal>
  );
}

// ─── Webhooks ────────────────────────────────────────────────────────────────
function WebhooksTab() {
  const { state, dispatch } = useApp();

  return (
    <div className="space-y-5">
      {state.webhookEndpoints.map((ep) => (
        <Card key={ep.id}>
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-1">
                <Webhook size={16} className="text-slate-400" />
                <code className="text-sm font-mono text-slate-900 break-all">{ep.url}</code>
                <Tag tone={ep.environment === 'sandbox' ? 'amber' : 'teal'}>{ep.environment}</Tag>
              </div>
              <p className="text-xs text-slate-500">
                {ep.events.length} event{ep.events.length === 1 ? '' : 's'} subscribed · created {relativeTime(ep.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">{ep.active ? 'Active' : 'Paused'}</span>
              <Toggle
                checked={ep.active}
                onChange={(v) => dispatch({ type: 'UPSERT_WEBHOOK_ENDPOINT', endpoint: { ...ep, active: v } })}
                label={`Toggle ${ep.url}`}
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-3 mb-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Signing secret</p>
                <code className="text-[12px] font-mono text-slate-700">
                  {ep.signingSecret.slice(0, 12)}••••••••••••••••
                </code>
              </div>
              <CopyButton value={ep.signingSecret} label="Copy secret" small />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              Every request carries <code className="font-mono">Pi42-Signature</code>. Verify it before trusting a
              payload — HMAC-SHA256 over the raw body with this secret.
            </p>
          </div>

          <details className="group">
            <summary className="cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-1.5">
              <ChevronDown size={13} className="group-open:rotate-180 transition-transform" />
              Subscribed events ({ep.events.length})
            </summary>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {WEBHOOK_EVENTS.map((e) => {
                const on = ep.events.includes(e);
                return (
                  <button
                    key={e}
                    onClick={() =>
                      dispatch({
                        type: 'UPSERT_WEBHOOK_ENDPOINT',
                        endpoint: {
                          ...ep,
                          events: on ? ep.events.filter((x) => x !== e) : [...ep.events, e],
                        },
                      })
                    }
                    className={clsx(
                      'rounded-full border px-2.5 py-1 text-[11px] font-mono transition-colors',
                      on ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-400 hover:border-slate-300',
                    )}
                  >
                    {e}
                  </button>
                );
              })}
            </div>
          </details>
        </Card>
      ))}

      <Card>
        <SectionHeader title="Add an endpoint" description="One endpoint per environment is typical." />
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[280px]">
            <Field label="Endpoint URL">
              <Input placeholder="https://api.yourplatform.com/webhooks/pi42" className="font-mono !text-xs" />
            </Field>
          </div>
          <Button size="sm"><Plus size={13} /> Add endpoint</Button>
        </div>
      </Card>
    </div>
  );
}

// ─── Event log ───────────────────────────────────────────────────────────────
function EventLogTab() {
  const { state, dispatch } = useApp();
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<'all' | 'failed'>('all');

  const rows = filter === 'failed'
    ? state.webhookDeliveries.filter((d) => d.status !== 'succeeded')
    : state.webhookDeliveries;

  const replay = (d: WebhookDelivery) => {
    const success = Math.random() > 0.35;
    dispatch({
      type: 'ADD_WEBHOOK_DELIVERY',
      delivery: {
        ...d,
        id: makeId('whd'),
        at: new Date().toISOString(),
        attempts: 1,
        status: success ? 'succeeded' : 'failed',
        responseCode: success ? 200 : 500,
        responseBody: success ? '{"received":true}' : '{"error":"upstream timeout"}',
        durationMs: 80 + Math.floor(Math.random() * 300),
        replayedFrom: d.id,
      },
    });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'webhook.replayed', 'developer', 'webhook_delivery', d.id,
        `Replayed a ${d.event} delivery`,
        undefined, { original: d.id, result: success ? 'succeeded' : 'failed' },
      ),
    });
  };

  return (
    <div className="space-y-4">
      <InlineNotice tone="info" title="Every attempt we have made, with a replay button">
        When a partner asks “did you send the webhook?”, this answers it. The payload, the response code and the
        body are all here, and you can replay any delivery against your current endpoint.
      </InlineNotice>

      <div className="flex items-center gap-2">
        {(['all', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={clsx(
              'rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition-colors',
              filter === f ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
            )}
          >
            {f === 'all' ? 'All deliveries' : 'Failed only'}
          </button>
        ))}
      </div>

      <Card padded={false}>
        <ul className="divide-y divide-slate-100">
          {rows.map((d) => (
            <li key={d.id}>
              <div className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span
                  className={clsx(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold flex-shrink-0',
                    d.status === 'succeeded' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : d.status === 'retrying' ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-red-50 text-red-700 border-red-200',
                  )}
                >
                  {d.status === 'succeeded' ? '●' : d.status === 'retrying' ? '◔' : '✕'} {d.responseCode ?? '—'}
                </span>

                <code className="text-[12px] font-mono text-slate-800 flex-1 min-w-0 truncate">{d.event}</code>

                {d.replayedFrom && <Tag tone="teal">replay</Tag>}

                <span className="text-[11px] text-slate-400 tabular-nums w-16 text-right">{d.durationMs}ms</span>
                <span className="text-[11px] text-slate-400 tabular-nums w-14 text-right">
                  {d.attempts} {d.attempts === 1 ? 'try' : 'tries'}
                </span>
                <span
                  className="text-[11px] text-slate-400 w-24 text-right"
                  title={formatDateTime(d.at, state.timezoneMode)}
                >
                  {relativeTime(d.at)}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setExpanded(expanded === d.id ? null : d.id)}
                    className="text-slate-400 hover:text-slate-700 p-1"
                    aria-label="Toggle payload"
                  >
                    <ChevronDown size={14} className={clsx('transition-transform', expanded === d.id && 'rotate-180')} />
                  </button>
                  <Button variant="secondary" size="sm" onClick={() => replay(d)}>
                    <RefreshCw size={11} /> Replay
                  </Button>
                </div>
              </div>

              {expanded === d.id && (
                <div className="px-5 pb-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Request payload</p>
                      <CopyButton value={d.payload} small />
                    </div>
                    <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[10px] leading-relaxed overflow-x-auto font-mono max-h-64">
                      {d.payload}
                    </pre>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Response</p>
                    <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[10px] leading-relaxed overflow-x-auto font-mono">
                      {`HTTP ${d.responseCode}\n\n${d.responseBody ?? ''}`}
                    </pre>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// ─── API request log ─────────────────────────────────────────────────────────
function RequestLogTab() {
  const { state } = useApp();
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'errors'>('all');

  const rows = statusFilter === 'errors'
    ? state.apiLogs.filter((l) => l.statusCode >= 400)
    : state.apiLogs;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(['all', 'errors'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={clsx(
              'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
              statusFilter === f ? 'border-brand-400 bg-brand-50 text-brand-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
            )}
          >
            {f === 'all' ? 'All requests' : '4xx and 5xx only'}
          </button>
        ))}
      </div>

      <Card padded={false}>
        <ul className="divide-y divide-slate-100">
          {rows.map((l) => <RequestRow key={l.id} log={l} expanded={expanded === l.id} onToggle={() => setExpanded(expanded === l.id ? null : l.id)} />)}
        </ul>
      </Card>
    </div>
  );
}

function RequestRow({ log, expanded, onToggle }: { log: ApiRequestLog; expanded: boolean; onToggle: () => void }) {
  const { state } = useApp();
  const error = log.statusCode >= 400;

  return (
    <li>
      <button onClick={onToggle} className="w-full flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50 text-left">
        <span
          className={clsx(
            'inline-flex w-14 justify-center rounded px-1.5 py-0.5 text-[10px] font-bold flex-shrink-0',
            log.method === 'GET' ? 'bg-blue-50 text-blue-700'
              : log.method === 'POST' ? 'bg-emerald-50 text-emerald-700'
              : log.method === 'PATCH' ? 'bg-amber-50 text-amber-700'
              : 'bg-red-50 text-red-700',
          )}
        >
          {log.method}
        </span>
        <code className="text-[12px] font-mono text-slate-800 flex-1 min-w-0 truncate">{log.path}</code>
        <span
          className={clsx(
            'font-mono text-[12px] font-bold tabular-nums w-10 text-right',
            error ? 'text-red-600' : 'text-emerald-600',
          )}
        >
          {log.statusCode}
        </span>
        <span className="text-[11px] text-slate-400 tabular-nums w-16 text-right">{log.durationMs}ms</span>
        <span className="text-[11px] text-slate-400 w-24 text-right" title={formatDateTime(log.at, state.timezoneMode)}>
          {relativeTime(log.at)}
        </span>
        <ChevronDown size={14} className={clsx('text-slate-400 transition-transform', expanded && 'rotate-180')} />
      </button>

      {expanded && (
        <div className="px-5 pb-4 space-y-3">
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span>Key <code className="font-mono">{log.apiKeyId}</code></span>
            <span>·</span>
            <span>Env <code className="font-mono">{log.environment}</code></span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5">
              Support ref <code className="font-mono">{log.supportRef}</code>
              <CopyButton value={log.supportRef} small />
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {log.requestBody && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Request</p>
                <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[10px] overflow-x-auto font-mono">{log.requestBody}</pre>
              </div>
            )}
            {log.responseBody && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Response</p>
                <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[10px] overflow-x-auto font-mono">{log.responseBody}</pre>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

// ─── Sandbox controls ────────────────────────────────────────────────────────
/** PRD §6.13 — deterministic, documented test triggers. */
function SandboxTab() {
  const { state, dispatch } = useApp();
  const [targetPayout, setTargetPayout] = React.useState('');
  const [targetStatus, setTargetStatus] = React.useState<PayoutStatus>('paid');
  const [fired, setFired] = React.useState<string | null>(null);

  const sandboxOnly = state.environment !== 'sandbox';

  const fire = (label: string, fn: () => void) => {
    fn();
    setFired(label);
    setTimeout(() => setFired(null), 2500);
  };

  const triggers = [
    {
      id: 'bank_rejection',
      title: 'Simulate a beneficiary bank rejection',
      body: 'Moves the selected payout to Returned with a bank rejection reason, as if the branch declined the credit.',
      run: () => {
        if (!targetPayout) return;
        dispatch({
          type: 'ADVANCE_PAYOUT',
          id: targetPayout,
          status: 'returned',
          note: 'Beneficiary bank rejected the credit: account name mismatch at the branch.',
        });
      },
    },
    {
      id: 'partial_funding',
      title: 'Simulate partial funding',
      body: 'Credits the virtual account with less than the payout requires, producing an unmatched reconciliation item.',
      run: () => {
        dispatch({
          type: 'ADD_API_LOG',
          log: {
            id: makeId('req'), method: 'POST', path: '/v1/_sandbox/fund', statusCode: 200,
            durationMs: 42, at: new Date().toISOString(), environment: 'sandbox',
            apiKeyId: 'key_sbx_1',
            requestBody: JSON.stringify({ trigger: 'partial_funding', payout_id: targetPayout, funded_ratio: 0.6 }, null, 2),
            supportRef: supportRef(),
          },
        });
      },
    },
    {
      id: 'over_funding',
      title: 'Simulate over-funding',
      body: 'Credits more than the payout requires. The surplus lands in Reconciliation as an unmatched credit.',
      run: () => {
        dispatch({
          type: 'ADD_API_LOG',
          log: {
            id: makeId('req'), method: 'POST', path: '/v1/_sandbox/fund', statusCode: 200,
            durationMs: 39, at: new Date().toISOString(), environment: 'sandbox',
            apiKeyId: 'key_sbx_1',
            requestBody: JSON.stringify({ trigger: 'over_funding', payout_id: targetPayout, funded_ratio: 1.2 }, null, 2),
            supportRef: supportRef(),
          },
        });
      },
    },
    {
      id: 'screening_hit',
      title: 'Simulate a screening hit',
      body: 'Raises a PEP hit against the payout’s beneficiary and holds the payout, so you can exercise the compliance flow.',
      run: () => {
        if (!targetPayout) return;
        dispatch({ type: 'ADVANCE_PAYOUT', id: targetPayout, status: 'on_hold', note: 'Screening hit raised. Awaiting compliance review.' });
      },
    },
  ];

  return (
    <div className="space-y-5">
      {sandboxOnly && (
        <InlineNotice
          tone="warning"
          title="You are in production"
          action={
            <Button size="sm" variant="secondary" onClick={() => dispatch({ type: 'SET_ENVIRONMENT', environment: 'sandbox' })}>
              Switch to sandbox
            </Button>
          }
        >
          Sandbox triggers only run against sandbox data. Switch environments to use them.
        </InlineNotice>
      )}

      <Card>
        <SectionHeader
          title="Force a payout into any state"
          description="Deterministic and documented. Drive your integration through every branch without waiting for real money."
        />
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <Field label="Payout">
              <Select value={targetPayout} onChange={(e) => setTargetPayout(e.target.value)}>
                <option value="">Select a payout…</option>
                {state.payouts.slice(0, 25).map((p) => (
                  <option key={p.id} value={p.id}>{p.id} — {p.beneficiaryName}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex-1 min-w-[200px]">
            <Field label="Target state">
              <Select value={targetStatus} onChange={(e) => setTargetStatus(e.target.value as PayoutStatus)}>
                {(Object.keys(PAYOUT_STATUS) as PayoutStatus[]).map((s) => (
                  <option key={s} value={s}>{PAYOUT_STATUS[s].label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Button
            size="sm"
            disabled={!targetPayout || sandboxOnly}
            disabledReason={sandboxOnly ? 'Switch to sandbox first.' : 'Select a payout.'}
            onClick={() =>
              fire('force_status', () =>
                dispatch({
                  type: 'ADVANCE_PAYOUT',
                  id: targetPayout,
                  status: targetStatus,
                  note: `Forced to ${PAYOUT_STATUS[targetStatus].label} via sandbox trigger.`,
                  utr: targetStatus === 'paid' ? `PI42${Date.now().toString().slice(-13)}` : undefined,
                }),
              )
            }
          >
            <Zap size={13} /> Force state
          </Button>
        </div>

        <div className="mt-4 rounded-lg bg-slate-900 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Equivalent API call</p>
            <CopyButton
              value={`curl -X POST https://sandbox.api.pi42.com/v1/_sandbox/payouts/${targetPayout || '{payout_id}'}/force \\\n  -H "Authorization: Bearer pi42_test_sk_…" \\\n  -d '{"status":"${targetStatus}"}'`}
              small
              className="!bg-slate-800 !border-slate-700 !text-slate-200"
            />
          </div>
          <pre className="text-[11px] text-emerald-300 font-mono overflow-x-auto">
{`curl -X POST https://sandbox.api.pi42.com/v1/_sandbox/payouts/${targetPayout || '{payout_id}'}/force \\
  -H "Authorization: Bearer pi42_test_sk_…" \\
  -d '{"status":"${targetStatus}"}'`}
          </pre>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {triggers.map((t) => (
          <Card key={t.id}>
            <h3 className="text-sm font-bold text-slate-900 mb-1">{t.title}</h3>
            <p className="text-xs text-slate-500 mb-3.5">{t.body}</p>
            <Button
              variant="secondary"
              size="sm"
              disabled={sandboxOnly || (t.id !== 'partial_funding' && t.id !== 'over_funding' && !targetPayout)}
              disabledReason={sandboxOnly ? 'Switch to sandbox first.' : 'Select a payout above.'}
              onClick={() => fire(t.id, t.run)}
            >
              {fired === t.id ? <Check size={13} className="text-emerald-600" /> : <Play size={13} />}
              {fired === t.id ? 'Triggered' : 'Run trigger'}
            </Button>
          </Card>
        ))}
      </div>

      <Card>
        <SectionHeader title="Seed test data" description="Reset this sandbox to a fresh, fully populated state." />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => fire('seed', () => dispatch({ type: 'BOOTSTRAP' }))}
        >
          <RefreshCw size={13} /> Reseed sandbox
        </Button>
      </Card>
    </div>
  );
}
