// The input form (New Bill). Live calculation only — totals update as you
// type (rules.md #3). The form is controlled by NewBillPage, which owns
// the bill, the validation errors, draft autosave and saving.
//
// Layout: on laptop/desktop the Sender and Receiver blocks sit side by
// side (sender left, receiver right); on mobile they stack in the same
// order as before. Enter moves to the next field (see lib/focusNav.js).
import React, { useRef } from 'react';
import CustomerAutocomplete from './CustomerAutocomplete';
import SubstancePresetSelect from './SubstancePresetSelect';
import ManualAmountField from './ManualAmountField';
import PhoneField from './PhoneField';
import DatePicker from './DatePicker';
import FieldError from './FieldError';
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

function TextField({ field, label, value, onChange, error, disabled, placeholder, type = 'text', inputMode, onBlur }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <input
        id={field}
        data-field={field}
        type={type}
        inputMode={inputMode}
        min={type === 'number' ? '0' : undefined}
        enterKeyHint="next"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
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
      className="card bill-form"
      ref={ref}
      onKeyDown={(e) => handleEnterToNext(e, { container: ref.current, canLeave: canLeaveField, onLast: onEnterLast })}
    >
      <div className="card-head">
        <h2 className="card-title">Bill details</h2>
        <span className="card-hint">Fields marked <b className="req">*</b> are required</span>
      </div>

      <div className="form-row-date">
        <DatePicker
          field="date"
          label={<>Date <span className="ur">/ تاریخ</span> <b className="req">*</b></>}
          value={bill.date}
          error={errors.date}
          disabled={disabled}
          onChange={(v) => onField('date', v)}
        />
      </div>

      <div className="party-grid">
        <section className="party-col">
          <div className="party-label"><span className="party-dot sender" />Sender <span className="ur">/ بھیجنے والا</span></div>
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

        <section className="party-col">
          <div className="party-label"><span className="party-dot receiver" />Receiver <span className="ur">/ وصول کنندہ</span></div>
          <TextField
            {...bind('receiverName')}
            label={<>Receiver Name <span className="ur">/ وصول کنندہ کا نام</span> <b className="req">*</b></>}
            placeholder="e.g. Khan Traders"
          />
          <PhoneField
            {...bind('receiverPhone')}
            label={<span>Receiver Mobile <span className="ur">/ وصول کنندہ کا نمبر</span> <b className="req">*</b></span>}
          />
        </section>
      </div>

      <div className="form-section-label">Shipment <span className="ur">/ مال</span></div>

      <TextField
        {...bind('destination')}
        label={<>Destination <span className="ur">/ منزل</span> <b className="req">*</b></>}
        placeholder="e.g. Mingora, Swat"
      />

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
        label={<>Weight / Volume per piece (optional) <span className="ur">/ وزن</span></>}
        placeholder="e.g. 50kg"
      />

      <div className="field-row">
        <TextField
          {...bind('pieceCount')}
          type="number"
          inputMode="numeric"
          label={<>Piece Count <span className="ur">/ تعداد</span> <b className="req">*</b></>}
        />
        <TextField
          {...bind('ratePerPiece')}
          type="number"
          inputMode="decimal"
          label={<>Rate per Piece <span className="ur">/ کرایہ فی پیس</span> <b className="req">*</b></>}
        />
      </div>

      {/* Always visible — never collapses. */}
      <TextField
        {...bind('discountedRate')}
        type="number"
        inputMode="decimal"
        label={<>Discounted Rate (optional) <span className="ur">/ رعایتی کرایہ</span></>}
        placeholder="Leave blank for no discount"
      />

      <div className="form-section-label">Charges <span className="ur">/ اخراجات</span></div>

      <ManualAmountField {...bind('tollTax')} label={<>Toll Tax (manual, per bill) <span className="ur">/ ٹول ٹیکس</span></>} />
      <ManualAmountField {...bind('companyCommission')} label={<>Advance (manual, per bill) <span className="ur">/ پیشگی</span></>} />
      <TextField
        {...bind('labourCost')}
        type="number"
        inputMode="decimal"
        label={<>Labour Cost <span className="ur">/ مزدوری</span></>}
      />
      <ManualAmountField {...bind('kharcha')} label={<>Kharcha (optional) <span className="ur">/ خرچہ</span></>} />
    </div>
  );
}
