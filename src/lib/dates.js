// Local-calendar date helpers. Everything is a plain 'YYYY-MM-DD' string
// built from the device's LOCAL date — `toISOString()` is UTC, which in
// Pakistan (UTC+5) gives yesterday's date between midnight and 5am.

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function monthPrefix(iso = todayISO()) {
  return iso.slice(0, 7); // 'YYYY-MM'
}

// Parse 'YYYY-MM-DD' as a LOCAL date (new Date('2026-11-28') is UTC midnight).
export function parseISODate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Timestamps (delivered_at, created_at) -> local calendar date.
export function timestampToISODate(ts) {
  if (!ts) return null;
  const date = new Date(ts);
  return Number.isNaN(date.getTime()) ? null : toISODate(date);
}

export function formatDisplayDate(iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  const date = parseISODate(iso);
  if (!date) return iso || '';
  return date.toLocaleDateString('en-GB', opts);
}
