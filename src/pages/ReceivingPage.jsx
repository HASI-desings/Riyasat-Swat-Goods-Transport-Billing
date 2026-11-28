// Receiving terminal — the reverse of our own outgoing bill system.
// Other transport companies deliver goods TO Lahore for us to hand over;
// this page logs each item received and tracks it until it's handed to
// the customer.
//
// Tabs: "Add to Inventory" (default) and "Inventory". Inventory has three
// sub-tabs — All Orders / Pending / Delivered. Marking an order Delivered
// moves it from Pending to Delivered instantly. The full browsable record
// of everything received also lives under History -> Receiving.
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useDeliveries } from '../hooks/useDeliveries';
import { useSettings } from '../hooks/useSettings';
import DeliveryForm from '../components/DeliveryForm';
import DeliveryListItem from '../components/DeliveryListItem';
import { useToast } from '../components/Toast';

const TABS = [
  { id: 'add', label: 'Add to Inventory', ur: 'اندراج' },
  { id: 'inventory', label: 'Inventory', ur: 'انوینٹری' },
];

const FILTERS = [
  { id: 'all', label: 'All Orders' },
  { id: 'pending', label: 'Pending' },
  { id: 'delivered', label: 'Delivered' },
];

const tabMotion = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.18 },
};

export default function ReceivingPage({ branch }) {
  const [tab, setTab] = useState('add');
  const [filter, setFilter] = useState('pending');
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();
  const { deliveries, inventory, delivered, loading, error, addDelivery, markDelivered, markPending, search } = useDeliveries();
  const { presets } = useSettings();

  const lists = { all: deliveries, pending: inventory, delivered };
  const counts = { all: deliveries.length, pending: inventory.length, delivered: delivered.length };
  const list = lists[filter];
  const results = useMemo(() => search(query, list), [search, query, list]);

  async function handleAdd(delivery) {
    setSubmitting(true);
    try {
      const res = await addDelivery(delivery);
      if (res.ok) {
        toast.success(`Added — ${delivery.receiverName} is now in inventory`);
        setFilter('pending');
        setTab('inventory');
      } else {
        toast.error(res.reason);
      }
      return res;
    } finally {
      // Always clears, even on an unexpected error — the button must
      // never get stuck on "Saving…" with no way forward.
      setSubmitting(false);
    }
  }

  async function handleMarkDelivered(id) {
    const d = deliveries.find((x) => x.id === id);
    const res = await markDelivered(id);
    if (res.ok) toast.success(`${d?.receiverName || 'Order'} marked delivered`);
    else toast.error("Couldn't update — check your connection");
  }

  async function handleMarkPending(id) {
    const res = await markPending(id);
    if (res.ok) toast.info('Moved back to Pending');
    else toast.error("Couldn't update — check your connection");
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Receiving <span className="ur">/ موصولی</span></h1>
          <p className="page-sub">Goods arriving from other companies, until they're handed over</p>
        </div>
      </header>

      <div className="segmented" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`segment${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
            type="button"
          >
            {tab === t.id && <motion.span layoutId="recv-tab" className="segment-pill" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} />}
            <span className="segment-label">
              {t.label} <span className="ur">/ {t.ur}</span>
              {t.id === 'inventory' && inventory.length > 0 && <span className="count-chip">{inventory.length}</span>}
            </span>
          </button>
        ))}
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <AnimatePresence mode="wait">
        {tab === 'add' ? (
          <motion.div key="add" {...tabMotion}>
            <DeliveryForm presets={presets} onSubmit={handleAdd} submitting={submitting} branchId={branch?.id} />
          </motion.div>
        ) : (
          <motion.div key="inventory" {...tabMotion}>
            <div className="filter-tabs" role="tablist">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  className={`filter-tab filter-${f.id}${filter === f.id ? ' active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                  <span className="count-chip">{counts[f.id]}</span>
                </button>
              ))}
            </div>

            <div className="field search-field">
              <input
                type="search"
                placeholder="Search by receiver, phone, city, company…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {loading && <div className="empty-state">Loading…</div>}
            {!loading && results.length === 0 && (
              <div className="empty-state">
                {query
                  ? 'No matching orders found.'
                  : filter === 'pending'
                    ? 'Nothing waiting in inventory.'
                    : filter === 'delivered'
                      ? 'No delivered orders yet.'
                      : 'No orders logged yet.'}
              </div>
            )}

            <motion.div layout className="list">
              <AnimatePresence initial={false}>
                {results.map((d) => (
                  <motion.div
                    key={d.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                  >
                    <DeliveryListItem delivery={d} onMarkDelivered={handleMarkDelivered} onMarkPending={handleMarkPending} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
