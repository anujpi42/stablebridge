import React from 'react';
import clsx from 'clsx';
import {
  AlertTriangle, Building2, Check, CheckCircle2, Clock, Download, Mail, Shield,
  ShieldCheck, Trash2, Upload, UserPlus, X,
} from 'lucide-react';
import { useApp, auditEntry } from '../../context/AppContext';
import {
  Button, Card, EmptyState, Field, InlineNotice, Input, KeyValue, Modal,
  PageHeader, SectionHeader, Select, Tabs, Tag, Toggle,
} from '../../components/ui';
import { Column, DataTable } from '../../components/DataTable';
import { ROLES, type AuditEntry, type KybSection, type Role, type TeamMember } from '../../types';
import { ALL_ROLES, PERMISSION_ROWS, can } from '../../lib/permissions';
import { formatAmount } from '../../lib/money';
import { formatDateTime, relativeTime } from '../../lib/time';
import { id as makeId } from '../../lib/ids';

type Tab = 'organisation' | 'team' | 'notifications' | 'limits' | 'audit';

export default function Settings() {
  const { state } = useApp();
  const [tab, setTab] = React.useState<Tab>('organisation');

  const needsAttention = state.organisation!.kybSections.filter((s) => s.status === 'needs_attention').length;

  return (
    <div className="p-4 md:p-6 max-w-[1300px] mx-auto">
      <PageHeader title="Settings" description="Your organisation, your people, and everything they have done." />

      <Tabs
        tabs={[
          { id: 'organisation' as Tab, label: 'Organisation', count: needsAttention || undefined },
          { id: 'team' as Tab, label: 'Team & roles', count: state.team.length },
          { id: 'notifications' as Tab, label: 'Notifications' },
          { id: 'limits' as Tab, label: 'Limits' },
          { id: 'audit' as Tab, label: 'Audit log', count: state.audit.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'organisation' && <OrganisationTab />}
      {tab === 'team' && <TeamTab />}
      {tab === 'notifications' && <NotificationsTab />}
      {tab === 'limits' && <LimitsTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  );
}

// ─── Organisation & KYB ──────────────────────────────────────────────────────
function OrganisationTab() {
  const { state } = useApp();
  const org = state.organisation!;

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader title="Organisation profile" />
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y sm:divide-y-0 divide-slate-100">
          <KeyValue label="Legal name">{org.legalName}</KeyValue>
          <KeyValue label="Trading name">{org.displayName}</KeyValue>
          <KeyValue label="Entity type">{org.entityType}</KeyValue>
          <KeyValue label="Country">{org.country}</KeyValue>
          <KeyValue label="Contact email">{org.email}</KeyValue>
          <KeyValue label="Website">{org.website}</KeyValue>
          <KeyValue label="Tier"><span className="capitalize">{org.tier}</span> — {org.feeSchedule.tierLabel}</KeyValue>
          <KeyValue label="Corridors enabled">
            <div className="flex gap-1.5">
              {org.corridorsEnabled.map((c) => <Tag key={c} tone="teal">{c.replace('_', '→')}</Tag>)}
            </div>
          </KeyValue>
        </dl>
      </Card>

      {/* KYB — per-section status with an inline fix for "needs attention". */}
      <Card>
        <SectionHeader
          title="KYB file"
          description="Each section can be filled by a different person on a different day. Progress is saved as you go."
        />
        <ul className="space-y-3">
          {org.kybSections.map((s) => <KybRow key={s.id} section={s} />)}
        </ul>

        {/* PRD §6.1 — the go-live gate, stated plainly. */}
        <div className="mt-5 pt-5 border-t border-slate-100">
          <p className="text-xs font-bold text-slate-700 mb-2.5">Production access</p>
          <ul className="space-y-2">
            <GateRow
              done={org.kybStatus === 'approved'}
              label="KYB approved"
              detail={org.kybStatus === 'approved' ? 'Approved by Pi42 compliance.' : 'One or more sections still need attention.'}
            />
            <GateRow
              done={org.sandboxPayoutsCompleted.length >= 2}
              label="At least one successful sandbox payout of each type you intend to use"
              detail={
                org.sandboxPayoutsCompleted.length
                  ? `Completed: ${org.sandboxPayoutsCompleted.map((t) => t.replace('_', ' ')).join(', ')}.`
                  : 'None completed yet.'
              }
            />
          </ul>
          <div className="mt-3">
            {org.productionEnabled ? (
              <InlineNotice tone="success" title="Production is enabled">
                You can issue production keys from the Developers screen.
              </InlineNotice>
            ) : (
              <InlineNotice tone="warning" title="Production keys are not issued yet">
                Clear the items above and production access is granted automatically.
              </InlineNotice>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function GateRow({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-2.5">
      {done
        ? <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
        : <Clock size={15} className="text-slate-300 flex-shrink-0 mt-0.5" />}
      <div>
        <p className={clsx('text-sm', done ? 'text-slate-700' : 'text-slate-900 font-medium')}>{label}</p>
        <p className="text-xs text-slate-500">{detail}</p>
      </div>
    </li>
  );
}

function KybRow({ section }: { section: KybSection }) {
  const { state, dispatch } = useApp();
  const [fixing, setFixing] = React.useState(false);

  const tone = {
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    submitted: 'bg-blue-50 text-blue-700 border-blue-200',
    under_review: 'bg-blue-50 text-blue-700 border-blue-200',
    in_progress: 'bg-amber-50 text-amber-800 border-amber-200',
    needs_attention: 'bg-red-50 text-red-700 border-red-200',
    not_started: 'bg-slate-50 text-slate-600 border-slate-200',
  }[section.status];

  const resolve = () => {
    const org = state.organisation!;
    dispatch({
      type: 'UPDATE_ORG',
      patch: {
        kybSections: org.kybSections.map((s) =>
          s.id === section.id
            ? { ...s, status: 'submitted' as const, attentionReason: undefined, updatedAt: new Date().toISOString(), updatedBy: state.currentUserEmail }
            : s,
        ),
      },
    });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'kyb.section_submitted', 'org', 'kyb_section', section.id,
        `Submitted the ${section.label} KYB section`,
        { status: 'needs_attention' }, { status: 'submitted' },
      ),
    });
    setFixing(false);
  };

  return (
    <li className={clsx('rounded-xl border p-4', section.status === 'needs_attention' ? 'border-red-200 bg-red-50/40' : 'border-slate-200')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1">
            <h4 className="text-sm font-bold text-slate-900">{section.label}</h4>
            <span className={clsx('inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize', tone)}>
              {section.status.replace('_', ' ')}
            </span>
          </div>
          <p className="text-xs text-slate-500">{section.description}</p>
        </div>

        {section.status === 'needs_attention' && (
          <Button size="sm" onClick={() => setFixing(true)}>
            <Upload size={13} /> Fix now
          </Button>
        )}
      </div>

      {/* "Needs attention" states exactly what is wrong — no dead ends. */}
      {section.attentionReason && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-white border border-red-200 px-3.5 py-2.5">
          <AlertTriangle size={14} className="text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-800">{section.attentionReason}</p>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Required</p>
          <ul className="space-y-1">
            {section.requiredDocuments.map((d) => (
              <li key={d} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-slate-300" /> {d}
              </li>
            ))}
          </ul>
        </div>
        {section.uploadedDocuments.length > 0 && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Uploaded</p>
            <ul className="space-y-1">
              {section.uploadedDocuments.map((d) => (
                <li key={d.id} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                  <Check size={10} className="text-emerald-600" /> {d.fileName}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {section.updatedAt && (
        <p className="text-[10px] text-slate-400 mt-3">
          Last updated by {section.updatedBy} · {relativeTime(section.updatedAt)}
        </p>
      )}

      {fixing && (
        <Modal
          open
          onClose={() => setFixing(false)}
          title={`Fix: ${section.label}`}
          subtitle="Upload only what is missing — the rest of the section is already accepted."
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setFixing(false)}>Cancel</Button>
              <Button size="sm" onClick={resolve}>Submit for review</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <InlineNotice tone="warning" title="What is wrong">
              {section.attentionReason}
            </InlineNotice>
            <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center">
              <Upload size={20} className="mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-700">Drop the missing document here</p>
              <p className="text-xs text-slate-500 mt-1">PDF, JPG or PNG · up to 10 MB</p>
            </div>
          </div>
        </Modal>
      )}
    </li>
  );
}

// ─── Team ────────────────────────────────────────────────────────────────────
function TeamTab() {
  const { state, dispatch } = useApp();
  const [inviting, setInviting] = React.useState(false);

  const canManage = can(state.currentRole, 'settings.team');

  return (
    <div className="space-y-5">
      <Card padded={false}>
        <div className="px-5 pt-5">
          <SectionHeader
            title="Team"
            description="Roles are enforced server-side. Admin and Approver require MFA."
            action={
              <Button
                size="sm"
                onClick={() => setInviting(true)}
                disabled={!canManage}
                disabledReason={`Your role (${state.currentRole}) cannot manage the team.`}
              >
                <UserPlus size={13} /> Invite
              </Button>
            }
          />
        </div>
        <ul className="divide-y divide-slate-100">
          {state.team.map((m) => <TeamRow key={m.id} member={m} canManage={canManage} />)}
        </ul>
      </Card>

      {/* Permissions matrix */}
      <Card padded={false}>
        <div className="px-5 pt-5">
          <SectionHeader title="Permissions" description="What each role can do." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky left-0 bg-slate-50">
                  Capability
                </th>
                {ALL_ROLES.map((r) => (
                  <th key={r} className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {ROLES[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_ROWS.map((row) => (
                <tr key={row.section}>
                  <td className="px-5 py-2.5 text-slate-700 whitespace-nowrap sticky left-0 bg-white">{row.label}</td>
                  {ALL_ROLES.map((r) => (
                    <td key={r} className="px-3 py-2.5 text-center">
                      {can(r, row.section) ? (
                        <Check size={14} className="text-emerald-600 mx-auto" />
                      ) : (
                        <X size={14} className="text-slate-200 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {inviting && <InviteModal onClose={() => setInviting(false)} />}
    </div>
  );
}

function TeamRow({ member, canManage }: { member: TeamMember; canManage: boolean }) {
  const { state, dispatch } = useApp();
  const meta = ROLES[member.role];
  const mfaMissing = meta.mfaRequired && !member.mfaEnabled;

  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-3.5">
      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
        <span className="text-xs font-bold text-slate-600">{member.name.charAt(0)}</span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-slate-900 truncate">{member.name}</p>
          {member.status === 'invited' && <Tag tone="amber">invited</Tag>}
          {member.status === 'suspended' && <Tag>suspended</Tag>}
          {member.mfaEnabled && (
            <span title="MFA enabled"><ShieldCheck size={13} className="text-emerald-600" /></span>
          )}
        </div>
        <p className="text-xs text-slate-500 truncate">{member.email}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          {member.status === 'invited'
            ? `Invited ${relativeTime(member.invitedAt)} by ${member.invitedBy}`
            : `Last active ${relativeTime(member.lastActiveAt)}`}
        </p>
      </div>

      {mfaMissing && (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700">
          <AlertTriangle size={11} /> MFA required for this role
        </span>
      )}

      <select
        value={member.role}
        disabled={!canManage}
        onChange={(e) => {
          const role = e.target.value as Role;
          dispatch({ type: 'UPDATE_TEAM_MEMBER', id: member.id, patch: { role } });
          dispatch({
            type: 'ADD_AUDIT',
            entry: auditEntry(
              state, 'team.role_changed', 'team', 'team_member', member.id,
              `Changed ${member.email}'s role`,
              { role: member.role }, { role },
            ),
          });
        }}
        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
        aria-label={`Role for ${member.name}`}
      >
        {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
      </select>

      {canManage && member.role !== 'admin' && (
        <button
          onClick={() => {
            dispatch({ type: 'REMOVE_TEAM_MEMBER', id: member.id });
            dispatch({
              type: 'ADD_AUDIT',
              entry: auditEntry(
                state, 'team.removed', 'team', 'team_member', member.id,
                `Removed ${member.email} from the team`,
                { email: member.email, role: member.role }, null as never,
              ),
            });
          }}
          className="text-slate-400 hover:text-red-600 p-1"
          aria-label={`Remove ${member.name}`}
        >
          <Trash2 size={14} />
        </button>
      )}
    </li>
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [email, setEmail] = React.useState('');
  const [name, setName] = React.useState('');
  const [role, setRole] = React.useState<Role>('operator');

  const invite = () => {
    if (!email.trim()) return;
    const id = makeId('tm');
    dispatch({
      type: 'ADD_TEAM_MEMBER',
      member: {
        id, name: name.trim() || email.split('@')[0], email: email.trim(), role,
        status: 'invited', mfaEnabled: false,
        lastActiveAt: new Date().toISOString(),
        invitedAt: new Date().toISOString(),
        invitedBy: state.currentUserEmail,
      },
    });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'team.invited', 'team', 'team_member', id,
        `Invited ${email.trim()} as ${ROLES[role].label}`,
        undefined, { email: email.trim(), role },
      ),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Invite a team member"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={invite} disabled={!email.trim()} disabledReason="Enter an email address.">
            <Mail size={13} /> Send invite
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Email" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@yourcompany.com" />
        </Field>
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Role" required hint={ROLES[role].description}>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
          </Select>
        </Field>
        {ROLES[role].mfaRequired && (
          <InlineNotice tone="warning" title="This role requires MFA">
            {ROLES[role].label}s must enable multi-factor authentication before they can act. They will be prompted
            on first sign-in.
          </InlineNotice>
        )}
      </div>
    </Modal>
  );
}

// ─── Notifications ───────────────────────────────────────────────────────────
function NotificationsTab() {
  const { state, dispatch } = useApp();

  const grouped = React.useMemo(() => {
    const map = new Map<string, typeof state.notificationPrefs>();
    state.notificationPrefs.forEach((p) => {
      const list = map.get(p.category) ?? [];
      list.push(p);
      map.set(p.category, list);
    });
    return [...map.entries()];
  }, [state.notificationPrefs]);

  const toggle = (event: string, channel: 'email' | 'webhook', value: boolean) => {
    dispatch({
      type: 'SET_NOTIFICATION_PREFS',
      prefs: state.notificationPrefs.map((p) => (p.event === event ? { ...p, [channel]: value } : p)),
    });
  };

  return (
    <div className="space-y-5">
      {grouped.map(([category, prefs]) => (
        <Card key={category} padded={false}>
          <div className="px-5 pt-5">
            <SectionHeader title={category} />
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-5 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Event</th>
                <th className="px-5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 w-24">Email</th>
                <th className="px-5 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 w-24">Webhook</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prefs.map((p) => (
                <tr key={p.event}>
                  <td className="px-5 py-3">
                    <p className="text-slate-900 font-medium">{p.label}</p>
                    <p className="text-xs text-slate-500">{p.description}</p>
                    <code className="text-[10px] font-mono text-slate-400">{p.event}</code>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <div className="flex justify-center">
                      <Toggle checked={p.email} onChange={(v) => toggle(p.event, 'email', v)} label={`Email for ${p.label}`} />
                    </div>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <div className="flex justify-center">
                      <Toggle checked={p.webhook} onChange={(v) => toggle(p.event, 'webhook', v)} label={`Webhook for ${p.label}`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
    </div>
  );
}

// ─── Limits ──────────────────────────────────────────────────────────────────
function LimitsTab() {
  const { state, dispatch } = useApp();
  const org = state.organisation!;
  const [threshold, setThreshold] = React.useState(String(org.limits.makerCheckerThreshold));

  const save = () => {
    const value = Number(threshold);
    if (Number.isNaN(value)) return;
    dispatch({ type: 'UPDATE_ORG', patch: { limits: { ...org.limits, makerCheckerThreshold: value } } });
    dispatch({
      type: 'ADD_AUDIT',
      entry: auditEntry(
        state, 'settings.limit_changed', 'org', 'organisation', org.id,
        'Changed the maker-checker threshold',
        { maker_checker_threshold: org.limits.makerCheckerThreshold },
        { maker_checker_threshold: value },
      ),
    });
  };

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader title="Transaction limits" description="Set by Pi42 based on your tier and KYB file." />
        <dl className="divide-y divide-slate-100">
          <KeyValue label="Per transaction">
            {formatAmount(org.limits.perTransaction, org.limits.currency)} {org.limits.currency}
          </KeyValue>
          <KeyValue label="Daily">
            {formatAmount(org.limits.daily, org.limits.currency)} {org.limits.currency}
          </KeyValue>
        </dl>
        <p className="text-xs text-slate-400 mt-3">
          To raise these, talk to your account manager. Higher limits usually need updated financials in your KYB file.
        </p>
      </Card>

      <Card>
        <SectionHeader
          title="Maker-checker threshold"
          description="Batches above this amount need approval from someone other than the person who uploaded them."
        />
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56">
            <Field label={`Threshold (${org.limits.currency})`}>
              <Input value={threshold} onChange={(e) => setThreshold(e.target.value)} inputMode="numeric" />
            </Field>
          </div>
          <Button size="sm" onClick={save} disabled={!can(state.currentRole, 'settings.team')}
            disabledReason="Only an Admin can change thresholds.">
            Save threshold
          </Button>
        </div>
        <InlineNotice tone="info" title="How this is enforced">
          <span>
            An uploader can approve their own batch below the threshold. Above it, the Approve button is disabled for
            them and explains why on hover. Approval also requires re-authentication.
          </span>
        </InlineNotice>
      </Card>

      <Card>
        <SectionHeader title="Security" />
        <ul className="space-y-3">
          {[
            ['MFA mandatory for Admin and Approver', true],
            ['Session timeout after 30 minutes idle, with a warning', true],
            ['Re-authentication for high-risk actions', true],
            ['PII masked by default, every reveal logged', true],
            ['IP allowlisting available per API key', true],
            ['SSO (SAML / OIDC)', false],
          ].map(([label, on]) => (
            <li key={label as string} className="flex items-center gap-2.5">
              {on
                ? <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
                : <Clock size={15} className="text-slate-300 flex-shrink-0" />}
              <span className={clsx('text-sm', on ? 'text-slate-700' : 'text-slate-400')}>{label}</span>
              {!on && <Tag tone="amber">v1.1</Tag>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// ─── Audit log ───────────────────────────────────────────────────────────────
function AuditTab() {
  const { state } = useApp();
  const [category, setCategory] = React.useState<string>('all');
  const [expanded, setExpanded] = React.useState<string | null>(null);

  const categories = React.useMemo(
    () => [...new Set(state.audit.map((a) => a.category))],
    [state.audit],
  );

  const rows = category === 'all' ? state.audit : state.audit.filter((a) => a.category === category);

  const columns: Column<AuditEntry>[] = [
    {
      id: 'at', header: 'When', locked: true, sortable: true, width: '175px',
      sortValue: (a) => a.at,
      render: (a) => <span className="text-[12px] text-slate-600">{formatDateTime(a.at, state.timezoneMode)}</span>,
    },
    {
      id: 'actor', header: 'Actor', sortable: true, width: '190px',
      sortValue: (a) => a.actor,
      render: (a) => (
        <div>
          <p className="text-[13px] text-slate-800 truncate">{a.actor}</p>
          {a.actorRole && <p className="text-[10px] text-slate-400">{ROLES[a.actorRole].label}</p>}
        </div>
      ),
    },
    {
      id: 'action', header: 'Action', locked: true,
      render: (a) => (
        <div className="min-w-0">
          <code className="text-[11px] font-mono text-slate-500">{a.action}</code>
          <p className="text-[13px] text-slate-800">{a.description}</p>
        </div>
      ),
    },
    {
      id: 'entity', header: 'Entity', width: '160px',
      render: (a) => (
        <div>
          <p className="text-[11px] text-slate-500">{a.entityType}</p>
          <code className="text-[11px] font-mono text-slate-600 truncate block max-w-[150px]">{a.entityId}</code>
        </div>
      ),
    },
    {
      id: 'ip', header: 'IP', width: '120px', defaultHidden: true,
      render: (a) => <code className="text-[11px] font-mono text-slate-500">{a.ipAddress}</code>,
    },
    {
      id: 'env', header: 'Env', width: '90px',
      render: (a) => <Tag tone={a.environment === 'sandbox' ? 'amber' : 'teal'}>{a.environment}</Tag>,
    },
  ];

  const exportAudit = () => {
    const header = ['at', 'actor', 'role', 'action', 'category', 'entity_type', 'entity_id', 'description', 'before', 'after', 'ip', 'environment'];
    const lines = state.audit.map((a) => [
      a.at, a.actor, a.actorRole ?? '', a.action, a.category, a.entityType, a.entityId,
      a.description, JSON.stringify(a.before ?? {}), JSON.stringify(a.after ?? {}), a.ipAddress, a.environment,
    ]);
    const csv = [header, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pi42-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <InlineNotice tone="info" title="Immutable and exportable">
        Every state-changing action, with the actor, timestamp, IP and the before/after values. Entries are appended
        and never edited or deleted.
      </InlineNotice>

      <DataTable
        tableId="audit"
        columns={columns}
        rows={rows}
        rowKey={(a) => a.id}
        onRowClick={(a) => setExpanded(expanded === a.id ? null : a.id)}
        pageSize={20}
        toolbar={
          <div className="flex items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button
              onClick={exportAudit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600"
            >
              <Download size={13} /> Export
            </button>
          </div>
        }
        empty={<EmptyState icon={<Shield size={20} />} title="No audit entries" body="Actions taken in the Console appear here." />}
      />

      {expanded && (() => {
        const entry = state.audit.find((a) => a.id === expanded);
        if (!entry || (!entry.before && !entry.after)) return null;
        return (
          <Card>
            <SectionHeader title="Before / after" description={entry.description} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Before</p>
                <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[11px] font-mono overflow-x-auto">
                  {JSON.stringify(entry.before ?? null, null, 2)}
                </pre>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">After</p>
                <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[11px] font-mono overflow-x-auto">
                  {JSON.stringify(entry.after ?? null, null, 2)}
                </pre>
              </div>
            </div>
          </Card>
        );
      })()}
    </div>
  );
}
