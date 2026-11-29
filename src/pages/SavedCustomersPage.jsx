// Screen 3 — list + add/edit/delete, searchable.
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useCustomers } from '../hooks/useCustomers';
import { useToast } from '../components/Toast';
import ErrorBanner from '../components/ErrorBanner';
import GuardedInput from '../components/GuardedInput';
import PhoneField from '../components/PhoneField';
import FieldError from '../components/FieldError';
import Icon from '../components/Icon';
import { sanitizePhone, validatePhone } from '../lib/validateBill';
import { sanitizeName } from '../lib/inputFormat';

export default function SavedCustomersPage() {
  const { customers, loading, error, refresh, addCustomer, updateCustomer, deleteCustomer } = useCustomers();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', defaultDestination: '' });
  const [formErrors, setFormErrors] = useState({});

  const filtered = useMemo(() => {
    if (!query) return customers;
    const q = query.toLowerCase();
    return customers.filter((c) => c.name.toLowerCase().includes(q));
  }, [customers, query]);

  function openNew() {
    setEditing(null);
    setFormErrors({});
    setForm({ name: '', phone: '', defaultDestination: '' });
    setShowForm(true);
  }

  function openEdit(c) {
    setEditing(c);
    setFormErrors({});
    // Older records may hold "0345-1234567" or digits in names — clean them.
    setForm({ name: sanitizeName(c.name), phone: sanitizePhone(c.phone || ''), defaultDestination: c.default_destination || '' });
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (form.phone) {
      const pe = validatePhone(form.phone);
      if (pe) errs.phone = pe;
    }
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    const res = editing
      ? await updateCustomer(editing.id, {
          name: form.name,
          phone: form.phone || null,
          default_destination: form.defaultDestination || null,
        })
      : await addCustomer(form);
    if (res?.ok) toast.success(editing ? 'Customer updated' : 'Customer added');
    else toast.error(res?.reason || "Couldn't save right now. Please try again.");
    setShowForm(false);
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-sub">Saved senders, most used first</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openNew}><Icon name="plus" size={16} strokeWidth={2.6} /> Add Customer</button>
      </header>

      <div className="field search-field">
        <input type="search" placeholder="Search customers…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <ErrorBanner message={error} onRetry={refresh} />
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
          <div className="row-actions">
            <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`}>
              <Icon name="edit" size={16} />
            </button>
            <button
              type="button"
              className="btn btn-danger btn-icon btn-sm"
              aria-label={`Delete ${c.name}`}
              onClick={async () => {
                if (!window.confirm(`Delete customer "${c.name}"?`)) return;
                const res = await deleteCustomer(c.id);
                if (res.ok) toast.success(`${c.name} deleted`);
                else toast.error(res.reason);
              }}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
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
            <div className={`field${formErrors.name ? ' has-error' : ''}`}>
              <label htmlFor="cust-name">Name <b className="req">*</b></label>
              <GuardedInput
                kind="name"
                field="cust-name"
                value={form.name}
                aria-invalid={!!formErrors.name}
                onChange={(v) => { setForm({ ...form, name: v }); if (formErrors.name && v.trim()) setFormErrors({ ...formErrors, name: null }); }}
              />
              <FieldError message={formErrors.name} />
            </div>
            <PhoneField
              field="cust-phone"
              label="Mobile (optional)"
              value={form.phone}
              error={formErrors.phone}
              onChange={(v) => { setForm({ ...form, phone: v }); if (formErrors.phone && !validatePhone(v)) setFormErrors({ ...formErrors, phone: null }); }}
            />
            <div className="field">
              <label htmlFor="cust-dest">Default Destination (optional)</label>
              <input id="cust-dest" type="text" value={form.defaultDestination} onChange={(e) => setForm({ ...form, defaultDestination: e.target.value })} />
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary"><Icon name="check" size={17} /> Save</button>
            </div>
          </motion.form>
        </div>
      )}
    </motion.div>
  );
}
