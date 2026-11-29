// Toll Tax / Company Commission — manual per-bill amount inputs, NOT
// toggles and NOT fixed values (rules.md #4). Blank = excluded from the
// total and never printed on the slip. Numbers only (decimals allowed).
import React from 'react';
import FieldError from './FieldError';
import GuardedInput from './GuardedInput';

export default function ManualAmountField({ label, value, onChange, placeholder = 'Leave blank if not applicable', field, error, disabled }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <GuardedInput
        kind="decimal"
        field={field}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={onChange}
      />
      <FieldError message={error} />
    </div>
  );
}
