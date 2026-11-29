// Pakistani mobile number input: digits only, exactly 11, numeric keypad
// on phones. Non-digits and a 12th digit are dropped as they're typed or
// pasted; "fewer than 11" is reported on blur (not while still typing).
import React from 'react';
import FieldError from './FieldError';
import GuardedInput from './GuardedInput';
import { PHONE_LENGTH } from '../lib/validateBill';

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
      <GuardedInput
        kind="phone"
        field={field}
        inputRef={inputRef}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={onChange}
        onBlur={onBlur}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
