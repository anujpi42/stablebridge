import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  ArrowLeftRight, Building2, ChevronRight, ClipboardCheck, Code2, FileText,
  Home, Landmark, LineChart, LogOut, Menu, Scale, Settings, ShieldCheck,
  Users, Wrench, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { can } from '../lib/permissions';
import type { ConsoleSection } from '../types';

// PRD §5 — navigation is a persistent left rail, grouped as the IA specifies.
interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  section: ConsoleSection;
  end?: boolean;
  badge?: 'screening' | 'approvals';
}

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Home', to: '/console', icon: <Home size={16} />, section: 'home', end: true },
    ],
  },
  {
    title: 'Money movement',
    items: [
      { label: 'Payouts', to: '/console/payouts', icon: <ArrowLeftRight size={16} />, section: 'payouts' },
      { label: 'Bulk payouts', to: '/console/bulk', icon: <ClipboardCheck size={16} />, section: 'payouts', badge: 'approvals' },
      { label: 'Beneficiaries', to: '/console/beneficiaries', icon: <Building2 size={16} />, section: 'beneficiaries' },
      { label: 'Senders', to: '/console/senders', icon: <Users size={16} />, section: 'senders' },
    ],
  },
  {
    title: 'Treasury',
    items: [
      { label: 'Balances', to: '/console/balances', icon: <Landmark size={16} />, section: 'balances' },
      { label: 'FX', to: '/console/fx', icon: <LineChart size={16} />, section: 'fx' },
      { label: 'Reconciliation', to: '/console/reconciliation', icon: <Scale size={16} />, section: 'reconciliation' },
    ],
  },
  {
    title: 'Control',
    items: [
      { label: 'Compliance', to: '/console/compliance', icon: <ShieldCheck size={16} />, section: 'compliance', badge: 'screening' },
      { label: 'Reports', to: '/console/reports', icon: <FileText size={16} />, section: 'reports' },
      { label: 'Developers', to: '/console/developers', icon: <Code2 size={16} />, section: 'developers' },
      { label: 'Settings', to: '/console/settings', icon: <Settings size={16} />, section: 'settings' },
    ],
  },
];

export default function Sidebar() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const openHits = state.screeningHits.filter((h) => h.status === 'open').length;
  const pendingApprovals = state.batches.filter((b) => b.status === 'pending_approval').length;

  const signOut = () => {
    dispatch({ type: 'SIGN_OUT' });
    navigate('/');
  };

  const badgeCount = (badge?: NavItem['badge']) =>
    badge === 'screening' ? openHits : badge === 'approvals' ? pendingApprovals : 0;

  const Content = (
    <div className="flex flex-col h-full overflow-hidden">
      <div className={clsx('flex items-center gap-2.5 px-4 py-4 border-b border-brand-800/60 flex-shrink-0', collapsed && 'justify-center px-2')}>
        <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-[13px]">π</span>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-white font-bold text-[15px] leading-none tracking-tight">Pi42</div>
            <div className="text-brand-300 text-[10px] mt-1 tracking-wide uppercase">Console</div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-2" aria-label="Console navigation">
        {NAV.map((group) => {
          const visible = group.items.filter((i) => can(state.currentRole, i.section));
          if (!visible.length) return null;
          return (
            <div key={group.title} className="mb-1">
              {!collapsed && (
                <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-brand-400">
                  {group.title}
                </p>
              )}
              {visible.map((item) => {
                const count = badgeCount(item.badge);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      clsx(
                        'flex items-center gap-3 mx-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                        collapsed && 'justify-center',
                        isActive
                          ? 'bg-teal-600 text-white'
                          : 'text-brand-200 hover:bg-brand-800 hover:text-white',
                      )
                    }
                  >
                    <span className="flex-shrink-0">{item.icon}</span>
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {count > 0 && (
                          <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums">
                            {count}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}

        {/* Internal admin — Pi42 ops only, never a partner surface. */}
        {state.currentUserEmail.endsWith('@pi42.com') && (
          <div className="mt-3 pt-3 border-t border-brand-800/60">
            {!collapsed && (
              <p className="px-4 pt-1 pb-1 text-[10px] font-bold uppercase tracking-widest text-amber-500/80">
                Pi42 internal
              </p>
            )}
            <NavLink
              to="/internal/chain"
              onClick={() => setMobileOpen(false)}
              title={collapsed ? 'Chain view' : undefined}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 mx-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  collapsed && 'justify-center',
                  isActive ? 'bg-amber-600 text-white' : 'text-amber-400/80 hover:bg-brand-800 hover:text-amber-300',
                )
              }
            >
              <span className="flex-shrink-0"><Wrench size={16} /></span>
              {!collapsed && <span className="flex-1 truncate">Chain view</span>}
            </NavLink>
          </div>
        )}
      </nav>

      <div className="border-t border-brand-800/60 p-3 flex-shrink-0">
        {!collapsed && state.organisation && (
          <div className="px-2 py-2 mb-1">
            <p className="text-white text-sm font-semibold truncate">{state.organisation.displayName}</p>
            <p className="text-brand-400 text-xs truncate">{state.currentUserEmail}</p>
          </div>
        )}
        <button
          onClick={signOut}
          className={clsx(
            'flex items-center gap-2 text-brand-400 hover:text-red-400 hover:bg-brand-800 transition-colors text-sm rounded-lg px-2 py-2 w-full',
            collapsed && 'justify-center',
          )}
        >
          <LogOut size={16} />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <button
        className="md:hidden fixed top-3 left-3 z-50 bg-brand-900 text-white p-2 rounded-lg shadow-lg"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {mobileOpen && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMobileOpen(false)} />}

      <div
        className={clsx(
          'md:hidden fixed left-0 top-0 bottom-0 w-60 bg-brand-900 z-40 transform transition-transform shadow-2xl',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {Content}
      </div>

      <div
        className={clsx(
          'hidden md:flex flex-col bg-brand-900 transition-all duration-200 flex-shrink-0 relative',
          collapsed ? 'w-16' : 'w-56',
        )}
      >
        {Content}
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="absolute top-20 -right-3 bg-brand-800 border border-brand-700 rounded-full p-1 text-brand-300 hover:text-white z-10"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        >
          <ChevronRight size={12} className={clsx('transition-transform', !collapsed && 'rotate-180')} />
        </button>
      </div>
    </>
  );
}
