import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useApp } from '../context/AppContext';
import { Bell, ChevronDown } from 'lucide-react';

export default function Dashboard() {
  const { state } = useApp();
  const merchant = state.merchant;

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {merchant?.tier === 'starter' ? 'Starter' : merchant?.tier === 'growth' ? 'Growth' : 'Enterprise'} Plan
            </span>
            <span className="w-1 h-1 bg-slate-300 rounded-full" />
            <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              ● KYB Approved
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button className="relative text-slate-400 hover:text-slate-600 transition-colors">
              <Bell size={18} />
            </button>
            <div className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 px-2 py-1 rounded-lg transition-colors">
              <div className="w-8 h-8 bg-brand-900 rounded-full flex items-center justify-center">
                <span className="text-white text-xs font-bold">
                  {merchant?.companyName?.charAt(0).toUpperCase() || 'M'}
                </span>
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold text-slate-800 leading-none">{merchant?.companyName}</div>
                <div className="text-xs text-slate-500 mt-0.5">{merchant?.email}</div>
              </div>
              <ChevronDown size={14} className="text-slate-400" />
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
