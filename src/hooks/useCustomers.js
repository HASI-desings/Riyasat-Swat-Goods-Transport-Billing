// CRUD for saved customers, sorted most-used first. Shared cache (see
// lib/store.js) — the New Bill autocomplete and the Customers page use
// the same copy, so neither waits on the network after the first load.
import { useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { withTimeout } from '../lib/withTimeout';
import { createResource, useResource, q } from '../lib/store';
import { friendlyError } from '../lib/messages';

export const customersResource = createResource(async () => {
  const rows = await q(
    supabase.from('customers').select('*').order('times_used', { ascending: false }).order('name', { ascending: true })
  );
  return rows || [];
}, { staleMs: 60000 });

async function write(op) {
  try {
    const { data, error } = await withTimeout(op());
    if (error) throw error;
    return { ok: true, data };
  } catch (err) {
    return { ok: false, reason: friendlyError(err, 'save') };
  }
}

export function useCustomers() {
  const { data, error: loadError, initialLoading, refresh } = useResource(customersResource);
  const customers = data || [];

  const addCustomer = useCallback(async (customer) => {
    const res = await write(() =>
      supabase
        .from('customers')
        .insert({
          name: customer.name,
          phone: customer.phone || null,
          default_destination: customer.defaultDestination || null,
          times_used: 1,
        })
        .select()
        .single()
    );
    if (res.ok) customersResource.mutate((list) => [res.data, ...(list || [])]);
    return res.ok ? { ok: true, customer: res.data } : res;
  }, []);

  const bumpUsage = useCallback(async (customerId) => {
    const res = await write(() => supabase.rpc('increment_customer_usage', { customer_id: customerId }));
    if (res.ok) refresh();
  }, [refresh]);

  const updateCustomer = useCallback(async (id, patch) => {
    const res = await write(() => supabase.from('customers').update(patch).eq('id', id));
    if (res.ok) customersResource.mutate((list) => (list || []).map((c) => (c.id === id ? { ...c, ...patch } : c)));
    return res;
  }, []);

  const deleteCustomer = useCallback(async (id) => {
    const res = await write(() => supabase.from('customers').delete().eq('id', id));
    if (res.ok) customersResource.mutate((list) => (list || []).filter((c) => c.id !== id));
    return res.ok ? res : { ...res, reason: friendlyError(null, 'delete') };
  }, []);

  const findByName = useCallback(
    (name) => customers.find((c) => c.name.toLowerCase() === (name || '').toLowerCase()),
    [customers]
  );

  const error = loadError && !data ? friendlyError(loadError) : null;
  return { customers, loading: initialLoading, error, refresh, addCustomer, updateCustomer, deleteCustomer, bumpUsage, findByName };
}
