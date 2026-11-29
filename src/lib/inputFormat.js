// Input formats used across the whole app. Every typed or pasted value
// goes through one of these sanitisers, so a field physically cannot
// hold the wrong kind of character:
//   phone   — digits only, max 11 (03XXXXXXXXX)
//   integer — whole numbers (piece counts)
//   decimal — numbers with an optional point: 123, 1.2, 2.35
//   name    — anything except digits (people / business names)
// Urdu / Arabic-Indic digits (۰-۹, ٠-٩) typed on an Urdu keyboard are
// converted to 0-9 for numeric fields.
import { sanitizePhone } from './validateBill';

const EASTERN_DIGITS = /[٠-٩۰-۹]/g;

export function toAsciiDigits(value) {
  return String(value ?? '').replace(EASTERN_DIGITS, (ch) => {
    const code = ch.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

export function sanitizeInteger(value) {
  // A pasted "12.5" becomes "12" (not "125"): stop at the decimal point.
  return toAsciiDigits(value).split(/[.,]/)[0].replace(/\D/g, '');
}

export function sanitizeDecimal(value, maxDecimals = 2) {
  const cleaned = toAsciiDigits(value).replace(/,/g, '.').replace(/[^\d.]/g, '');
  const dot = cleaned.indexOf('.');
  if (dot === -1) return cleaned;
  const whole = cleaned.slice(0, dot) || '0'; // ".5" -> "0.5"
  const frac = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, maxDecimals);
  return `${whole}.${frac}`;
}

export function sanitizeName(value) {
  // Drop digits; collapse the double space a removed digit can leave.
  return String(value ?? '').replace(/[0-9٠-٩۰-۹]/g, '').replace(/ {2,}/g, ' ');
}

export const INPUT_FORMATS = {
  phone: {
    sanitize: (v) => sanitizePhone(toAsciiDigits(v)),
    type: 'tel',
    inputMode: 'numeric',
    pattern: '[0-9]*',
    hint: 'Numbers only · 11 digits',
  },
  integer: {
    sanitize: sanitizeInteger,
    type: 'text',
    inputMode: 'numeric',
    pattern: '[0-9]*',
    hint: 'Whole numbers only',
  },
  decimal: {
    sanitize: (v) => sanitizeDecimal(v),
    type: 'text',
    inputMode: 'decimal',
    pattern: '[0-9]*[.]?[0-9]*',
    hint: 'Numbers only · e.g. 12 or 1.5',
  },
  name: {
    sanitize: sanitizeName,
    type: 'text',
    inputMode: 'text',
    hint: 'Names can’t contain numbers',
  },
  text: {
    sanitize: (v) => String(v ?? ''),
    type: 'text',
    inputMode: 'text',
  },
};
