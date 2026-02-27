import React, { useState } from 'react';
import { UserPlus, Shield, ChevronDown, Mail, Trash2, Check, X, MoreVertical } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TeamMember, TeamRole } from '../../types';
import { generateId, formatDate } from '../../utils/helpers';
import clsx from 'clsx';

const ROLE_META: Record<TeamRole, { label: string; color: string; description: string }> = {
  owner: { label: 'Owner', color: 'bg-purple-100 text-purple-700 border-purple-200', description: 'Full access to all settings, billing, and team management.' },
  admin: { label: 'Admin', color: 'bg-brand-100 text-brand-800 border-brand-200', description: 'Can manage team, customers, and transactions. Cannot change billing.' },
  operations: { label: 'Operations', color: 'bg-blue-100 text-blue-700 border-blue-200', description: 'Can process transactions, manage bulk payments, and view compliance data.' },
  finance: { label: 'Finance', color: 'bg-amber-100 text-amber-700 border-amber-200', description: 'Read-only access to transactions, reports, and financial analytics.' },
  readonly: { label: 'Read-only', color: 'bg-slate-100 text-slate-600 border-slate-200', description: 'View-only access to dashboard data. Cannot make any changes.' },
};

const PERMISSIONS: { label: string; roles: TeamRole[] }[] = [
  { label: 'View transactions', roles: ['owner', 'admin', 'operations', 'finance', 'readonly'] },
  { label: 'Create transactions', roles: ['owner', 'admin', 'operations'] },
  { label: 'View customers', roles: ['owner', 'admin', 'operations', 'finance', 'readonly'] },
  { label: 'Manage KYC', roles: ['owner', 'admin', 'operations'] },
  { label: 'View compliance / KYT', roles: ['owner', 'admin', 'operations', 'finance'] },
  { label: 'Manage bulk payments', roles: ['owner', 'admin', 'operations'] },
  { label: 'View reports', roles: ['owner', 'admin', 'operations', 'finance'] },
  { label: 'Export / download reports', roles: ['owner', 'admin', 'finance'] },
  { label: 'Configure webhooks', roles: ['owner', 'admin'] },
  { label: 'Rotate API keys', roles: ['owner', 'admin'] },
  { label: 'View API keys', roles: ['owner', 'admin', 'operations'] },
  { label: 'Manage team members', roles: ['owner', 'admin'] },
  { label: 'Change plan / billing', roles: ['owner'] },
  { label: 'View audit logs', roles: ['owner', 'admin'] },
  { label: 'Manage wallets / top-up', roles: ['owner', 'admin'] },
];

export default function Team() {
  const { state, dispatch } = useApp();
  const members: TeamMember[] = state.teamMembers || [];

  const [showInvite, setShowInvite] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('operations');
  const [inviteError, setInviteError] = useState('');
  const [inviteSent, setInviteSent] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  async function handleInvite() {
    if (!inviteEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      setInviteError('Please enter a valid email address.'); return;
    }
    if (members.some(m => m.email === inviteEmail)) {
      setInviteError('This email is already a team member.'); return;
    }
    setInviteError('');
    setInviteSent(true);
    await new Promise(r => setTimeout(r, 800));

    const newMember: TeamMember = {
      id: generateId('member'),
      name: inviteEmail.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      email: inviteEmail,
      role: inviteRole,
      status: 'invited',
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_TEAM_MEMBER', payload: newMember });
    dispatch({
      type: 'ADD_AUDIT_LOG',
      payload: {
        id: generateId('audit'),
        action: 'team_member_added',
        actor: state.merchant?.email || 'admin',
        entityType: 'team',
        entityId: newMember.id,
        description: `Invited ${inviteEmail} as ${inviteRole}`,
        metadata: { email: inviteEmail, role: inviteRole },
        ipAddress: '127.0.0.1',
        timestamp: new Date().toISOString(),
      },
    });
    setInviteSent(false);
    setShowInvite(false);
    setInviteEmail('');
    setInviteRole('operations');
  }

  function removeMemeber(id: string) {
    const m = members.find(m => m.id === id);
    if (!m || m.role === 'owner') return;
    dispatch({ type: 'REMOVE_TEAM_MEMBER', payload: id });
    setMenuOpen(null);
  }

  const activeCount = members.filter(m => m.status === 'active').length;
  const invitedCount = members.filter(m => m.status === 'invited').length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Team</h1>
          <p className="text-slate-500 text-sm mt-1">{activeCount} active · {invitedCount} pending</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowPermissions(!showPermissions)} className="btn-secondary text-sm px-3 py-2 flex items-center gap-1.5">
            <Shield size={14} /> Permissions
          </button>
          <button onClick={() => setShowInvite(true)} className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5">
            <UserPlus size={14} /> Invite Member
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-5 gap-3">
        {(['owner', 'admin', 'operations', 'finance', 'readonly'] as TeamRole[]).map(role => {
          const count = members.filter(m => m.role === role).length;
          return (
            <div key={role} className="card p-3 text-center">
              <p className="text-xl font-bold text-brand-900">{count}</p>
              <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium', ROLE_META[role].color)}>{ROLE_META[role].label}</span>
            </div>
          );
        })}
      </div>

      {/* Members table */}
      <div className="card overflow-hidden p-0">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-brand-900">Team Members</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {['Name', 'Email', 'Role', 'Status', 'Last Active', ''].map(h => (
                <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {members.map(member => (
              <tr key={member.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-brand-800 text-xs font-bold">
                        {member.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                      </span>
                    </div>
                    <span className="font-medium text-brand-900">{member.name}</span>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-slate-500">{member.email}</td>
                <td className="px-5 py-3.5">
                  <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium', ROLE_META[member.role].color)}>
                    {ROLE_META[member.role].label}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium',
                    member.status === 'active' ? 'bg-emerald-50 text-emerald-700' :
                    member.status === 'invited' ? 'bg-amber-50 text-amber-700' :
                    'bg-slate-100 text-slate-500'
                  )}>
                    {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-400">
                  {member.lastActive ? formatDate(member.lastActive) : '—'}
                </td>
                <td className="px-5 py-3.5 text-right">
                  {member.role !== 'owner' && (
                    <div className="relative inline-block">
                      <button
                        onClick={() => setMenuOpen(menuOpen === member.id ? null : member.id)}
                        className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                      >
                        <MoreVertical size={14} />
                      </button>
                      {menuOpen === member.id && (
                        <div className="absolute right-0 top-8 bg-white border border-slate-200 rounded-xl shadow-lg z-10 w-40 py-1">
                          <button
                            onClick={() => removeMemeber(member.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={13} /> Remove member
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Permissions matrix */}
      {showPermissions && (
        <div className="card overflow-hidden p-0">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-brand-900 flex items-center gap-2"><Shield size={16} className="text-brand-700" />Permissions Matrix</h3>
            <button onClick={() => setShowPermissions(false)} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider w-56">Permission</th>
                  {(['owner', 'admin', 'operations', 'finance', 'readonly'] as TeamRole[]).map(r => (
                    <th key={r} className="px-4 py-3 text-center">
                      <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium', ROLE_META[r].color)}>{ROLE_META[r].label}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {PERMISSIONS.map(p => (
                  <tr key={p.label} className="hover:bg-slate-50/60">
                    <td className="px-5 py-2.5 text-slate-700 text-sm">{p.label}</td>
                    {(['owner', 'admin', 'operations', 'finance', 'readonly'] as TeamRole[]).map(r => (
                      <td key={r} className="px-4 py-2.5 text-center">
                        {p.roles.includes(r)
                          ? <Check size={14} className="text-emerald-500 mx-auto" />
                          : <X size={14} className="text-slate-200 mx-auto" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role descriptions */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {(Object.entries(ROLE_META) as [TeamRole, typeof ROLE_META[TeamRole]][]).map(([role, meta]) => (
          <div key={role} className="card p-4">
            <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium mb-2 inline-block', meta.color)}>{meta.label}</span>
            <p className="text-xs text-slate-500 mt-1">{meta.description}</p>
          </div>
        ))}
      </div>

      {/* Invite Modal */}
      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="font-bold text-brand-900">Invite Team Member</h3>
              <button onClick={() => setShowInvite(false)} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-brand-900 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={inviteEmail}
                    onChange={e => { setInviteEmail(e.target.value); setInviteError(''); }}
                    className="input-field pl-9"
                    placeholder="colleague@company.com"
                  />
                </div>
                {inviteError && <p className="text-red-500 text-xs mt-1">{inviteError}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-brand-900 mb-1.5">Role</label>
                <div className="space-y-2">
                  {(['admin', 'operations', 'finance', 'readonly'] as TeamRole[]).map(r => (
                    <label key={r} className={clsx(
                      'flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all',
                      inviteRole === r ? 'border-brand-900 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                    )}>
                      <input type="radio" name="role" value={r} checked={inviteRole === r} onChange={() => setInviteRole(r)} className="mt-0.5" />
                      <div>
                        <span className={clsx('text-xs px-2 py-0.5 rounded-full border font-medium', ROLE_META[r].color)}>{ROLE_META[r].label}</span>
                        <p className="text-xs text-slate-500 mt-1">{ROLE_META[r].description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowInvite(false)} className="flex-1 btn-secondary py-2.5">Cancel</button>
                <button
                  onClick={handleInvite}
                  disabled={inviteSent}
                  className="flex-1 btn-primary py-2.5 flex items-center justify-center gap-2"
                >
                  {inviteSent ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Sending...</>
                  ) : (
                    <><UserPlus size={14} />Send Invite</>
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
