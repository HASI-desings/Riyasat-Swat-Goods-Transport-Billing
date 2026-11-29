import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { credentialsMissing, supabase } from './lib/supabaseClient';
import { useBranch } from './hooks/useBranch';
import BranchSelector from './components/BranchSelector';
import AdminLogin from './components/AdminLogin';
import NewBillPage from './pages/NewBillPage';
import { prefetchAll } from './lib/store';
import { billsResource } from './hooks/useBills';
import { deliveriesResource } from './hooks/useDeliveries';
import { customersResource } from './hooks/useCustomers';
import { settingsResource } from './hooks/useSettings';
import { expensesResource } from './hooks/useExpenses';

// Pages other than New Bill load on demand (smaller first download), and
// are pre-loaded in the background right after sign-in so switching tabs
// never waits.
const pageLoaders = {
  slip: () => import('./pages/SlipPreviewPage'),
  customers: () => import('./pages/SavedCustomersPage'),
  history: () => import('./pages/BillHistoryPage'),
  settings: () => import('./pages/SettingsPage'),
  receiving: () => import('./pages/ReceivingPage'),
  revenue: () => import('./pages/RevenuePage'),
};
const SlipPreviewPage = lazy(pageLoaders.slip);
const SavedCustomersPage = lazy(pageLoaders.customers);
const BillHistoryPage = lazy(pageLoaders.history);
const SettingsPage = lazy(pageLoaders.settings);
const ReceivingPage = lazy(pageLoaders.receiving);
const RevenuePage = lazy(pageLoaders.revenue);

function whenIdle(fn) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 1500 });
  else setTimeout(fn, 300);
}

const ICONS = {
  bill: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 2h9l3 3v17H6z" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  ),
  customers: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="8" r="3" />
      <path d="M2 20c0-3.3 3.1-6 7-6s7 2.7 7 6" />
      <circle cx="17" cy="8" r="2.5" />
      <path d="M17 14c2.8.4 5 2.6 5 5" />
    </svg>
  ),
  history: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
      <path d="M12 7v5l4 2" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.6 1z" />
    </svg>
  ),
  revenue: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 20h18" />
      <path d="M6 16v-4M11 16V8M16 16v-6" />
      <path d="M4 9l5-4 4 3 7-5" />
    </svg>
  ),
  receiving: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 8 12 3 3 8" />
      <path d="M21 8v8l-9 5-9-5V8" />
      <path d="M3 8l9 5 9-5" />
      <path d="M12 13v8" />
    </svg>
  ),
};

// Navigation order: New Bill -> Receiving -> History -> Revenue -> Customers -> Settings
const NAV = [
  { to: '/', label: 'New Bill', icon: 'bill', end: true },
  { to: '/receiving', label: 'Receiving', icon: 'receiving' },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/revenue', label: 'Revenue', icon: 'revenue' },
  { to: '/customers', label: 'Customers', icon: 'customers' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

// Rendered twice: in the header on laptop/desktop, and as the bottom tab
// bar on mobile — CSS shows exactly one of them per screen size.
function NavLinks() {
  return NAV.map((n) => (
    <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}>
      {ICONS[n.icon]}
      <span className="tab-label">{n.label}</span>
    </NavLink>
  ));
}

// Shown only if the app was deployed without its connection settings.
// Worded for the person using the app, not for a developer.
function SetupErrorScreen() {
  return (
    <div className="center-screen">
      <div className="card login-card">
        <span className="brand-mark login-mark" aria-hidden="true">RS</span>
        <h2>Can't open the app right now</h2>
        <p className="sheet-lead">Please check your internet connection and try again. If this keeps happening, contact the person who set up this app.</p>
        <button className="btn btn-primary btn-lg btn-block" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    </div>
  );
}

function PageFallback() {
  return <div className="page-skeleton" aria-hidden="true"><span /><span /><span /></div>;
}

export default function App() {
  const { branch, needsSelection, branches, selectBranch } = useBranch();
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    if (credentialsMissing) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Signed in: warm every data cache and every page in the background, so
  // nothing the admin taps has to wait. (The old blocking "connection
  // check" is gone — it made the app unusable offline.)
  const signedIn = !!session;
  useEffect(() => {
    if (!signedIn) return;
    prefetchAll([billsResource, deliveriesResource, customersResource, settingsResource, expensesResource]);
    whenIdle(() => Object.values(pageLoaders).forEach((load) => load()));
  }, [signedIn]);

  if (credentialsMissing) return <SetupErrorScreen />;
  if (session === undefined) return null; // brief check, avoids a login flash
  if (!session) return <AdminLogin onSignedIn={setSession} />;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">RS</span>
          <span className="brand-text">
            <span className="brand-name">Riyasat Swat Goods Transport</span>
            <span className="brand-branch">{branch ? `${branch.label} — ${branch.address}` : 'Select branch'}</span>
          </span>
        </div>
        <nav className="top-nav" aria-label="Main">
          <NavLinks />
        </nav>
      </header>

      <main className="app-main">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<NewBillPage branch={branch} />} />
            <Route path="/preview/:billId" element={<SlipPreviewPage branch={branch} />} />
            <Route path="/customers" element={<SavedCustomersPage />} />
            <Route path="/history" element={<BillHistoryPage branch={branch} />} />
            <Route path="/settings" element={<SettingsPage branches={branches} selectBranch={selectBranch} currentBranchId={branch?.id} />} />
            <Route path="/receiving" element={<ReceivingPage branch={branch} />} />
            <Route path="/revenue" element={<RevenuePage branch={branch} />} />
          </Routes>
        </Suspense>
      </main>

      <nav className="tab-bar" aria-label="Main">
        <NavLinks />
      </nav>

      {needsSelection && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <BranchSelector branches={branches} onSelect={selectBranch} />
        </motion.div>
      )}
    </div>
  );
}
