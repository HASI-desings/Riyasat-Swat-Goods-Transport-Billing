// Preset dropdown (Cotton, Bags, ...) + "Add custom" inline option.
import React, { useState } from 'react';
import FieldError from './FieldError';

export default function SubstancePresetSelect({ value, onChange, presets, field = 'substanceType', error, disabled }) {
  // Open straight into custom mode if the current value isn't a preset
  // (e.g. a restored draft with a custom substance).
  const [customMode, setCustomMode] = useState(() => !!value && !presets.includes(value));
  const label = <>Substance Type <span className="ur">/ مال کی قسم</span></>;

  if (customMode) {
    return (
      <div className={`field${error ? ' has-error' : ''}`}>
        <label htmlFor={field}>{label}</label>
        <input
          id={field}
          data-field={field}
          type="text"
          autoFocus={!value}
          value={value}
          enterKeyHint="next"
          placeholder="Type custom substance"
          disabled={disabled}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => { if (!value) setCustomMode(false); }}
        />
        <FieldError message={error} />
      </div>
    );
  }

  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={field}>{label}</label>
      <select
        id={field}
        data-field={field}
        value={presets.includes(value) ? value : ''}
        disabled={disabled}
        aria-invalid={!!error}
        onChange={(e) => {
          if (e.target.value === '__custom__') {
            setCustomMode(true);
            onChange('');
          } else {
            onChange(e.target.value);
          }
        }}
      >
        <option value="" disabled>Select substance</option>
        {presets.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
        <option value="__custom__">+ Add custom…</option>
      </select>
      <FieldError message={error} />
    </div>
  );
}
