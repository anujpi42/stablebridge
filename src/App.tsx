import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';

import Landing from './pages/Landing';
import Onboarding from './pages/Onboarding';
import ConsoleLayout from './pages/ConsoleLayout';

import Home from './pages/console/Home';
import Payouts from './pages/console/Payouts';
import PayoutDetail from './pages/console/PayoutDetail';
import NewPayout from './pages/console/NewPayout';
import BulkPayouts from './pages/console/BulkPayouts';
import Beneficiaries from './pages/console/Beneficiaries';
import Senders from './pages/console/Senders';
import Balances from './pages/console/Balances';
import Fx from './pages/console/Fx';
import Compliance from './pages/console/Compliance';
import Reconciliation from './pages/console/Reconciliation';
import Reports from './pages/console/Reports';
import Developers from './pages/console/Developers';
import Settings from './pages/console/Settings';

import ChainView from './pages/internal/ChainView';

/**
 * Blocks a redirect decision until the session has been read from storage.
 * Without this, a hard load of a deep link — including the shareable filtered
 * payout URLs of PRD §6.3 — bounces to the landing page before restore runs.
 */
function Hydrating() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-slate-200 border-t-brand-700 rounded-full animate-spin" />
      <span className="sr-only">Restoring your session</span>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { state } = useApp();
  if (!state.hydrated) return <Hydrating />;
  if (!state.authenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { state } = useApp();

  if (!state.hydrated) return <Hydrating />;

  return (
    <Routes>
      <Route path="/" element={state.authenticated ? <Navigate to="/console" replace /> : <Landing />} />
      <Route
        path="/signup"
        element={state.authenticated ? <Navigate to="/console" replace /> : <Onboarding />}
      />

      <Route path="/console" element={<RequireAuth><ConsoleLayout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="payouts" element={<Payouts />} />
        <Route path="payouts/new" element={<NewPayout />} />
        <Route path="payouts/:payoutId" element={<PayoutDetail />} />
        <Route path="bulk" element={<BulkPayouts />} />
        <Route path="beneficiaries" element={<Beneficiaries />} />
        <Route path="senders" element={<Senders />} />
        <Route path="balances" element={<Balances />} />
        <Route path="fx" element={<Fx />} />
        <Route path="compliance" element={<Compliance />} />
        <Route path="reconciliation" element={<Reconciliation />} />
        <Route path="reports" element={<Reports />} />
        <Route path="developers" element={<Developers />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Pi42 internal — not a partner surface. */}
      <Route path="/internal/chain" element={<RequireAuth><ChainView /></RequireAuth>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
