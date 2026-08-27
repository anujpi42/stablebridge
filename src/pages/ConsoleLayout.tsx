import React from 'react';
import { Outlet } from 'react-router-dom';
import clsx from 'clsx';
import { Clock, FlaskConical, Radio } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { useApp } from '../context/AppContext';
import { ALL_ROLES } from '../lib/permissions';
import { ROLES } from '../types';
import { zoneLabel } from '../lib/time';

/**
 * PRD §5 — "Sandbox versus production is a global environment switch in the top
 * bar with an unmissable visual treatment — a coloured band across the entire
 * viewport in sandbox, not a small badge. Partners will send real money by
 * accident otherwise."
 */
function EnvironmentBand() {
  const { state, dispatch } = useApp();
  if (state.environment !== 'sandbox') return null;

  return (
    <div className="bg-amber-400 text-amber-950 flex-shrink-0">
      <div className="px-4 py-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        <FlaskConical size={14} className="flex-shrink-0" />
        <span className="text-[13px] font-bold tracking-wide uppercase">Sandbox</span>
        <span className="text-[13px]">
          No real money moves. Data here is seeded and resets when you sign out.
        </span>
        <button
          onClick={() => dispatch({ type: 'SET_ENVIRONMENT', environment: 'production' })}
          className="text-[12px] font-bold underline underline-offset-2 hover:text-amber-800"
        >
          Switch to production
        </button>
      </div>
    </div>
  );
}

export default function ConsoleLayout() {
  const { state, dispatch } = useApp();
  const org = state.organisation;
  const isSandbox = state.environment === 'sandbox';

  return (
    <div
      className={clsx(
        'flex flex-col h-screen overflow-hidden',
        // A ring around the whole viewport reinforces the band — PRD §5.
        isSandbox && 'ring-4 ring-inset ring-amber-400',
      )}
    >
      <EnvironmentBand />

      <div className="flex flex-1 overflow-hidden bg-slate-50">
        <Sidebar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="bg-white border-b border-slate-200 px-4 md:px-6 py-2.5 flex items-center justify-between gap-4 flex-shrink-0">
            <div className="flex items-center gap-3 min-w-0 pl-10 md:pl-0">
              {/* Environment switch */}
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                {(['sandbox', 'production'] as const).map((env) => (
                  <button
                    key={env}
                    onClick={() => dispatch({ type: 'SET_ENVIRONMENT', environment: env })}
                    className={clsx(
                      'px-2.5 py-1 text-xs font-semibold rounded-md transition-colors capitalize inline-flex items-center gap-1.5',
                      state.environment === env
                        ? env === 'sandbox'
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-brand-900 text-white'
                        : 'text-slate-500 hover:text-slate-800',
                    )}
                  >
                    {env === 'sandbox' ? <FlaskConical size={11} /> : <Radio size={11} />}
                    {env}
                  </button>
                ))}
              </div>

              {org && !org.productionEnabled && state.environment === 'production' && (
                <span className="hidden lg:inline text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 font-medium">
                  Production keys pending KYB approval
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 md:gap-3">
              {/* Timezone toggle — PRD §8.3 */}
              <button
                onClick={() =>
                  dispatch({ type: 'SET_TIMEZONE', mode: state.timezoneMode === 'ist' ? 'local' : 'ist' })
                }
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                title="Times are shown in this zone. The payout leg is Indian, so IST is offered as a toggle."
              >
                <Clock size={12} />
                {state.timezoneMode === 'ist' ? 'IST' : zoneLabel('local')}
              </button>

              {/* Role switcher — a demo affordance for the permissions matrix. */}
              <label className="hidden md:flex items-center gap-1.5 text-xs text-slate-500">
                <span className="sr-only">Viewing as role</span>
                <select
                  value={state.currentRole}
                  onChange={(e) => dispatch({ type: 'SET_ROLE', role: e.target.value as typeof state.currentRole })}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  title="Preview the Console as a different role. Permissions are enforced server-side in a real deployment."
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>Viewing as {ROLES[r].label}</option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-2.5 pl-1">
                <div className="w-7 h-7 bg-brand-900 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-[11px] font-bold">
                    {org?.displayName?.charAt(0).toUpperCase() ?? 'P'}
                  </span>
                </div>
                <div className="hidden lg:block leading-tight">
                  <div className="text-[13px] font-semibold text-slate-800">{org?.displayName}</div>
                  <div className="text-[11px] text-slate-500">{ROLES[state.currentRole].label}</div>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
