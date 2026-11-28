// Autocomplete for sender name, backed by useCustomers. Offers to save a
// new sender as a fixed customer once they finish typing a name that
// doesn't match an existing one.
import React, { useMemo, useState } from 'react';
import FieldError from './FieldError';

export default function CustomerAutocomplete({
  value,
  onChange,
  customers,
  onSaveNew,
  onPick,
  field = 'senderName',
  error,
  disabled,
  label = <>Sender Name <span className="ur">/ بھیجنے والے کا نام</span></>,
}) {
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    if (!value) return [];
    const q = value.toLowerCase();
    return customers.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 5);
  }, [value, customers]);

  const exactMatch = customers.some((c) => c.name.toLowerCase() === (value || '').toLowerCase());

  return (
    <div className={`field${error ? ' has-error' : ''}`} style={{ position: 'relative' }}>
      <label htmlFor={field}>{label}</label>
      <input
        id={field}
        data-field={field}
        type="text"
        value={value}
        placeholder="e.g. Ahmed Traders"
        autoComplete="off"
        enterKeyHint="next"
        disabled={disabled}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
      />
      {focused && matches.length > 0 && !exactMatch && (
        <div className="suggest-pop">
          {matches.map((c) => (
            <div
              key={c.id}
              className="suggest-item"
              onMouseDown={() => {
                onChange(c.name);
                onPick?.(c);
              }}
            >
              <div className="title">{c.name}</div>
              {(c.phone || c.default_destination) && (
                <div className="subtitle">{[c.phone, c.default_destination].filter(Boolean).join(' · ')}</div>
              )}
            </div>
          ))}
        </div>
      )}
      <FieldError message={error} />
      {value && !exactMatch && !focused && onSaveNew && !disabled && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => onSaveNew(value)}>
          + Save "{value}" as a fixed customer
        </button>
      )}
    </div>
  );
}
