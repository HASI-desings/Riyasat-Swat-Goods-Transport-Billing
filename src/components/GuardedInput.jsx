// An <input> that enforces a format (see lib/inputFormat.js). When a
// keystroke or paste is rejected, a small hint pops up on the field for a
// moment ("Numbers only", "Names can't contain numbers") so the user
// knows why nothing appeared.
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { INPUT_FORMATS, toAsciiDigits } from '../lib/inputFormat';

export default function GuardedInput({ kind = 'text', value, onChange, inputRef, field, ...rest }) {
  const fmt = INPUT_FORMATS[kind] || INPUT_FORMATS.text;
  const [hint, setHint] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(e) {
    const raw = e.target.value;
    const next = fmt.sanitize(raw);
    // Something was dropped (a letter in a number field, a 12th digit...).
    const normalised = kind === 'name' || kind === 'text' ? raw : toAsciiDigits(raw).replace(/,/g, '.');
    if (fmt.hint && next.length < normalised.length) {
      setHint(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setHint(false), 1600);
    }
    onChange(next);
  }

  return (
    <div className="guard-wrap">
      <input
        id={field}
        data-field={field}
        ref={inputRef}
        type={fmt.type}
        inputMode={fmt.inputMode}
        pattern={fmt.pattern}
        autoComplete={kind === 'phone' ? 'tel' : 'off'}
        enterKeyHint="next"
        value={value ?? ''}
        onChange={handleChange}
        {...rest}
      />
      <AnimatePresence>
        {hint && (
          <motion.span
            className="input-hint"
            role="status"
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.16 }}
          >
            {fmt.hint}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
