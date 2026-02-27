import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, ArrowLeftRight, Settings, ChevronRight,
  LogOut, Wallet, ShieldCheck, FileText, UserPlus, ClipboardList,
  AlertTriangle, Menu, X, Layers, Building2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCrypto } from '../utils/helpers';
import clsx from 'clsx';

const NAV_GROUPS = [
  {
    title: 'Main',
    items: [
      { label: 'Overview', to: '/dashboard', icon: <LayoutDashboard size={16} />, exact: true },
      { label: 'Transactions', to: '/dashboard/transactions', icon: <ArrowLeftRight size={16} /> },
      { label: 'Bulk Payments', to: '/dashboard/bulk-payments', icon: <Layers size={16} /> },
    ],
  },
  {
    title: 'Users',
    items: [
      { label: 'Customers', to: '/dashboard/customers', icon: <Users size={16} /> },
      { label: 'Beneficiaries', to: '/dashboard/beneficiaries', icon: <Building2 size={16} /> },
    ],
  },
  {
    title: 'Compliance',
    items: [
      { label: 'Compliance', to: '/dashboard/compliance', icon: <ShieldCheck size={16} /> },
      { label: 'Wallets', to: '/dashboard/wallets', icon: <Wallet size={16} /> },
    ],
  },
  {
    title: 'Reports & Admin',
    items: [
      { label: 'Reports', to: '/dashboard/reports', icon: <FileText size={16} /> },
      { label: 'Team', to: '/dashboard/team', icon: <UserPlus size={16} /> },
      { label: 'Audit Logs', to: '/dashboard/audit-logs', icon: <ClipboardList size={16} /> },
      { label: 'Settings & API', to: '/dashboard/settings', icon: <Settings size={16} /> },
    ],
  },
];

export default function Sidebar() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const lowBalance = (state.merchant?.poolBalance ?? 0) < 500;
  const pendingKYT = state.kytResults?.filter(k => k.requiresReview).length || 0;

  const handleLogout = () => {
    dispatch({ type: 'LOGOUT' });
    navigate('/');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Logo */}
      <div className={clsx('flex items-center gap-3 px-4 py-5 border-b border-brand-800 flex-shrink-0', collapsed && 'justify-center px-2')}>
        <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-sm">SB</span>
        </div>
        {!collapsed && <span className="text-white font-bold text-lg tracking-tight">StableBridge</span>}
      </div>

      {/* Pool Balance */}
      {!collapsed && (
        <div className={clsx('mx-3 mt-4 rounded-xl p-3 flex-shrink-0', lowBalance ? 'bg-red-900/40 border border-red-700' : 'bg-brand-800')}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-brand-300 text-xs font-medium">Pool Balance</span>
            {lowBalance && <AlertTriangle size={12} className="text-red-400" />}
          </div>
          <p className={clsx('text-base font-bold', lowBalance ? 'text-red-300' : 'text-white')}>
            {formatCrypto(state.merchant?.poolBalance ?? 0, 'USDT')}
          </p>
          {lowBalance && <p className="text-red-400 text-xs mt-0.5">Low balance — top up</p>}
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 space-y-0.5">
        {NAV_GROUPS.map(group => (
          <div key={group.title}>
            {!collapsed && (
              <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-brand-400">{group.title}</p>
            )}
            {group.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={!!item.exact}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 mx-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    collapsed && 'justify-center',
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-brand-300 hover:bg-brand-800 hover:text-white'
                  )
                }
              >
                <span className="flex-shrink-0">{item.icon}</span>
                {!collapsed && (
                  <>
                    <span className="flex-1">{item.label}</span>
                    {item.label === 'Compliance' && pendingKYT > 0 && (
                      <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{pendingKYT}</span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={clsx('border-t border-brand-800 p-3 flex-shrink-0', collapsed ? 'flex flex-col items-center gap-2' : '')}>
        {!collapsed && state.merchant && (
          <div className="px-2 py-2 mb-1">
            <p className="text-white text-sm font-medium truncate">{state.merchant.companyName}</p>
            <p className="text-brand-400 text-xs truncate">{state.merchant.email}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={clsx(
            'flex items-center gap-2 text-brand-400 hover:text-red-400 transition-colors text-sm rounded-lg px-2 py-2 hover:bg-brand-800 w-full',
            collapsed && 'justify-center'
          )}
        >
          <LogOut size={16} />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        className="md:hidden fixed top-4 left-4 z-50 bg-brand-900 text-white p-2 rounded-lg shadow-lg"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile sidebar */}
      <div className={clsx(
        'md:hidden fixed left-0 top-0 bottom-0 w-60 bg-brand-900 z-40 transform transition-transform shadow-2xl',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <SidebarContent />
      </div>

      {/* Desktop sidebar */}
      <div className={clsx(
        'hidden md:flex flex-col bg-brand-900 transition-all duration-200 flex-shrink-0 relative',
        collapsed ? 'w-16' : 'w-56'
      )}>
        <SidebarContent />
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute top-1/2 -right-3 bg-brand-800 border border-brand-700 rounded-full p-1 text-brand-400 hover:text-white z-10 hidden md:flex"
        >
          <ChevronRight size={12} className={clsx('transition-transform', collapsed ? '' : 'rotate-180')} />
        </button>
      </div>
    </>
  );
}
