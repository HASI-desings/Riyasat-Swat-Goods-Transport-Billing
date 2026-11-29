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
import { focusFirstInvalid, handleEnterToNext } from '../lib/focusNav';
import { formatPKR } from '../lib/calculateTotal';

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
  if (d.dateReceived > todayISO()) errors.dateReceived = 'Date can’t be in the future';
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
  const submitRef = useRef(null);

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

  // Enter on a required, empty/invalid field: stay put and show why.
  function canLeave(field) {
    const found = validateDelivery(d);
    if (found[field]) {
      setErrors((errs) => ({ ...errs, [field]: found[field] }));
      return false;
    }
    return true;
  }

  const declaredTotal = ['cost', 'godamCharges', 'labourCost'].reduce((sum, k) => sum + (Number(d[k]) || 0), 0);

  return (
    <div
      className="bill-grid"
      ref={formRef}
      onKeyDown={(e) => handleEnterToNext(e, { container: formRef.current, canLeave, onLast: () => submitRef.current?.focus() })}
    >
      {/* LEFT — sender / where it came from */}
      <section className="card party-card sender-card">
        <div className="party-card-head">
          <span className="party-badge sender"><Icon name="file" size={20} /></span>
          <div>
            <h2 className="card-title">Sender <bdi className="ur">بھیجنے والا</bdi></h2>
            <span className="card-hint">Where the goods came from</span>
          </div>
        </div>

        <DatePicker
          field="dateReceived"
          label={<>Date Received <bdi className="ur">موصولہ تاریخ</bdi></>}
          value={d.dateReceived}
          error={errors.dateReceived}
          onChange={(v) => update('dateReceived', v)}
        />
        <div className="field-row">
          <Field {...bind('sourceCompany')} label={<>Sending Company <bdi className="ur">کمپنی</bdi></>} placeholder="Optional" />
          <Field {...bind('originCity')} label={<>Origin City <bdi className="ur">شہر</bdi></>} placeholder="e.g. Mingora" />
        </div>
        <Field {...bind('originalBillNumber')} label={<>Original Bilty No. <bdi className="ur">اصل بلٹی نمبر</bdi></>} placeholder="Optional" />
        <Field {...bind('senderName', 'name')} label={<>Sender Name <bdi className="ur">بھیجنے والے کا نام</bdi></>} placeholder="Optional" />
        <PhoneField
          field="senderPhone"
          value={d.senderPhone}
          error={errors.senderPhone}
          onChange={(v) => update('senderPhone', v)}
          label={<span>Sender Mobile <bdi className="ur">نمبر</bdi> <span className="opt">optional</span></span>}
        />
      </section>

      {/* RIGHT — receiver + what arrived + charges */}
      <section className="card party-card receiver-card">
        <div className="party-card-head">
          <span className="party-badge receiver"><Icon name="phone" size={20} /></span>
          <div>
            <h2 className="card-title">Receiver <bdi className="ur">وصول کنندہ</bdi></h2>
            <span className="card-hint">Who we call to collect it</span>
          </div>
        </div>

        <div className="field-row">
          <Field {...bind('receiverName', 'name')} label={<>Receiver Name <bdi className="ur">وصول کنندہ کا نام</bdi> <b className="req">*</b></>} placeholder="e.g. Rashid Store" />
          <PhoneField
            field="receiverPhone"
            value={d.receiverPhone}
            error={errors.receiverPhone}
            onChange={(v) => update('receiverPhone', v)}
            label={<span>Receiver Mobile <bdi className="ur">نمبر</bdi> <b className="req">*</b></span>}
          />
        </div>

        <div className="form-section-label">Shipment <bdi className="ur">مال</bdi></div>
        <div className="field-row">
          <SubstancePresetSelect value={d.substanceType} error={errors.substanceType} onChange={(v) => update('substanceType', v)} presets={presets} />
          <Field {...bind('weightOrVolume', 'decimal')} label={<>Weight <bdi className="ur">وزن</bdi></>} placeholder="e.g. 50 or 12.5" />
        </div>
        <Field {...bind('pieceCount', 'integer')} label={<>Piece Count <bdi className="ur">تعداد</bdi> <b className="req">*</b></>} placeholder="0" />

        <div className="form-section-label">Charges <bdi className="ur">اخراجات</bdi></div>
        <div className="field-row field-row-3">
          <Field {...bind('cost', 'decimal')} label={<>Cost <bdi className="ur">کرایہ</bdi></>} placeholder="Optional" />
          <Field {...bind('godamCharges', 'decimal')} label={<>Godam <bdi className="ur">گودام</bdi></>} placeholder="Optional" />
          <Field {...bind('labourCost', 'decimal')} label={<>Labour <bdi className="ur">مزدوری</bdi></>} placeholder="Optional" />
        </div>

        <div className="field">
          <label htmlFor="notes">Notes <bdi className="ur">نوٹ</bdi> <span className="opt">optional</span></label>
          <textarea id="notes" rows={2} value={d.notes} onChange={(e) => update('notes', e.target.value)} />
        </div>
      </section>

      {/* LEFT, under the sender — live declared total */}
      <div className="calc-area">
        <div className="amount-summary">
          <div className="total-label">Declared total <bdi className="ur">کل رقم</bdi></div>
          <div className="total-value num">{formatPKR(declaredTotal)}</div>
          <div className="amount-breakdown">
            <div className="row"><span>Cost</span><span>{formatPKR(d.cost || 0)}</span></div>
            <div className="row"><span>Godam charges</span><span>{formatPKR(d.godamCharges || 0)}</span></div>
            <div className="row"><span>Labour</span><span>{formatPKR(d.labourCost || 0)}</span></div>
            <div className="row"><span>Pieces</span><span>{d.pieceCount || 0}</span></div>
          </div>
        </div>
      </div>

      {/* BOTTOM, full width */}
      <div className="actions-area">
        <button
          ref={submitRef}
          className={`btn btn-primary btn-xl btn-block${submitting ? ' is-loading' : ''}`}
          type="button"
          onTouchEnd={handleSubmit}
          onClick={handleSubmit}
        >
          {submitting ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Icon name="plus" size={20} /> Add to Inventory</>}
        </button>
      </div>
    </div>
  );
}
