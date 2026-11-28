// Revenue maths — pure functions, no UI and no Supabase.
//
// Income  = sent bills (their total) + receiving charges collected when a
//           received order is handed over (cost + godam + labour).
// Expense = one-off expenses + every occurrence of each recurring expense
//           (rent, WiFi...) from its start date up to today.
import { parseISODate, toISODate, todayISO, monthPrefix, timestampToISODate } from './dates';

export const EXPENSE_CATEGORIES = [
  { id: 'labour', label: 'Labour cost', ur: 'مزدوری' },
  { id: 'toll', label: 'Toll', ur: 'ٹول' },
  { id: 'kharcha', label: 'Kharcha', ur: 'خرچہ' },
  { id: 'advance', label: 'Advance', ur: 'پیشگی' },
];

export const FREQUENCIES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
];

export function categoryLabel(id) {
  return EXPENSE_CATEGORIES.find((c) => c.id === id)?.label || id;
}

export function frequencyLabel(id) {
  return FREQUENCIES.find((f) => f.id === id)?.label || id;
}

/** [fromISO, toISO] for a period id. 'all' starts at the dawn of time. */
export function periodRange(period, today = todayISO()) {
  if (period === 'today') return [today, today];
  if (period === 'month') return [`${monthPrefix(today)}-01`, today];
  return ['0000-01-01', today];
}

export function inRange(iso, [from, to]) {
  return !!iso && iso >= from && iso <= to;
}

function daysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

/**
 * Every date a recurring expense falls on, between from and to (inclusive,
 * 'YYYY-MM-DD'). Monthly on the 31st falls on the last day of shorter
 * months; yearly on 29 Feb falls on 28 Feb in non-leap years.
 */
export function recurringOccurrences(rec, from, to) {
  const start = parseISODate(rec.startDate);
  if (!start || !rec.active) return [];
  const out = [];
  const lo = from > rec.startDate ? from : rec.startDate;
  if (lo > to) return out;

  const push = (d) => {
    const iso = toISODate(d);
    if (iso >= lo && iso <= to) out.push(iso);
    return iso;
  };

  if (rec.frequency === 'daily' || rec.frequency === 'weekly') {
    const step = rec.frequency === 'daily' ? 1 : 7;
    const d = new Date(start);
    // Jump close to `lo` instead of walking from a start date years ago.
    const loDate = parseISODate(lo);
    const gap = Math.floor((loDate - d) / 86400000 / step);
    if (gap > 0) d.setDate(d.getDate() + gap * step);
    while (toISODate(d) <= to) {
      push(d);
      d.setDate(d.getDate() + step);
    }
    return out;
  }

  const day = start.getDate();
  if (rec.frequency === 'monthly') {
    let y = start.getFullYear();
    let m = start.getMonth();
    for (;;) {
      const d = new Date(y, m, Math.min(day, daysInMonth(y, m)));
      if (push(d) > to) break;
      m += 1;
      if (m > 11) { m = 0; y += 1; }
    }
    return out;
  }

  if (rec.frequency === 'yearly') {
    const m = start.getMonth();
    for (let y = start.getFullYear(); ; y++) {
      const d = new Date(y, m, Math.min(day, daysInMonth(y, m)));
      if (push(d) > to) break;
    }
  }
  return out;
}

/** Normalised income entries from bills + delivered receiving orders. */
export function buildIncome(bills, deliveries) {
  const fromBills = bills.map((b) => ({
    id: `bill-${b.id}`,
    source: 'sending',
    date: b.date,
    amount: Number(b.total || 0),
    branchId: b.branchId,
    ref: b,
  }));

  const fromDeliveries = deliveries
    .filter((d) => d.status === 'delivered')
    .map((d) => ({
      id: `delivery-${d.id}`,
      source: 'receiving',
      date: timestampToISODate(d.deliveredAt) || d.dateReceived,
      amount: Number(d.cost || 0) + Number(d.godamCharges || 0) + Number(d.labourCost || 0),
      branchId: d.branchId,
      ref: d,
    }))
    .filter((e) => e.amount > 0);

  return [...fromBills, ...fromDeliveries].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Normalised expense entries for a date range (one-off + recurring occurrences). */
export function buildExpenses(expenses, recurring, range) {
  const oneOff = expenses
    .filter((e) => inRange(e.date, range))
    .map((e) => ({ id: `exp-${e.id}`, kind: 'one-off', date: e.date, amount: Number(e.amount || 0), branchId: e.branchId, ref: e }));

  const repeated = recurring.flatMap((r) =>
    recurringOccurrences(r, range[0], range[1]).map((date) => ({
      id: `rec-${r.id}-${date}`,
      kind: 'recurring',
      date,
      amount: Number(r.amount || 0),
      branchId: r.branchId,
      ref: r,
    }))
  );

  return [...oneOff, ...repeated].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function sumAmounts(list) {
  return list.reduce((s, e) => s + e.amount, 0);
}
