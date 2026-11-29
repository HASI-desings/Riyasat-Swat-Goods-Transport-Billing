// Form for logging a delivery received from another transport company —
// the reverse of BillForm. Mirrors the same field set as our own bilty
// so nothing gets lost: sender, receiver + phone (required — this is who
// gets called), substance, weight, pieces, and the declared amounts.
//
// Formats: names take no digits, phones are exactly 11 digits, pieces are
// whole numbers, weight and money accept decimals (12, 1.5).
import React, { useRef, useState } from 'react';
import SubstancePresetSelect from './SubstancePresetSelect';
import DatePicker from './DatePicker';
import PhoneField from './PhoneField';
import GuardedInput from './GuardedInput';
import FieldError from './FieldError';
import Icon from './Icon';
import { todayISO } from '../lib/dates';
import { validatePhone } from '../lib/validateBill';
import { focusFirstInvalid } from '../lib/focusNav';

const createEmptyDelivery = () => ({
  dateReceived: todayISO(),
  sourceCompany: '',
  originCity: '',
  originalBillNumber: '',
  senderName: '',
  senderPhone: '',
  receiverName: '',
  receiverPhone: '',
  substanceType: '',
  weightOrVolume: '',
  pieceCount: '',
  cost: '',
  godamCharges: '',
  labourCost: '',
  notes: '',
});

function validateDelivery(d) {
  const errors = {};
  if (!d.receiverName.trim()) errors.receiverName = 'Receiver name is required';
  const rp = validatePhone(d.receiverPhone);
  if (rp) errors.receiverPhone = rp;
  if (d.senderPhone) {
    const sp = validatePhone(d.senderPhone);
    if (sp) errors.senderPhone = sp;
  }
  if (!d.substanceType) errors.substanceType = 'Substance type is required';
  if (!(Number(d.pieceCount) > 0)) errors.pieceCount = d.pieceCount ? 'Must be more than 0' : 'Piece count is required';
  return errors;
}

function Field({ field, label, kind = 'text', value, onChange, error, placeholder }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <GuardedInput kind={kind} field={field} value={value} placeholder={placeholder} aria-invalid={!!error} onChange={onChange} />
      <FieldError message={error} />
    </div>
  );
}

export default function DeliveryForm({ presets, onSubmit, submitting, branchId }) {
  const [d, setD] = useState(createEmptyDelivery);
  const [errors, setErrors] = useState({});
  const handledRef = useRef(false);
  const formRef = useRef(null);

  function update(field, value) {
    setD((prev) => {
      const next = { ...prev, [field]: value };
      // Clear a field's red state as soon as it becomes valid.
      setErrors((errs) => {
        if (!errs[field]) return errs;
        const fresh = validateDelivery(next);
        const copy = { ...errs };
        if (fresh[field]) copy[field] = fresh[field];
        else delete copy[field];
        return copy;
      });
      return next;
    });
  }

  const bind = (field, kind = 'text') => ({
    field,
    kind,
    value: d[field],
    error: errors[field],
    onChange: (v) => update(field, v),
  });

  async function handleSubmit(e) {
    // Guard against the touchend + click firing twice for the same tap.
    if (e) e.preventDefault();
    if (handledRef.current || submitting) return;
    handledRef.current = true;

    try {
      // The button is intentionally NEVER disabled — a disabled element
      // receives no touch events (the old double-tap bug). Validate here.
      const found = validateDelivery(d);
      setErrors(found);
      if (Object.keys(found).length) {
        requestAnimationFrame(() => focusFirstInvalid(formRef.current, found));
        return;
      }

      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

      const res = await onSubmit({ ...d, branchId });
      if (res?.ok) setD(createEmptyDelivery());
    } finally {
      handledRef.current = false;
    }
  }

  return (
    <div className="card" ref={formRef}>
      <div className="card-head">
        <h2 className="card-title">Log Received Delivery <bdi className="ur">/ موصول شدہ مال درج کریں</bdi></h2>
        <span className="card-hint">Fields marked <b className="req">*</b> are required</span>
      </div>

      <div className="field-row">
        <DatePicker
          field="dateReceived"
          label={<>Date Received <bdi className="ur">/ موصولہ تاریخ</bdi></>}
          value={d.dateReceived}
          onChange={(v) => update('dateReceived', v)}
        />
        <Field {...bind('originalBillNumber')} label={<>Original Bilty No. (optional) <bdi className="ur">/ اصل بلٹی نمبر</bdi></>} />
      </div>

      <div className="field-row">
        <Field {...bind('sourceCompany')} label={<>Sending Company (optional) <bdi className="ur">/ بھیجنے والی کمپنی</bdi></>} placeholder="e.g. Khyber Goods" />
        <Field {...bind('originCity')} label={<>Origin City <bdi className="ur">/ شہر</bdi></>} placeholder="e.g. Mingora" />
      </div>

      {/* Sender on the left, receiver on the right (stacks on mobile). */}
      <div className="party-grid">
        <section className="party-col">
          <div className="party-label"><span className="party-dot sender" />Sender <bdi className="ur">/ بھیجنے والا</bdi></div>
          <Field {...bind('senderName', 'name')} label={<>Sender Name <bdi className="ur">/ بھیجنے والا</bdi></>} />
          <PhoneField
            field="senderPhone"
            value={d.senderPhone}
            error={errors.senderPhone}
            onChange={(v) => update('senderPhone', v)}
            label={<span>Sender Mobile (optional) <bdi className="ur">/ نمبر</bdi></span>}
          />
        </section>
        <section className="party-col">
          <div className="party-label"><span className="party-dot receiver" />Receiver <bdi className="ur">/ وصول کنندہ</bdi></div>
          <Field {...bind('receiverName', 'name')} label={<>Receiver Name <bdi className="ur">/ وصول کنندہ کا نام</bdi> <b className="req">*</b></>} />
          <PhoneField
            field="receiverPhone"
            value={d.receiverPhone}
            error={errors.receiverPhone}
            onChange={(v) => update('receiverPhone', v)}
            label={<span>Receiver Mobile <bdi className="ur">/ نمبر</bdi> <b className="req">*</b></span>}
          />
        </section>
      </div>

      <div className="form-section-label">Shipment <bdi className="ur">/ مال</bdi></div>

      <SubstancePresetSelect value={d.substanceType} error={errors.substanceType} onChange={(v) => update('substanceType', v)} presets={presets} />

      <div className="field-row">
        <Field {...bind('weightOrVolume', 'decimal')} label={<>Weight (optional) <bdi className="ur">/ وزن</bdi></>} placeholder="e.g. 50 or 12.5" />
        <Field {...bind('pieceCount', 'integer')} label={<>Piece Count <bdi className="ur">/ تعداد</bdi> <b className="req">*</b></>} placeholder="0" />
      </div>

      <div className="form-section-label">Charges <bdi className="ur">/ اخراجات</bdi></div>

      <div className="field-row field-row-3">
        <Field {...bind('cost', 'decimal')} label={<>Cost <bdi className="ur">/ کرایہ</bdi></>} placeholder="Optional" />
        <Field {...bind('godamCharges', 'decimal')} label={<>Godam <bdi className="ur">/ گودام</bdi></>} placeholder="Optional" />
        <Field {...bind('labourCost', 'decimal')} label={<>Labour <bdi className="ur">/ مزدوری</bdi></>} placeholder="Optional" />
      </div>

      <div className="field">
        <label htmlFor="notes">Notes (optional) <bdi className="ur">/ نوٹ</bdi></label>
        <textarea id="notes" rows={2} value={d.notes} onChange={(e) => update('notes', e.target.value)} />
      </div>

      <button
        className={`btn btn-primary btn-xl btn-block${submitting ? ' is-loading' : ''}`}
        type="button"
        onTouchEnd={handleSubmit}
        onClick={handleSubmit}
      >
        {submitting ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Icon name="plus" size={20} /> Add to Inventory</>}
      </button>
    </div>
  );
}
