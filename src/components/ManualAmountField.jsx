// Toll Tax / Company Commission — manual per-bill amount inputs, NOT
// toggles and NOT fixed values (rules.md #4). Blank = excluded from the
// total and never printed on the slip.
import React from 'react';
import FieldError from './FieldError';

export default function ManualAmountField({ label, value, onChange, placeholder = 'Leave blank if not applicable', field, error, disabled }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <input
        id={field}
        data-field={field}
        type="number"
        inputMode="decimal"
        enterKeyHint="next"
        min="0"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldError message={error} />
    </div>
  );
}
