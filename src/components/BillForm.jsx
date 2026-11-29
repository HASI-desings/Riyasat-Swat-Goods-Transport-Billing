// The input form (New Bill). Live calculation only — totals update as you
// type (rules.md #3). Controlled by NewBillPage, which owns the bill, the
// validation errors, draft autosave and saving.
//
// Laptop/desktop layout (two equal halves):
//   ┌──────────────────────┬──────────────────────┐
//   │ SENDER (date, name,  │ RECEIVER (name,      │
//   │ mobile)              │ mobile) + shipment & │
//   ├──────────────────────┤ charges              │
//   │ LIVE CALCULATION     │                      │
//   ├──────────────────────┴──────────────────────┤
//   │              CREATE BILL button              │
//   └─────────────────────────────────────────────┘
// Mobile keeps the stacked order: sender → receiver → shipment →
// calculation → button. Enter moves through the fields in that order.
import React, { useRef } from 'react';
import CustomerAutocomplete from './CustomerAutocomplete';
import SubstancePresetSelect from './SubstancePresetSelect';
import ManualAmountField from './ManualAmountField';
import PhoneField from './PhoneField';
import DatePicker from './DatePicker';
import FieldError from './FieldError';
import GuardedInput from './GuardedInput';
import { handleEnterToNext } from '../lib/focusNav';
import { sanitizePhone } from '../lib/validateBill';
import { todayISO } from '../lib/dates';

export function createEmptyBill() {
  return {
    date: todayISO(),
    senderName: '',
    senderPhone: '',
    receiverName: '',
    receiverPhone: '',
    destination: '',
    substanceType: '',
    weightOrVolume: '',
    pieceCount: '',
    ratePerPiece: '',
    discountedRate: '',
    tollTax: '',
    companyCommission: '',
    labourCost: '',
    kharcha: '',
  };
}

// Kept for any older import of the static default.
export const emptyBill = createEmptyBill();

function TextField({ field, label, value, onChange, error, disabled, placeholder, kind = 'text', onBlur }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <GuardedInput
        kind={kind}
        field={field}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={onChange}
        onBlur={onBlur}
      />
      <FieldError message={error} />
    </div>
  );
}

export default function BillForm({
  bill,
  errors = {},
  onField,
  onBlurField,
  canLeaveField,
  onEnterLast,
  disabled,
  presets,
  customers,
  onSaveCustomer,
  containerRef,
  summary,
  actions,
}) {
  const localRef = useRef(null);
  const ref = containerRef || localRef;

  const bind = (field) => ({
    field,
    value: bill[field] ?? '',
    error: errors[field],
    disabled,
    onChange: (v) => onField(field, v),
    onBlur: () => onBlurField?.(field),
  });

  return (
    <div
      className="bill-grid"
      ref={ref}
      onKeyDown={(e) => handleEnterToNext(e, { container: ref.current, canLeave: canLeaveField, onLast: onEnterLast })}
    >
      {/* LEFT — sender */}
      <section className="card party-card sender-card">
        <div className="party-card-head">
          <span className="party-badge sender">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></svg>
          </span>
          <div>
            <h2 className="card-title">Sender <span className="ur">/ بھیجنے والا</span></h2>
            <span className="card-hint">Who is sending the goods</span>
          </div>
        </div>

        <DatePicker
          field="date"
          label={<>Date <span className="ur">/ تاریخ</span> <b className="req">*</b></>}
          value={bill.date}
          error={errors.date}
          disabled={disabled}
          onChange={(v) => onField('date', v)}
        />

        <CustomerAutocomplete
          field="senderName"
          label={<>Sender Name <span className="ur">/ بھیجنے والے کا نام</span> <b className="req">*</b></>}
          value={bill.senderName}
          error={errors.senderName}
          disabled={disabled}
          onChange={(v) => onField('senderName', v)}
          onPick={(c) => {
            // Picking a saved customer fills their number if we have one.
            if (c.phone && !bill.senderPhone) onField('senderPhone', sanitizePhone(c.phone));
            if (c.default_destination && !bill.destination) onField('destination', c.default_destination);
          }}
          customers={customers}
          onSaveNew={onSaveCustomer}
        />
        <PhoneField
          {...bind('senderPhone')}
          label={<span>Sender Mobile <span className="ur">/ بھیجنے والے کا نمبر</span> <b className="req">*</b></span>}
        />
      </section>

      {/* RIGHT — receiver + shipment + charges */}
      <section className="card party-card receiver-card">
        <div className="party-card-head">
          <span className="party-badge receiver">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="M6 13l6 6 6-6" /></svg>
          </span>
          <div>
            <h2 className="card-title">Receiver <span className="ur">/ وصول کنندہ</span></h2>
            <span className="card-hint">Who receives it, and what is being sent</span>
          </div>
        </div>

        <div className="field-row">
          <TextField
            {...bind('receiverName')}
            kind="name"
            label={<>Receiver Name <span className="ur">/ وصول کنندہ کا نام</span> <b className="req">*</b></>}
            placeholder="e.g. Khan Traders"
          />
          <PhoneField
            {...bind('receiverPhone')}
            label={<span>Receiver Mobile <span className="ur">/ وصول کنندہ کا نمبر</span> <b className="req">*</b></span>}
          />
        </div>

        <div className="form-section-label">Shipment <span className="ur">/ مال</span></div>

        <TextField
          {...bind('destination')}
          label={<>Destination <span className="ur">/ منزل</span> <b className="req">*</b></>}
          placeholder="e.g. Mingora, Swat"
        />

        <div className="field-row">
          <SubstancePresetSelect
            field="substanceType"
            value={bill.substanceType}
            error={errors.substanceType}
            disabled={disabled}
            onChange={(v) => onField('substanceType', v)}
            presets={presets}
          />
          <TextField
            {...bind('weightOrVolume')}
            kind="decimal"
            label={<>Weight per piece (optional) <span className="ur">/ وزن</span></>}
            placeholder="e.g. 50 or 12.5"
          />
        </div>

        <div className="field-row field-row-3">
          <TextField
            {...bind('pieceCount')}
            kind="integer"
            label={<>Pieces <span className="ur">/ تعداد</span> <b className="req">*</b></>}
            placeholder="0"
          />
          <TextField
            {...bind('ratePerPiece')}
            kind="decimal"
            label={<>Rate / piece <span className="ur">/ کرایہ</span> <b className="req">*</b></>}
            placeholder="0"
          />
          {/* Always visible — never collapses. */}
          <TextField
            {...bind('discountedRate')}
            kind="decimal"
            label={<>Discount rate <span className="ur">/ رعایت</span></>}
            placeholder="Optional"
          />
        </div>

        <div className="form-section-label">Charges <span className="ur">/ اخراجات</span></div>

        <div className="field-row">
          <ManualAmountField {...bind('tollTax')} label={<>Toll Tax <span className="ur">/ ٹول ٹیکس</span></>} placeholder="Optional" />
          <ManualAmountField {...bind('companyCommission')} label={<>Advance <span className="ur">/ پیشگی</span></>} placeholder="Optional" />
        </div>
        <div className="field-row">
          <TextField
            {...bind('labourCost')}
            kind="decimal"
            label={<>Labour Cost <span className="ur">/ مزدوری</span></>}
            placeholder="0"
          />
          <ManualAmountField {...bind('kharcha')} label={<>Kharcha <span className="ur">/ خرچہ</span></>} placeholder="Optional" />
        </div>
      </section>

      {/* LEFT, under the sender — live calculation */}
      <div className="calc-area">{summary}</div>

      {/* BOTTOM, full width — create bill */}
      <div className="actions-area">{actions}</div>
    </div>
  );
}
