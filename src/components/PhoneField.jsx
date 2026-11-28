// Pakistani mobile number input: digits only, exactly 11, numeric keypad
// on phones. Non-digits and a 12th digit are dropped as they're typed or
// pasted; "fewer than 11" is reported on blur (not while still typing).
import React from 'react';
import FieldError from './FieldError';
import { PHONE_LENGTH, sanitizePhone } from '../lib/validateBill';

export default function PhoneField({
  label,
  value,
  onChange,
  onBlur,
  error,
  field,
  disabled,
  placeholder = '03XXXXXXXXX',
  inputRef,
}) {
  const errorId = field ? `${field}-error` : undefined;
  const count = (value || '').length;

  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>
        {label}
        <span className={`digit-count${count === PHONE_LENGTH ? ' complete' : ''}`}>{count}/{PHONE_LENGTH}</span>
      </label>
      <input
        id={field}
        ref={inputRef}
        data-field={field}
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="tel"
        enterKeyHint="next"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(sanitizePhone(e.target.value))}
        onBlur={onBlur}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
