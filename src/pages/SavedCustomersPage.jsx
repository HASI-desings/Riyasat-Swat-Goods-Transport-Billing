// Screen 3 — list + add/edit/delete, searchable.
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useCustomers } from '../hooks/useCustomers';
import { useToast } from '../components/Toast';

export default function SavedCustomersPage() {
  const { customers, loading, error, addCustomer, updateCustomer, deleteCustomer } = useCustomers();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', defaultDestination: '' });

  const filtered = useMemo(() => {
    if (!query) return customers;
    const q = query.toLowerCase();
    return customers.filter((c) => c.name.toLowerCase().includes(q));
  }, [customers, query]);

  function openNew() {
    setEditing(null);
    setForm({ name: '', phone: '', defaultDestination: '' });
    setShowForm(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone || '', defaultDestination: c.default_destination || '' });
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const res = editing
      ? await updateCustomer(editing.id, {
          name: form.name,
          phone: form.phone || null,
          default_destination: form.defaultDestination || null,
        })
      : await addCustomer(form);
    if (res?.ok) toast.success(editing ? 'Customer updated' : 'Customer added');
    else toast.error(`Couldn't save — ${res?.reason || 'try again'}`);
    setShowForm(false);
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-sub">Saved senders, most used first</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openNew}>+ Add Customer</button>
      </header>

      <div className="field search-field">
        <input type="search" placeholder="Search customers…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {error && <div className="banner banner-error">{error}</div>}
      {loading && <div className="empty-state">Loading…</div>}
      {!loading && filtered.length === 0 && <div className="empty-state">No customers found.</div>}

      {filtered.map((c) => (
        <div key={c.id} className="list-item customer-row">
          <div onClick={() => openEdit(c)} style={{ cursor: 'pointer', flex: 1 }}>
            <div className="title">{c.name}</div>
            <div className="subtitle">
              {c.phone || 'No phone'}{c.default_destination ? ` · ${c.default_destination}` : ''} · used {c.times_used || 0}×
            </div>
          </div>
          <button
            className="btn btn-danger btn-sm"
            onClick={async () => {
              const res = await deleteCustomer(c.id);
              if (res.ok) toast.success(`${c.name} deleted`);
              else toast.error(`Couldn't delete — ${res.reason}`);
            }}
          >
            Delete
          </button>
        </div>
      ))}

      {showForm && (
        <div className="sheet-backdrop" onClick={() => setShowForm(false)}>
          <motion.form
            className="sheet"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
          >
            <div className="sheet-grip" aria-hidden="true" />
            <h2>{editing ? 'Edit Customer' : 'Add Customer'}</h2>
            <div className="field">
              <label>Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>Phone (optional)</label>
              <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Default Destination (optional)</label>
              <input type="text" value={form.defaultDestination} onChange={(e) => setForm({ ...form, defaultDestination: e.target.value })} />
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </motion.form>
        </div>
      )}
    </motion.div>
  );
}
