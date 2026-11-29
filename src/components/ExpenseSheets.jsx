// Bottom sheets for adding/editing expenses on the Revenue page:
//   ExpenseSheet   — one-off: labour cost, toll, kharcha, advance
//   RecurringSheet — default recurring: rent, bills, WiFi... with a frequency
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import DatePicker from './DatePicker';
import FieldError from './FieldError';
import GuardedInput from './GuardedInput';
import { branches } from '../data/defaultPresets';
import { EXPENSE_CATEGORIES, FREQUENCIES } from '../lib/revenue';
import { todayISO } from '../lib/dates';
import Icon from './Icon';

const RECURRING_PRESETS = ['Rent', 'Electricity bill', 'Gas bill', 'WiFi', 'Salaries'];

function Sheet({ title, onClose, onSubmit, children, submitLabel, saving, onDelete }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <motion.form
        className="sheet sheet-scroll"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
        noValidate
      >
        <div className="sheet-grip" aria-hidden="true" />
        <h2>{title}</h2>
        {children}
        <div className="sheet-actions">
          {onDelete && (
            <button type="button" className="btn btn-danger btn-icon" onClick={onDelete} aria-label="Delete">
              <Icon name="trash" />
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className={`btn btn-primary${saving ? ' is-loading' : ''}`}>
            {saving ? 'Saving…' : submitLabel}
          </button>
        </div>
      </motion.form>
    </div>
  );
}

function AmountInput({ value, onChange, error }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor="exp-amount">Amount (PKR) <b className="req">*</b></label>
      <div className="input-prefix">
        <span>Rs.</span>
        <GuardedInput kind="decimal" field="exp-amount" value={value} placeholder="0" aria-invalid={!!error} onChange={onChange} />
      </div>
      <FieldError message={error} />
    </div>
  );
}

function BranchSelect({ value, onChange }) {
  return (
    <div className="field">
      <label htmlFor="exp-branch">Branch <b className="req">*</b></label>
      <div className="select-wrap">
        <select id="exp-branch" value={value} onChange={(e) => onChange(e.target.value)}>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.label} — {b.address}</option>)}
        </select>
      </div>
    </div>
  );
}

export function ExpenseSheet({ initial, defaultBranchId, onSave, onDelete, onClose }) {
  const [form, setForm] = useState(() => ({
    category: initial?.category || 'kharcha',
    amount: initial ? String(initial.amount) : '',
    date: initial?.date || todayISO(),
    note: initial?.note || '',
    branchId: initial?.branchId || defaultBranchId || branches[0].id,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: null }));
  };

  async function submit() {
    if (saving) return;
    const errs = {};
    if (!(Number(form.amount) > 0)) errs.amount = 'Enter an amount above 0';
    if (!form.date) errs.date = 'Pick a date';
    else if (form.date > todayISO()) errs.date = 'Date can’t be in the future';
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      title={initial ? 'Edit expense' : 'Add expense'}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={initial ? 'Save changes' : 'Add expense'}
      saving={saving}
      onDelete={initial ? onDelete : undefined}
    >
      <div className="field">
        <label>Category <b className="req">*</b></label>
        <div className="chip-group" role="radiogroup">
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={form.category === c.id}
              className={`chip cat-${c.id}${form.category === c.id ? ' active' : ''}`}
              onClick={() => set('category', c.id)}
            >
              {c.label} <span className="ur">{c.ur}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="field-row">
        <AmountInput value={form.amount} onChange={(v) => set('amount', v)} error={errors.amount} />
        <DatePicker field="exp-date" label={<>Date <b className="req">*</b></>} value={form.date} error={errors.date} onChange={(v) => set('date', v)} />
      </div>
      <BranchSelect value={form.branchId} onChange={(v) => set('branchId', v)} />
      <div className="field">
        <label htmlFor="exp-note">Note (optional)</label>
        <input id="exp-note" type="text" value={form.note} placeholder="e.g. Loading crew, Motorway toll" onChange={(e) => set('note', e.target.value)} />
      </div>
    </Sheet>
  );
}

export function RecurringSheet({ initial, defaultBranchId, onSave, onDelete, onClose }) {
  const [form, setForm] = useState(() => ({
    name: initial?.name || '',
    amount: initial ? String(initial.amount) : '',
    frequency: initial?.frequency || 'monthly',
    startDate: initial?.startDate || todayISO(),
    note: initial?.note || '',
    branchId: initial?.branchId || defaultBranchId || branches[0].id,
    active: initial ? initial.active : true,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: null }));
  };

  async function submit() {
    if (saving) return;
    const errs = {};
    if (!form.name.trim()) errs.name = 'Give it a name';
    if (!(Number(form.amount) > 0)) errs.amount = 'Enter an amount above 0';
    if (form.startDate > todayISO()) errs.startDate = 'Start date can’t be in the future';
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      title={initial ? 'Edit recurring expense' : 'New recurring expense'}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={initial ? 'Save changes' : 'Add recurring'}
      saving={saving}
      onDelete={initial ? onDelete : undefined}
    >
      <div className={`field${errors.name ? ' has-error' : ''}`}>
        <label htmlFor="rec-name">Name <b className="req">*</b></label>
        <input id="rec-name" type="text" value={form.name} placeholder="e.g. Rent" aria-invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} />
        <div className="chip-group chip-group-sm">
          {RECURRING_PRESETS.map((p) => (
            <button key={p} type="button" className={`chip${form.name === p ? ' active' : ''}`} onClick={() => set('name', p)}>{p}</button>
          ))}
        </div>
        <FieldError message={errors.name} />
      </div>
      <div className="field-row">
        <AmountInput value={form.amount} onChange={(v) => set('amount', v)} error={errors.amount} />
        <div className="field">
          <label htmlFor="rec-freq">Repeats <b className="req">*</b></label>
          <div className="select-wrap">
            <select id="rec-freq" value={form.frequency} onChange={(e) => set('frequency', e.target.value)}>
              {FREQUENCIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>
        </div>
      </div>
      <DatePicker field="rec-start" label="Starts from" value={form.startDate} error={errors.startDate} onChange={(v) => set('startDate', v)} />
      <BranchSelect value={form.branchId} onChange={(v) => set('branchId', v)} />
      <div className="field">
        <label htmlFor="rec-note">Note (optional)</label>
        <input id="rec-note" type="text" value={form.note} onChange={(e) => set('note', e.target.value)} />
      </div>
      {initial && (
        <label className="switch-row">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
          <span className="switch" aria-hidden="true" />
          <span>Active — counts toward expenses</span>
        </label>
      )}
    </Sheet>
  );
}
