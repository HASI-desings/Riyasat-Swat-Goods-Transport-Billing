// Custom calendar date picker. Replaces the native <input type="date">
// so behaviour is identical on every phone/browser:
//   - picking a day saves it immediately (onChange) and closes the calendar
//   - Escape / tapping outside closes it without changing anything
//   - FUTURE DATES CAN'T BE PICKED anywhere in the app: days after `max`
//     (default: today) are disabled and you can't page past this month.
// Value in and out is a local 'YYYY-MM-DD' string.
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import FieldError from './FieldError';
import Icon from './Icon';
import { parseISODate, toISODate, todayISO, formatDisplayDate } from '../lib/dates';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function buildMonth(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toISODate(new Date(year, month, d)));
  return cells;
}

export default function DatePicker({ label, value, onChange, field, error, disabled, max }) {
  const [open, setOpen] = useState(false);
  const selected = parseISODate(value) || new Date();
  const [view, setView] = useState({ y: selected.getFullYear(), m: selected.getMonth() });
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const today = todayISO();
  const maxDate = max || today; // latest selectable day
  const maxMonth = maxDate.slice(0, 7);

  // Re-centre the calendar on the selected month every time it opens.
  useEffect(() => {
    if (open) {
      const s = parseISODate(value) || new Date();
      setView({ y: s.getFullYear(), m: s.getMonth() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function shiftMonth(delta) {
    setView(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  function pick(iso) {
    if (iso > maxDate) return; // never accept a future date
    onChange(iso); // saved straight away — no confirm step
    setOpen(false); // ...and the calendar closes itself
    buttonRef.current?.focus({ preventScroll: true });
  }

  const cells = buildMonth(view.y, view.m);
  const monthLabel = new Date(view.y, view.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const viewMonth = `${view.y}-${String(view.m + 1).padStart(2, '0')}`;
  const atLastMonth = viewMonth >= maxMonth;

  return (
    <div className={`field date-field${error ? ' has-error' : ''}`} ref={rootRef}>
      {label && <label htmlFor={field}>{label}</label>}
      <button
        id={field}
        ref={buttonRef}
        type="button"
        data-field={field}
        className={`input-like date-trigger${open ? ' is-open' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={!!error}
      >
        <span>{value ? formatDisplayDate(value, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : 'Pick a date'}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="calendar-pop"
            role="dialog"
            aria-label="Choose date"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.24 }}
          >
            <div className="calendar-head">
              <button type="button" className="cal-nav" onClick={() => shiftMonth(-1)} aria-label="Previous month"><Icon name="chevronLeft" size={18} /></button>
              <span className="cal-month">{monthLabel}</span>
              <button type="button" className="cal-nav" onClick={() => shiftMonth(1)} disabled={atLastMonth} aria-label="Next month"><Icon name="chevronRight" size={18} /></button>
            </div>
            <div className="calendar-grid">
              {WEEKDAYS.map((w) => <span key={w} className="cal-weekday">{w}</span>)}
              {cells.map((iso, i) =>
                iso ? (
                  <button
                    key={iso}
                    type="button"
                    className={`cal-day${iso === value ? ' selected' : ''}${iso === today ? ' today' : ''}`}
                    onClick={() => pick(iso)}
                    disabled={iso > maxDate}
                    aria-disabled={iso > maxDate}
                    title={iso > maxDate ? 'Future dates can’t be selected' : undefined}
                  >
                    {Number(iso.slice(8))}
                  </button>
                ) : (
                  <span key={`blank-${i}`} />
                )
              )}
            </div>
            <div className="calendar-foot">
              <span className="cal-note">Future dates are locked</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => pick(today > maxDate ? maxDate : today)}>Today</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <FieldError message={error} />
    </div>
  );
}
