import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Landing from './pages/Landing';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Overview from './pages/dashboard/Overview';
import Customers from './pages/dashboard/Customers';
import Transactions from './pages/dashboard/Transactions';
import Settings from './pages/dashboard/Settings';
import Compliance from './pages/dashboard/Compliance';
import Wallets from './pages/dashboard/Wallets';
import BulkPayments from './pages/dashboard/BulkPayments';
import Team from './pages/dashboard/Team';
import AuditLogs from './pages/dashboard/AuditLogs';
import Beneficiaries from './pages/dashboard/Beneficiaries';
import Reports from './pages/dashboard/Reports';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { state } = useApp();
  if (!state.isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { state } = useApp();
  return (
    <Routes>
      <Route path="/" element={state.isAuthenticated ? <Navigate to="/dashboard" replace /> : <Landing />} />
      <Route path="/onboarding" element={state.isAuthenticated ? <Navigate to="/dashboard" replace /> : <Onboarding />} />
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>}>
        <Route index element={<Overview />} />
        <Route path="customers" element={<Customers />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="compliance" element={<Compliance />} />
        <Route path="wallets" element={<Wallets />} />
        <Route path="bulk-payments" element={<BulkPayments />} />
        <Route path="beneficiaries" element={<Beneficiaries />} />
        <Route path="reports" element={<Reports />} />
        <Route path="team" element={<Team />} />
        <Route path="audit-logs" element={<AuditLogs />} />
        <Route path="settings" element={<Settings />} />
      </Route>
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
