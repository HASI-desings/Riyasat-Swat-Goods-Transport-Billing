// Revenue — money in vs money out, in PKR.
//   Overview: income vs expense for TODAY and THIS MONTH so far
//   Income:   every incoming amount (sent bills + receiving charges)
//   Expense:  one-off expenses + recurring defaults (rent, WiFi...)
// Everything can be filtered by branch. All maths lives in lib/revenue.js.
import React, { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import IncrementalList from '../components/IncrementalList';
import { Link } from 'react-router-dom';
import { useBills } from '../hooks/useBills';
import { useDeliveries } from '../hooks/useDeliveries';
import { useExpenses } from '../hooks/useExpenses';
import { useToast } from '../components/Toast';
import { BranchTabs, branchLabel, matchesBranch } from '../components/BranchFilter';
import Icon from '../components/Icon';
import ErrorBanner from '../components/ErrorBanner';
import { ExpenseSheet, RecurringSheet } from '../components/ExpenseSheets';
import { formatPKR } from '../lib/calculateTotal';
import { formatBillNumber } from '../lib/billNumber';
import { formatDisplayDate, todayISO } from '../lib/dates';
import {
  PERIODS, EXPENSE_CATEGORIES, buildIncome, buildExpenses, periodRange, inRange, sumAmounts,
  categoryLabel, frequencyLabel,
} from '../lib/revenue';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
];

const PER = { daily: '/day', weekly: '/week', monthly: '/month', yearly: '/year' };

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.14 },
};

// Memoised rows: switching branch/period never re-renders unchanged rows.
const IncomeRow = memo(function IncomeRow({ e }) {
  const isBill = e.source === 'sending';
  const content = (
    <>
      <div className="money-row-main">
        <span className={`source-tag ${e.source}`}>{isBill ? 'Sending' : 'Receiving'}</span>
        <div className="title">
          {isBill ? `${formatBillNumber(e.ref.billNumber)} · ${e.ref.senderName} → ${e.ref.receiverName}` : `${e.ref.receiverName} · ${e.ref.pieceCount} pcs`}
        </div>
        <div className="subtitle">{formatDisplayDate(e.date)}{branchLabel(e.branchId) ? ` · ${branchLabel(e.branchId)}` : ''}</div>
      </div>
      <div className="amount num income">+{formatPKR(e.amount)}</div>
    </>
  );
  return isBill ? (
    <Link to={`/preview/${e.ref.id}`} state={{ bill: e.ref, from: 'history', backTo: '/revenue', backLabel: 'Revenue' }} className="list-item money-row">{content}</Link>
  ) : (
    <div className="list-item money-row">{content}</div>
  );
});

const ExpenseRow = memo(function ExpenseRow({ e, onOpen }) {
  const isRec = e.kind === 'recurring';
  return (
    <button type="button" className="list-item money-row" onClick={() => onOpen(e)}>
      <div className="money-row-main">
        <span className={`source-tag cat-${isRec ? 'recurring' : e.ref.category}`}>
          {isRec ? `Recurring · ${frequencyLabel(e.ref.frequency)}` : categoryLabel(e.ref.category)}
        </span>
        <div className="title">{isRec ? e.ref.name : (e.ref.note || categoryLabel(e.ref.category))}</div>
        <div className="subtitle">{formatDisplayDate(e.date)}{branchLabel(e.branchId) ? ` · ${branchLabel(e.branchId)}` : ''}</div>
      </div>
      <div className="amount num expense">−{formatPKR(e.amount)}</div>
    </button>
  );
});

function Segmented({ items, value, onChange, layoutId, compact }) {
  return (
    <div className={`segmented${compact ? ' segmented-compact' : ''}`} role="tablist">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className={`segment${value === t.id ? ' active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {value === t.id && <motion.span layoutId={layoutId} className="segment-pill" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} />}
          <span className="segment-label">{t.label}</span>
        </button>
      ))}
    </div>
  );
}

function PeriodCard({ title, income, expense }) {
  const net = income - expense;
  const max = Math.max(income, expense, 1);
  return (
    <div className="card stat-card">
      <div className="stat-card-head">
        <h3 className="card-title">{title}</h3>
        <span className={`net-chip ${net >= 0 ? 'pos' : 'neg'}`}>{net >= 0 ? 'Profit' : 'Loss'}</span>
      </div>
      <div className="stat-net num">{net < 0 ? '−' : ''}{formatPKR(Math.abs(net))}</div>
      <div className="stat-bars">
        <div className="stat-bar-row">
          <span className="stat-key"><i className="dot income" />Income</span>
          <span className="num">{formatPKR(income)}</span>
        </div>
        <div className="bar-track"><motion.div className="bar-fill income" initial={{ width: 0 }} animate={{ width: `${(income / max) * 100}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} /></div>
        <div className="stat-bar-row">
          <span className="stat-key"><i className="dot expense" />Expense</span>
          <span className="num">{formatPKR(expense)}</span>
        </div>
        <div className="bar-track"><motion.div className="bar-fill expense" initial={{ width: 0 }} animate={{ width: `${(expense / max) * 100}%` }} transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }} /></div>
      </div>
    </div>
  );
}

function TotalBar({ label, amount, tone, count }) {
  return (
    <div className={`total-bar tone-${tone}`}>
      <div>
        <div className="total-bar-label">{label}</div>
        <div className="total-bar-count">{count} entr{count === 1 ? 'y' : 'ies'}</div>
      </div>
      <div className="total-bar-value num">{formatPKR(amount)}</div>
    </div>
  );
}

export default function RevenuePage({ branch }) {
  const toast = useToast();
  const { bills, loading: billsLoading } = useBills();
  const { deliveries, loading: delLoading } = useDeliveries();
  const exp = useExpenses();

  const [tab, setTab] = useState('overview');
  const [branchFilter, setBranchFilter] = useState('all');
  const [period, setPeriod] = useState('month');
  const [sheet, setSheet] = useState(null); // { type: 'expense'|'recurring', item? }

  const today = todayISO();
  const loading = billsLoading || delLoading || exp.loading;

  // The branch tab highlights on tap instantly; the numbers and lists
  // follow a frame later without blocking the tap.
  const activeBranch = useDeferredValue(branchFilter);
  const activePeriod = useDeferredValue(period);

  // Built once per data change — NOT on every branch switch.
  const allIncome = useMemo(() => buildIncome(bills, deliveries), [bills, deliveries]);
  const income = useMemo(
    () => (activeBranch === 'all' ? allIncome : allIncome.filter((e) => matchesBranch(activeBranch, e.branchId))),
    [allIncome, activeBranch]
  );
  const recurringInBranch = useMemo(
    () => exp.recurring.filter((r) => matchesBranch(activeBranch, r.branchId)),
    [exp.recurring, activeBranch]
  );
  const expensesInBranch = useMemo(
    () => exp.expenses.filter((e) => matchesBranch(activeBranch, e.branchId)),
    [exp.expenses, activeBranch]
  );
  const expensesFor = (p) => buildExpenses(expensesInBranch, recurringInBranch, periodRange(p, today));

  const overview = useMemo(() => {
    const t = periodRange('today', today);
    const m = periodRange('month', today);
    const monthExpenses = buildExpenses(expensesInBranch, recurringInBranch, m);
    const byCat = {};
    for (const e of monthExpenses) {
      const key = e.kind === 'recurring' ? 'recurring' : e.ref.category;
      byCat[key] = (byCat[key] || 0) + e.amount;
    }
    const monthIncome = income.filter((e) => inRange(e.date, m));
    return {
      todayIncome: sumAmounts(income.filter((e) => inRange(e.date, t))),
      todayExpense: sumAmounts(buildExpenses(expensesInBranch, recurringInBranch, t)),
      monthIncome: sumAmounts(monthIncome),
      monthExpense: sumAmounts(monthExpenses),
      monthSending: sumAmounts(monthIncome.filter((e) => e.source === 'sending')),
      monthReceiving: sumAmounts(monthIncome.filter((e) => e.source === 'receiving')),
      byCat,
    };
  }, [income, expensesInBranch, recurringInBranch, today]);

  const incomeList = useMemo(() => income.filter((e) => inRange(e.date, periodRange(activePeriod, today))), [income, activePeriod, today]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const expenseList = useMemo(() => expensesFor(activePeriod), [expensesInBranch, recurringInBranch, activePeriod, today]);
  const incomeTotal = useMemo(() => sumAmounts(incomeList), [incomeList]);
  const expenseTotal = useMemo(() => sumAmounts(expenseList), [expenseList]);
  const listKey = `${activeBranch}|${activePeriod}`;

  const openExpense = useCallback((e) => {
    setSheet(e.kind === 'recurring' ? { type: 'recurring', item: e.ref } : { type: 'expense', item: e.ref });
  }, []);

  async function saveExpense(form) {
    const res = sheet.item ? await exp.updateExpense(sheet.item.id, form) : await exp.addExpense(form);
    if (res.ok) {
      toast.success(sheet.item ? 'Expense updated' : `${categoryLabel(form.category)} expense added`);
      setSheet(null);
    } else toast.error(res.reason);
  }
  async function saveRecurring(form) {
    const res = sheet.item ? await exp.updateRecurring(sheet.item.id, form) : await exp.addRecurring(form);
    if (res.ok) {
      toast.success(sheet.item ? 'Recurring expense updated' : `${form.name} added`);
      setSheet(null);
    } else toast.error(res.reason);
  }
  async function removeExpense(item) {
    if (!window.confirm(`Delete this ${categoryLabel(item.category)} expense of ${formatPKR(item.amount)}?`)) return;
    const res = await exp.deleteExpense(item.id);
    if (res.ok) { toast.success('Expense deleted'); setSheet(null); } else toast.error(res.reason);
  }
  async function removeRecurring(item) {
    if (!window.confirm(`Delete "${item.name}"? It will stop counting toward expenses, including past months.`)) return;
    const res = await exp.deleteRecurring(item.id);
    if (res.ok) { toast.success('Recurring expense deleted'); setSheet(null); } else toast.error(res.reason);
  }

  const periodLabel = PERIODS.find((p) => p.id === period)?.label;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Revenue</h1>
          <p className="page-sub">Income vs expense · PKR</p>
        </div>
      </header>

      <BranchTabs value={branchFilter} onChange={setBranchFilter} layoutId="rev-branch" />
      <Segmented items={TABS} value={tab} onChange={setTab} layoutId="rev-tab" />

      {exp.setupNeeded && (
        <div className="banner banner-offline">Expenses aren't available right now. Income is shown below.</div>
      )}
      <ErrorBanner message={exp.error} onRetry={exp.refresh} />

      {/* Tabs swap immediately — no waiting on an exit animation. */}
        {tab === 'overview' && (
          <motion.div key="overview" {...fade}>
            {loading ? <div className="empty-state">Loading…</div> : (
              <>
                <div className="stat-grid">
                  <PeriodCard title="Today" income={overview.todayIncome} expense={overview.todayExpense} />
                  <PeriodCard title="This Month so far" income={overview.monthIncome} expense={overview.monthExpense} />
                </div>

                <div className="stat-grid">
                  <div className="card">
                    <h3 className="card-title">Income this month</h3>
                    <div className="kv-list">
                      <div className="kv"><span>Sending (bills)</span><span className="num">{formatPKR(overview.monthSending)}</span></div>
                      <div className="kv"><span>Receiving charges</span><span className="num">{formatPKR(overview.monthReceiving)}</span></div>
                    </div>
                  </div>
                  <div className="card">
                    <h3 className="card-title">Expense this month</h3>
                    <div className="kv-list">
                      {EXPENSE_CATEGORIES.map((c) => (
                        <div className="kv" key={c.id}><span><i className={`dot cat-${c.id}`} />{c.label}</span><span className="num">{formatPKR(overview.byCat[c.id] || 0)}</span></div>
                      ))}
                      <div className="kv"><span><i className="dot cat-recurring" />Recurring</span><span className="num">{formatPKR(overview.byCat.recurring || 0)}</span></div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

        {tab === 'income' && (
          <motion.div key="income" {...fade}>
            <Segmented items={PERIODS} value={period} onChange={setPeriod} layoutId="rev-period-in" compact />
            <TotalBar label={`Income · ${periodLabel}`} amount={incomeTotal} tone="income" count={incomeList.length} />
            {loading && <div className="empty-state">Loading…</div>}
            {!loading && incomeList.length === 0 && <div className="empty-state">No income for this period.</div>}
            <IncrementalList items={incomeList} resetKey={listKey} renderItem={(e) => <IncomeRow key={e.id} e={e} />} />
          </motion.div>
        )}

        {tab === 'expense' && (
          <motion.div key="expense" {...fade}>
            <div className="row-between">
              <Segmented items={PERIODS} value={period} onChange={setPeriod} layoutId="rev-period-ex" compact />
              <button type="button" className="btn btn-primary btn-sm" disabled={exp.setupNeeded} onClick={() => setSheet({ type: 'expense' })}>
                <Icon name="plus" size={16} strokeWidth={2.6} /> Add expense
              </button>
            </div>
            <TotalBar label={`Expense · ${periodLabel}`} amount={expenseTotal} tone="expense" count={expenseList.length} />

            {!loading && expenseList.length === 0 && <div className="empty-state">No expenses for this period.</div>}
            <IncrementalList items={expenseList} resetKey={listKey} renderItem={(e) => <ExpenseRow key={e.id} e={e} onOpen={openExpense} />} />

            <section className="card recurring-card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">Recurring expenses</h3>
                  <span className="card-hint">Rent, bills, WiFi — counted automatically on each due date</span>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" disabled={exp.setupNeeded} onClick={() => setSheet({ type: 'recurring' })}>
                  <Icon name="plus" size={15} strokeWidth={2.6} /> New
                </button>
              </div>
              {recurringInBranch.length === 0 ? (
                <div className="empty-state compact">No recurring expenses yet.</div>
              ) : (
                recurringInBranch.map((r) => (
                  <button key={r.id} type="button" className={`recurring-row${r.active ? '' : ' paused'}`} onClick={() => setSheet({ type: 'recurring', item: r })}>
                    <div>
                      <div className="title">{r.name}{!r.active && <span className="muted"> · paused</span>}</div>
                      <div className="subtitle">{frequencyLabel(r.frequency)} · since {formatDisplayDate(r.startDate)}{branchLabel(r.branchId) ? ` · ${branchLabel(r.branchId)}` : ''}</div>
                    </div>
                    <div className="num">{formatPKR(r.amount)}<span className="muted"> {PER[r.frequency]}</span></div>
                  </button>
                ))
              )}
            </section>
          </motion.div>
        )}

      {sheet?.type === 'expense' && (
        <ExpenseSheet
          initial={sheet.item}
          defaultBranchId={branchFilter !== 'all' ? branchFilter : branch?.id}
          onSave={saveExpense}
          onDelete={() => removeExpense(sheet.item)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === 'recurring' && (
        <RecurringSheet
          initial={sheet.item}
          defaultBranchId={branchFilter !== 'all' ? branchFilter : branch?.id}
          onSave={saveRecurring}
          onDelete={() => removeRecurring(sheet.item)}
          onClose={() => setSheet(null)}
        />
      )}
    </motion.div>
  );
}
