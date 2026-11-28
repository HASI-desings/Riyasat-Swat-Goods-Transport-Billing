// CRUD for one-off expenses and default recurring expenses (Revenue page).
// If the tables don't exist yet (migration not run), `setupNeeded` is
// true and the page shows how to fix it instead of an error.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { withTimeout } from '../lib/withTimeout';

function expenseFromRow(r) {
  return { id: r.id, category: r.category, amount: Number(r.amount), date: r.date, note: r.note || '', branchId: r.branch_id, createdAt: r.created_at };
}
function expenseToRow(e) {
  return { category: e.category, amount: Number(e.amount), date: e.date, note: e.note?.trim() || null, branch_id: e.branchId };
}
function recurringFromRow(r) {
  return {
    id: r.id, name: r.name, amount: Number(r.amount), frequency: r.frequency, startDate: r.start_date,
    note: r.note || '', branchId: r.branch_id, active: r.active, createdAt: r.created_at,
  };
}
function recurringToRow(r) {
  return {
    name: r.name.trim(), amount: Number(r.amount), frequency: r.frequency, start_date: r.startDate,
    note: r.note?.trim() || null, branch_id: r.branchId, active: r.active !== false,
  };
}

function isMissingTable(err) {
  return !!err && (err.code === '42P01' || err.code === 'PGRST205' || /does not exist|could not find the table/i.test(err.message || ''));
}

export function useExpenses() {
  const [expenses, setExpenses] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [setupNeeded, setSetupNeeded] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [exp, rec] = await withTimeout(Promise.all([
        supabase.from('expenses').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('recurring_expenses').select('*').order('created_at', { ascending: true }),
      ]));
      if (isMissingTable(exp.error) || isMissingTable(rec.error)) {
        setSetupNeeded(true);
      } else if (exp.error || rec.error) {
        setError((exp.error || rec.error).message);
      } else {
        setSetupNeeded(false);
        setExpenses((exp.data || []).map(expenseFromRow));
        setRecurring((rec.data || []).map(recurringFromRow));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // One wrapper for every write: timeout, friendly error, refresh after.
  const run = useCallback(async (op) => {
    try {
      const { error: err } = await withTimeout(op());
      if (err) return { ok: false, reason: err.message };
      refresh();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message };
    }
  }, [refresh]);

  const addExpense = useCallback((e) => run(() => supabase.from('expenses').insert(expenseToRow(e))), [run]);
  const updateExpense = useCallback((id, e) => run(() => supabase.from('expenses').update(expenseToRow(e)).eq('id', id)), [run]);
  const deleteExpense = useCallback((id) => run(() => supabase.from('expenses').delete().eq('id', id)), [run]);

  const addRecurring = useCallback((r) => run(() => supabase.from('recurring_expenses').insert(recurringToRow(r))), [run]);
  const updateRecurring = useCallback((id, r) => run(() => supabase.from('recurring_expenses').update(recurringToRow(r)).eq('id', id)), [run]);
  const deleteRecurring = useCallback((id) => run(() => supabase.from('recurring_expenses').delete().eq('id', id)), [run]);

  return {
    expenses, recurring, loading, error, setupNeeded, refresh,
    addExpense, updateExpense, deleteExpense,
    addRecurring, updateRecurring, deleteRecurring,
  };
}
