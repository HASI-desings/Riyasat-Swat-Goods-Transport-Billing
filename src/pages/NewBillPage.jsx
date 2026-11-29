// Screen 1 — main screen, form + live total side-by-side (desktop) or
// stacked (mobile). Blocks bill creation until a branch is selected on
// this device (rules.md #4a).
//
// Flow: fill form -> Save -> on success the form locks into a "Saved"
// state with a link to the slip, and a floating NEW BILL button (bottom
// right) resets everything for the next bill.
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import BillForm, { createEmptyBill } from '../components/BillForm';
import AmountSummary from '../components/AmountSummary';
import NewBillFab from '../components/NewBillFab';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { useBills } from '../hooks/useBills';
import { useCustomers } from '../hooks/useCustomers';
import { useSettings } from '../hooks/useSettings';
import { draftStorage, lastSavedStorage } from '../lib/storage';
import { calculateTotal } from '../lib/calculateTotal';
import { formatBillNumber } from '../lib/billNumber';
import { REQUIRED_BILL_FIELDS, sanitizePhone, validateBill, validateBillField } from '../lib/validateBill';
import { focusFirstInvalid } from '../lib/focusNav';
import { sanitizeDecimal, sanitizeInteger, sanitizeName } from '../lib/inputFormat';
import { todayISO } from '../lib/dates';

// Restore a draft safely: fill any missing keys and clean phone numbers
// typed before the 11-digit rule existed (e.g. "0345-1234567").
function restoreDraft() {
  const draft = draftStorage.load();
  if (!draft) return createEmptyBill();
  const merged = { ...createEmptyBill(), ...draft };
  // A draft from an earlier day can't carry a future date.
  if (!merged.date || merged.date > todayISO()) merged.date = todayISO();
  merged.senderPhone = sanitizePhone(merged.senderPhone);
  merged.receiverPhone = sanitizePhone(merged.receiverPhone);
  // Drafts saved before the number/name formats existed (e.g. "50kg").
  merged.senderName = sanitizeName(merged.senderName);
  merged.receiverName = sanitizeName(merged.receiverName);
  merged.pieceCount = sanitizeInteger(merged.pieceCount);
  for (const f of ['weightOrVolume', 'ratePerPiece', 'discountedRate', 'tollTax', 'companyCommission', 'labourCost', 'kharcha']) {
    merged[f] = sanitizeDecimal(merged[f]);
  }
  return merged;
}

// A saved bill (numbers from the DB) -> form-shaped values for display.
function toFormValues(saved) {
  const base = createEmptyBill();
  const out = {};
  for (const key of Object.keys(base)) {
    const v = saved?.[key];
    out[key] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

export default function NewBillPage({ branch }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { saveBill, isOnline } = useBills();
  const { customers, addCustomer, findByName, bumpUsage } = useCustomers();
  const { presets } = useSettings();

  const [bill, setBill] = useState(restoreDraft);
  const [errors, setErrors] = useState({});
  const [savedBill, setSavedBill] = useState(() => lastSavedStorage.load());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const handledRef = useRef(false);
  const formRef = useRef(null);
  const saveBtnRef = useRef(null);

  const isSaved = !!savedBill;
  const shownBill = isSaved ? toFormValues(savedBill) : bill;
  const calc = calculateTotal(shownBill);

  // Autosave the in-progress bill (the date included) on every change.
  useEffect(() => {
    if (!isSaved) draftStorage.save(bill);
  }, [bill, isSaved]);

  function setField(field, value) {
    setBill((prev) => {
      const next = { ...prev, [field]: value };
      // Clear a field's red state the moment it becomes valid.
      setErrors((errs) => {
        if (!errs[field]) return errs;
        const msg = validateBillField(field, next);
        const copy = { ...errs };
        if (msg) copy[field] = msg;
        else delete copy[field];
        return copy;
      });
      return next;
    });
  }

  // Phones: report "fewer than 11 digits" once the user leaves the field.
  function handleBlurField(field) {
    if (field !== 'senderPhone' && field !== 'receiverPhone') return;
    if (!bill[field]) return; // empty is reported on Enter/Save, not on a passing tap
    const msg = validateBillField(field, bill);
    setErrors((errs) => {
      const copy = { ...errs };
      if (msg) copy[field] = msg;
      else delete copy[field];
      return copy;
    });
  }

  // Enter on a required, empty/invalid field: stay put and show why.
  function canLeaveField(field) {
    if (!REQUIRED_BILL_FIELDS.includes(field) && field !== 'discountedRate') return true;
    const msg = validateBillField(field, bill);
    if (msg) {
      setErrors((errs) => ({ ...errs, [field]: msg }));
      return false;
    }
    return true;
  }

  async function handleSaveNewCustomer(name) {
    const res = await addCustomer({ name, phone: bill.senderPhone, defaultDestination: bill.destination });
    if (res.ok) toast.success(`"${name}" saved as a customer`);
    else toast.error("Couldn't save customer");
  }

  async function handleSave(e) {
    // Guard against touchend + click both firing for the same tap.
    if (e) e.preventDefault();
    if (handledRef.current || saving || isSaved) return;
    handledRef.current = true;

    try {
      // The button is intentionally NEVER disabled — a disabled element
      // receives no touch events, which caused the old double-tap bug.
      // Validation happens here instead so every tap is "live".
      if (!branch) {
        setError('Select a branch first (see the picker, or go to Settings).');
        toast.error('Select a branch first');
        return;
      }

      const found = validateBill(bill);
      if (Object.keys(found).length) {
        setErrors(found);
        const n = Object.keys(found).length;
        toast.error(`${n} field${n > 1 ? 's need' : ' needs'} attention`);
        // Wait a frame so error messages render before measuring/scrolling.
        requestAnimationFrame(() => focusFirstInvalid(formRef.current, found));
        return;
      }
      if (!(calc.total > 0)) {
        toast.error('Total must be more than Rs. 0');
        return;
      }

      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setSaving(true);
      setError(null);

      const existing = findByName(bill.senderName);
      if (existing) bumpUsage(existing.id);

      const res = await saveBill({ ...bill, ...calc, branchId: branch.id });

      if (res.ok) {
        draftStorage.clear();
        lastSavedStorage.save(res.bill);
        setSavedBill(res.bill);
        setErrors({});
        toast.success(`Bill ${formatBillNumber(res.bill.billNumber)} saved`);
        // Bring the "Saved" banner (with the slip link) into view.
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (res.queued) {
        // Kept safely on this device and uploaded automatically when the
        // connection is back. Clear the form so it can't be queued twice.
        toast.info('No internet — bill kept on this phone and will upload automatically', { duration: 5000 });
        startNewBill();
        setError('A bill is waiting to upload. It will be sent as soon as you are back online.');
      } else {
        setError(res.reason);
        toast.error(res.reason);
      }
    } finally {
      // Always clears — the button must never get stuck on "Saving…".
      setSaving(false);
      handledRef.current = false;
    }
  }

  function startNewBill() {
    lastSavedStorage.clear();
    draftStorage.clear();
    setSavedBill(null);
    setBill(createEmptyBill());
    setErrors({});
    setError(null);
    setFormKey((k) => k + 1); // remount so components like the custom-substance mode reset too
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => document.querySelector('[data-field="senderName"]')?.focus({ preventScroll: true }), 350);
  }

  function openSlip() {
    navigate(`/preview/${savedBill.id || savedBill.billNumber}`, {
      state: { bill: savedBill, from: 'new' },
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
    >
      <header className="page-head">
        <div>
          <h1 className="page-title">New Bill</h1>
          <p className="page-sub">{branch ? `${branch.label} · ${branch.address}` : 'No branch selected'}</p>
        </div>
      </header>

      {!isOnline && (
        <div className="banner banner-offline">
          Offline — bill will be saved on this device and synced when back online.
        </div>
      )}
      {error && !isSaved && <div className="banner banner-offline" role="status">{error}</div>}

      <AnimatePresence>
        {isSaved && (
          <motion.div
            className="saved-banner"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
          >
            <div className="saved-banner-inner">
              <span className="saved-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
              </span>
              <div className="saved-text">
                <strong>Saved as {formatBillNumber(savedBill.billNumber)}</strong>
                <span>{savedBill.senderName} → {savedBill.receiverName}</span>
              </div>
              <button type="button" className="btn btn-success btn-sm" onClick={openSlip}>
                Preview &amp; share slip <Icon name="arrowRight" size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <BillForm
        key={formKey}
        bill={shownBill}
        errors={errors}
        disabled={isSaved}
        onField={setField}
        onBlurField={handleBlurField}
        canLeaveField={canLeaveField}
        onEnterLast={() => saveBtnRef.current?.focus()}
        presets={presets}
        customers={customers}
        onSaveCustomer={handleSaveNewCustomer}
        containerRef={formRef}
        summary={<AmountSummary calc={calc} />}
        actions={
          isSaved ? (
            <button className="btn btn-primary btn-xl btn-block" type="button" onClick={openSlip}>
              <Icon name="print" size={20} /> Open Slip — Print / WhatsApp
            </button>
          ) : (
            <button
              ref={saveBtnRef}
              className={`btn btn-primary btn-xl btn-block${saving ? ' is-loading' : ''}`}
              type="button"
              onTouchEnd={handleSave}
              onClick={handleSave}
            >
              {saving ? (
                <><span className="spinner" aria-hidden="true" /> Creating bill…</>
              ) : (
                <><Icon name="save" size={20} /> Create Bill</>
              )}
            </button>
          )
        }
      />

      <NewBillFab show={isSaved} onClick={startNewBill} />
    </motion.div>
  );
}
