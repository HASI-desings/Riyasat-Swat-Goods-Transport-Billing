// Field-level validation for the New Bill form. Pure functions, so the
// same rules drive the inline errors, the Enter-to-next guard and the
// final check on Save.
import { todayISO } from './dates';

export const PHONE_LENGTH = 11;

// Fields that must be filled before the bill can be saved, in form order.
export const REQUIRED_BILL_FIELDS = [
  'date',
  'senderName',
  'senderPhone',
  'receiverName',
  'receiverPhone',
  'destination',
  'substanceType',
  'pieceCount',
  'ratePerPiece',
];

const LABELS = {
  date: 'Date',
  senderName: 'Sender name',
  receiverName: 'Receiver name',
  destination: 'Destination',
  substanceType: 'Substance type',
  pieceCount: 'Piece count',
  ratePerPiece: 'Rate per piece',
};

// Keep only digits, cap at 11. A pasted "+92 345 1234567" becomes "03451234567".
export function sanitizePhone(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) digits = `0${digits.slice(2)}`;
  return digits.slice(0, PHONE_LENGTH);
}

export function validatePhone(value) {
  const digits = String(value ?? '');
  if (!digits) return 'Mobile number is required';
  if (!/^\d+$/.test(digits)) return 'Digits only';
  if (digits.length < PHONE_LENGTH) return `Enter all 11 digits (${digits.length}/11)`;
  return null;
}

/** Returns an error message for one field, or null when it's valid. */
export function validateBillField(field, bill) {
  const value = bill[field];
  switch (field) {
    case 'senderPhone':
    case 'receiverPhone':
      return validatePhone(value);
    case 'pieceCount':
    case 'ratePerPiece': {
      if (value === '' || value === null || value === undefined) return `${LABELS[field]} is required`;
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return 'Must be more than 0';
      return null;
    }
    case 'discountedRate': {
      if (value === '' || value === null || value === undefined) return null;
      const n = Number(value);
      return Number.isFinite(n) && n >= 0 ? null : 'Enter a valid rate';
    }
    case 'date':
      if (!value) return 'Date is required';
      return value > todayISO() ? 'Date can’t be in the future' : null;
    default:
      if (!REQUIRED_BILL_FIELDS.includes(field)) return null;
      return String(value ?? '').trim() ? null : `${LABELS[field] || 'This field'} is required`;
  }
}

/** Validates the whole bill. Returns { field: message } for every invalid field. */
export function validateBill(bill) {
  const errors = {};
  for (const field of [...REQUIRED_BILL_FIELDS, 'discountedRate']) {
    const msg = validateBillField(field, bill);
    if (msg) errors[field] = msg;
  }
  return errors;
}
