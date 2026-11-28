// Form for logging a delivery received from another transport company —
// the reverse of BillForm. Mirrors the same field set as our own bilty
// (rules.md-equivalent for this module) so nothing gets lost: sender,
// receiver + phone (required — this is who gets called), substance,
// weight, pieces, and the declared amount from the original bilty.
import React, { useRef, useState } from 'react';
import SubstancePresetSelect from './SubstancePresetSelect';
import DatePicker from './DatePicker';
import { todayISO } from '../lib/dates';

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

export default function DeliveryForm({ presets, onSubmit, submitting, branchId }) {
  const [d, setD] = useState(createEmptyDelivery);
  const [validationError, setValidationError] = useState(null);
  const handledRef = useRef(false);

  function update(field, value) {
    setD((prev) => ({ ...prev, [field]: value }));
  }

  const readyToSave = d.receiverName && d.receiverPhone && d.substanceType && d.pieceCount;

  async function handleSubmit(e) {
    // Guard against the touchend + click firing twice for the same tap.
    if (e) e.preventDefault();
    if (handledRef.current || submitting) return;
    handledRef.current = true;

    try {
      // The button is intentionally NEVER disabled (see button below) — a
      // disabled element receives no touch/pointer events at all, which is
      // what caused the double-tap bug: the first tap on a disabled button
      // does nothing but blur the keyboard, and only the resulting re-render
      // enables the button for a second tap to actually work. Validating
      // here instead keeps every tap "live".
      if (!readyToSave) {
        setValidationError('Fill in Receiver Name, Receiver Phone, Substance, and Piece Count first.');
        return;
      }
      setValidationError(null);

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      const res = await onSubmit({ ...d, branchId });
      if (res?.ok) setD(createEmptyDelivery());
    } finally {
      handledRef.current = false;
    }
  }

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="card-title">Log Received Delivery <bdi className="ur">/ موصول شدہ مال درج کریں</bdi></h2>
      </div>

      {validationError && <div className="banner banner-error">{validationError}</div>}

      <div className="form-row-date">
        <DatePicker
          field="dateReceived"
          label={<>Date Received <bdi className="ur">/ موصولہ تاریخ</bdi></>}
          value={d.dateReceived}
          onChange={(v) => update('dateReceived', v)}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label>Sending Company (optional) <bdi className="ur">/ بھیجنے والی کمپنی</bdi></label>
          <input type="text" value={d.sourceCompany} placeholder="e.g. Khyber Goods" onChange={(e) => update('sourceCompany', e.target.value)} />
        </div>
        <div className="field">
          <label>Origin City <bdi className="ur">/ شہر</bdi></label>
          <input type="text" value={d.originCity} placeholder="e.g. Mingora" onChange={(e) => update('originCity', e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label>Original Bilty Number (optional) <bdi className="ur">/ اصل بلٹی نمبر</bdi></label>
        <input type="text" value={d.originalBillNumber} onChange={(e) => update('originalBillNumber', e.target.value)} />
      </div>

      {/* Sender on the left, receiver on the right (stacks on mobile). */}
      <div className="party-grid">
        <section className="party-col">
          <div className="party-label"><span className="party-dot sender" />Sender <bdi className="ur">/ بھیجنے والا</bdi></div>
          <div className="field">
            <label>Sender Name <bdi className="ur">/ بھیجنے والا</bdi></label>
            <input type="text" value={d.senderName} onChange={(e) => update('senderName', e.target.value)} />
          </div>
          <div className="field">
            <label>Sender Phone (optional) <bdi className="ur">/ بھیجنے والے کا نمبر</bdi></label>
            <input type="tel" value={d.senderPhone} onChange={(e) => update('senderPhone', e.target.value)} />
          </div>
        </section>
        <section className="party-col">
          <div className="party-label"><span className="party-dot receiver" />Receiver <bdi className="ur">/ وصول کنندہ</bdi></div>
          <div className="field">
            <label>Receiver Name <bdi className="ur">/ وصول کنندہ کا نام</bdi> <b className="req">*</b></label>
            <input type="text" value={d.receiverName} onChange={(e) => update('receiverName', e.target.value)} />
          </div>
          <div className="field">
            <label>Receiver Phone <bdi className="ur">/ وصول کنندہ کا نمبر</bdi> <b className="req">*</b></label>
            <input type="tel" required value={d.receiverPhone} placeholder="03xx-xxxxxxx" onChange={(e) => update('receiverPhone', e.target.value)} />
          </div>
        </section>
      </div>

      <div className="form-section-label">Shipment <bdi className="ur">/ مال</bdi></div>

      <SubstancePresetSelect value={d.substanceType} onChange={(v) => update('substanceType', v)} presets={presets} />

      <div className="field-row">
        <div className="field">
          <label>Weight / Volume (optional) <bdi className="ur">/ وزن</bdi></label>
          <input type="text" value={d.weightOrVolume} onChange={(e) => update('weightOrVolume', e.target.value)} />
        </div>
        <div className="field">
          <label>Piece Count <bdi className="ur">/ تعداد</bdi></label>
          <input type="number" inputMode="numeric" min="0" value={d.pieceCount} onChange={(e) => update('pieceCount', e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label>Cost (optional) <bdi className="ur">/ کرایہ</bdi></label>
        <input type="number" inputMode="decimal" min="0" value={d.cost} placeholder="From the original bilty, if known" onChange={(e) => update('cost', e.target.value)} />
      </div>

      <div className="field-row">
        <div className="field">
          <label>Godam Charges (optional) <bdi className="ur">/ گودام چارجز</bdi></label>
          <input type="number" inputMode="decimal" min="0" value={d.godamCharges} onChange={(e) => update('godamCharges', e.target.value)} />
        </div>
        <div className="field">
          <label>Labour (optional) <bdi className="ur">/ مزدوری</bdi></label>
          <input type="number" inputMode="decimal" min="0" value={d.labourCost} onChange={(e) => update('labourCost', e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label>Notes (optional) <bdi className="ur">/ نوٹ</bdi></label>
        <textarea rows={2} value={d.notes} onChange={(e) => update('notes', e.target.value)} />
      </div>

      <button
        className={`btn btn-primary btn-lg btn-block${submitting ? ' is-loading' : ''}`}
        type="button"
        onTouchEnd={handleSubmit}
        onClick={handleSubmit}
      >
        {submitting ? 'Saving…' : 'Add to Inventory'}
      </button>
    </div>
  );
}
