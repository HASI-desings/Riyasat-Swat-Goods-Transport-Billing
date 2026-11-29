// CRUD for one-off expenses and default recurring expenses (Revenue page).
// Shared cache (see lib/store.js).
import { useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { withTimeout } from '../lib/withTimeout';
import { createResource, useResource, q } from '../lib/store';
import { friendlyError } from '../lib/messages';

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

export const expensesResource = createResource(async () => {
  const [exp, rec] = await Promise.all([
    supabase.from('expenses').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('recurring_expenses').select('*').order('created_at', { ascending: true }),
  ]);
  if (isMissingTable(exp.error) || isMissingTable(rec.error)) return { expenses: [], recurring: [], unavailable: true };
  if (exp.error || rec.error) throw exp.error || rec.error;
  return { expenses: (exp.data || []).map(expenseFromRow), recurring: (rec.data || []).map(recurringFromRow), unavailable: false };
});

export function useExpenses() {
  const { data, error: loadError, initialLoading, refresh } = useResource(expensesResource);

  // One wrapper for every write: timeout, friendly error, refresh after.
  const run = useCallback(async (op, action = 'save') => {
    try {
      await q(withTimeout(op()));
      await refresh();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: friendlyError(err, action) };
    }
  }, [refresh]);

  const addExpense = useCallback((e) => run(() => supabase.from('expenses').insert(expenseToRow(e))), [run]);
  const updateExpense = useCallback((id, e) => run(() => supabase.from('expenses').update(expenseToRow(e)).eq('id', id)), [run]);
  const deleteExpense = useCallback((id) => run(() => supabase.from('expenses').delete().eq('id', id), 'delete'), [run]);

  const addRecurring = useCallback((r) => run(() => supabase.from('recurring_expenses').insert(recurringToRow(r))), [run]);
  const updateRecurring = useCallback((id, r) => run(() => supabase.from('recurring_expenses').update(recurringToRow(r)).eq('id', id)), [run]);
  const deleteRecurring = useCallback((id) => run(() => supabase.from('recurring_expenses').delete().eq('id', id), 'delete'), [run]);

  return {
    expenses: data?.expenses || [],
    recurring: data?.recurring || [],
    loading: initialLoading,
    error: loadError && !data ? friendlyError(loadError) : null,
    setupNeeded: !!data?.unavailable,
    refresh,
    addExpense, updateExpense, deleteExpense,
    addRecurring, updateRecurring, deleteRecurring,
  };
}
