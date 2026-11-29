// History — its own page. Opens on a choice of two cards, SENDING and
// RECEIVING, and loads nothing until one is picked. The choice lives in
// the URL (?type=sending|receiving) so coming back from a slip returns
// to the same list. Each list is searchable and filterable by branch.
import React, { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import ErrorBanner from '../components/ErrorBanner';
import { Link, useSearchParams } from 'react-router-dom';
import { useBills } from '../hooks/useBills';
import { useDeliveries } from '../hooks/useDeliveries';
import { formatBillNumber } from '../lib/billNumber';
import { formatPKR } from '../lib/calculateTotal';
import { formatDisplayDate } from '../lib/dates';
import { BranchTabs, branchLabel, countByBranch, matchesBranch } from '../components/BranchFilter';
import Icon from '../components/Icon';
import { branches } from '../data/defaultPresets';
import DeliveryListItem from '../components/DeliveryListItem';
import { useToast } from '../components/Toast';
import IncrementalList from '../components/IncrementalList';

const TYPES = {
  sending: {
    title: 'Sending',
    ur: 'روانگی',
    desc: 'Bills for goods we sent out',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /><path d="M17 4l3 2-3 2" />
      </svg>
    ),
  },
  receiving: {
    title: 'Receiving',
    ur: 'موصولی',
    desc: 'Orders received from other companies',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" />
      </svg>
    ),
  },
};

function BranchSummary({ branchFilter, count, noun, amount }) {
  const b = branches.find((x) => x.id === branchFilter);
  return (
    <div className="branch-summary">
      <div>
        <div className="branch-summary-name">{b ? b.label : 'All Branches'}</div>
        <div className="branch-summary-sub">{b ? b.address : 'Combined history of every branch'}</div>
      </div>
      <div className="branch-summary-stats">
        <span className="num">{count} {noun}{count === 1 ? '' : 's'}</span>
        {amount !== undefined && <strong className="num">{formatPKR(amount)}</strong>}
      </div>
    </div>
  );
}

// Branch lives in the URL (?branch=...) so "Back" from a slip returns
// to the same branch tab.
function useBranchParam() {
  const [params, setParams] = useSearchParams();
  const value = params.get('branch') || 'all';
  const set = (b) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (b === 'all') next.delete('branch');
    else next.set('branch', b);
    return next;
  }, { replace: true });
  return [value, set, params];
}

// One bill row. Memoised: switching branch/tab never re-renders rows that
// didn't change.
const BillRow = memo(function BillRow({ b, backTo }) {
  return (
    <Link
      to={`/preview/${b.id}`}
      state={{ bill: b, from: 'history', backTo, backLabel: 'History' }}
      className="list-item bill-row"
    >
      <div className="bill-row-main">
        <div className="bill-row-top">
          <span className="bill-no">{formatBillNumber(b.billNumber)}</span>
          <span className="muted">{formatDisplayDate(b.date)}</span>
        </div>
        <div className="title">{b.senderName} → {b.receiverName}</div>
        <div className="subtitle">
          {b.destination} · {b.substanceType}
          {branchLabel(b.branchId) ? ` · ${branchLabel(b.branchId)}` : ''}
        </div>
      </div>
      <div className="amount num">{formatPKR(b.total)}</div>
    </Link>
  );
});

function SendingHistory() {
  const { loading, error, search, refresh } = useBills();
  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter, params] = useBranchParam();
  // The tab highlight follows the tap instantly; the list catches up a
  // frame later without blocking it (and only ~40 rows are drawn).
  const deferredBranch = useDeferredValue(branchFilter);
  const deferredQuery = useDeferredValue(query);
  const searched = useMemo(() => search(deferredQuery), [search, deferredQuery]);
  const counts = useMemo(() => countByBranch(searched), [searched]);
  const results = useMemo(() => searched.filter((b) => matchesBranch(deferredBranch, b.branchId)), [searched, deferredBranch]);
  const total = useMemo(() => results.reduce((sum, b) => sum + Number(b.total || 0), 0), [results]);
  const backTo = `/history?${params.toString()}`;

  return (
    <>
      <BranchTabs value={branchFilter} onChange={setBranchFilter} counts={counts} layoutId="hist-send-branch" />
      <div className="field search-field">
        <input
          type="search"
          placeholder="Search by bill #, sender, receiver, destination, substance…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {!loading && <BranchSummary branchFilter={deferredBranch} count={results.length} noun="bill" amount={total} />}

      <ErrorBanner message={error} onRetry={refresh} />
      {loading && <div className="page-skeleton" aria-label="Loading"><span /><span /><span /></div>}
      {!loading && results.length === 0 && <div className="empty-state">No matching bills found.</div>}

      <IncrementalList
        items={results}
        resetKey={`${deferredBranch}|${deferredQuery}`}
        renderItem={(b) => <BillRow key={b.id} b={b} backTo={backTo} />}
      />
    </>
  );
}

function ReceivingHistory() {
  const toast = useToast();
  const { deliveries, loading, error, search, markDelivered, markPending, refresh } = useDeliveries();
  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter] = useBranchParam();
  const deferredBranch = useDeferredValue(branchFilter);
  const deferredQuery = useDeferredValue(query);
  const searched = useMemo(() => search(deferredQuery, deliveries), [search, deferredQuery, deliveries]);
  const counts = useMemo(() => countByBranch(searched), [searched]);
  const results = useMemo(() => searched.filter((d) => matchesBranch(deferredBranch, d.branchId)), [searched, deferredBranch]);
  const pending = useMemo(() => results.filter((d) => d.status === 'pending').length, [results]);

  const onDelivered = useCallback(async (id) => {
    const res = await markDelivered(id);
    if (res.ok) toast.success('Marked delivered');
    else toast.error(res.reason);
  }, [markDelivered, toast]);
  const onPending = useCallback(async (id) => {
    const res = await markPending(id);
    if (res.ok) toast.info('Moved back to Pending');
    else toast.error(res.reason);
  }, [markPending, toast]);

  return (
    <>
      <BranchTabs value={branchFilter} onChange={setBranchFilter} counts={counts} layoutId="hist-recv-branch" />
      <div className="field search-field">
        <input
          type="search"
          placeholder="Search by receiver, phone, city, company…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {!loading && <BranchSummary branchFilter={deferredBranch} count={results.length} noun="order" />}
      {!loading && results.length > 0 && (
        <div className="list-summary">
          <span className="status-badge status-pending">{pending} pending</span>
          <span className="status-badge status-delivered">{results.length - pending} delivered</span>
        </div>
      )}

      <ErrorBanner message={error} onRetry={refresh} />
      {loading && <div className="page-skeleton" aria-label="Loading"><span /><span /><span /></div>}
      {!loading && results.length === 0 && (
        <div className="empty-state">
          {deferredBranch !== 'all' && deliveries.length > 0 ? 'No orders for this branch yet.' : 'No matching orders found.'}
        </div>
      )}

      <IncrementalList
        items={results}
        resetKey={`${deferredBranch}|${deferredQuery}`}
        renderItem={(d) => (
          <DeliveryListItem
            key={d.id}
            delivery={d}
            branchLabel={branchLabel(d.branchId)}
            onMarkDelivered={onDelivered}
            onMarkPending={onPending}
          />
        )}
      />
    </>
  );
}

export default function BillHistoryPage() {
  const [params, setParams] = useSearchParams();
  const type = TYPES[params.get('type')] ? params.get('type') : null;
  // Switching Sending <-> Receiving keeps the chosen branch.
  const choose = (t) => {
    const branch = params.get('branch');
    setParams(t ? { type: t, ...(branch ? { branch } : {}) } : {}, { replace: false });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          {type && (
            <button type="button" className="btn btn-soft btn-sm back-pill" onClick={() => choose(null)}>
              <Icon name="back" size={15} strokeWidth={2.6} /> All history
            </button>
          )}
          <h1 className="page-title">History{type ? ` · ${TYPES[type].title}` : ''}</h1>
          <p className="page-sub">{type ? TYPES[type].desc : 'Choose what you want to look through'}</p>
        </div>
      </header>

      {/* No exit animation: the next view appears immediately on tap. */}
        {!type ? (
          <motion.div
            key="choose"
            className="choice-grid"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {Object.entries(TYPES).map(([key, t], i) => (
              <motion.button
                key={key}
                type="button"
                className={`choice-card choice-${key}`}
                onClick={() => choose(key)}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.07, type: 'spring', bounce: 0, duration: 0.45 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className="choice-icon">{t.icon}</span>
                <span className="choice-title">{t.title} <span className="ur">{t.ur}</span></span>
                <span className="choice-desc">{t.desc}</span>
                <span className="choice-arrow" aria-hidden="true"><Icon name="arrowRight" size={18} /></span>
              </motion.button>
            ))}
          </motion.div>
        ) : (
          <>
            <div className="toolbar">
              <div className="segmented segmented-compact" role="tablist" aria-label="History type">
                {Object.entries(TYPES).map(([key, t]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={type === key}
                    className={`segment${type === key ? ' active' : ''}`}
                    onClick={() => choose(key)}
                  >
                    {type === key && <motion.span layoutId="hist-type" className="segment-pill" transition={{ type: 'spring', bounce: 0, duration: 0.22 }} />}
                    <span className="segment-label">{t.title}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Only the list cross-fades; data comes from the shared cache, so
                the other tab's list is ready the instant it's tapped. */}
            <motion.div key={type} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.14 }}>
              {type === 'sending' ? <SendingHistory /> : <ReceivingHistory />}
            </motion.div>
          </>
        )}

    </motion.div>
  );
}
