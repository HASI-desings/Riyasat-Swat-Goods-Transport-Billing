// CRUD + search for the Receiving module. A "delivery" here is an item
// that arrived FROM another transport company/city and is sitting in our
// inventory waiting for the receiver to be called and handed the item —
// the reverse flow of our own outgoing bills.
import { useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabaseClient';
import { withTimeout } from '../lib/withTimeout';
import { createResource, useResource, q } from '../lib/store';
import { friendlyError } from '../lib/messages';

function toRow(d) {
  return {
    date_received: d.dateReceived,
    source_company: d.sourceCompany || null,
    origin_city: d.originCity || null,
    original_bill_number: d.originalBillNumber || null,
    sender_name: d.senderName,
    sender_phone: d.senderPhone || null,
    receiver_name: d.receiverName,
    receiver_phone: d.receiverPhone,
    substance_type: d.substanceType,
    weight_or_volume: d.weightOrVolume || null,
    piece_count: d.pieceCount,
    cost: d.cost || null,
    godam_charges: d.godamCharges || null,
    labour_cost: d.labourCost || null,
    notes: d.notes || null,
    branch_id: d.branchId || null,
  };
}

// True when the DB doesn't have deliveries.branch_id yet (migration
// 20261128 not run). We then save without it rather than failing.
function isMissingBranchColumn(err) {
  return !!err && /branch_id/.test(err.message || '') && (err.code === '42703' || err.code === 'PGRST204' || /column/i.test(err.message || ''));
}

function fromRow(row) {
  return {
    id: row.id,
    dateReceived: row.date_received,
    sourceCompany: row.source_company,
    originCity: row.origin_city,
    originalBillNumber: row.original_bill_number,
    senderName: row.sender_name,
    senderPhone: row.sender_phone,
    receiverName: row.receiver_name,
    receiverPhone: row.receiver_phone,
    substanceType: row.substance_type,
    weightOrVolume: row.weight_or_volume,
    pieceCount: row.piece_count,
    cost: row.cost,
    godamCharges: row.godam_charges,
    labourCost: row.labour_cost,
    notes: row.notes,
    branchId: row.branch_id ?? null,
    status: row.status,
    deliveredAt: row.delivered_at,
    createdAt: row.created_at,
  };
}

// One shared, cached copy of all deliveries for every screen.
export const deliveriesResource = createResource(async () => {
  const rows = await q(supabase.from('deliveries').select('*').order('created_at', { ascending: false }));
  return (rows || []).map(fromRow);
});

export function useDeliveries() {
  const { data, error: loadError, initialLoading, refresh } = useResource(deliveriesResource);
  const deliveries = data || [];

  const addDelivery = useCallback(async (delivery) => {
    try {
      let { data: row, error: err } = await withTimeout(
        supabase.from('deliveries').insert(toRow(delivery)).select().single()
      );
      if (isMissingBranchColumn(err)) {
        const { branch_id: _omit, ...rowWithoutBranch } = toRow(delivery);
        ({ data: row, error: err } = await withTimeout(
          supabase.from('deliveries').insert(rowWithoutBranch).select().single()
        ));
      }
      if (err) throw err;
      const saved = fromRow(row);
      deliveriesResource.mutate((list) => [saved, ...(list || [])]);
      refresh();
      return { ok: true, delivery: saved };
    } catch (err) {
      return { ok: false, reason: friendlyError(err, 'save') };
    }
  }, [refresh]);

  // Status changes are optimistic: the row moves between Pending and
  // Delivered instantly, then the DB write confirms it (or it's rolled
  // back with an error if the write fails).
  const setStatus = useCallback(async (id, status) => {
    const patch = status === 'delivered'
      ? { status: 'delivered', delivered_at: new Date().toISOString() }
      : { status: 'pending', delivered_at: null };
    const previous = deliveriesResource.getState().data;
    deliveriesResource.mutate((list) =>
      (list || []).map((d) => (d.id === id ? { ...d, status: patch.status, deliveredAt: patch.delivered_at } : d))
    );
    try {
      const { error: err } = await withTimeout(supabase.from('deliveries').update(patch).eq('id', id));
      if (err) throw err;
      return { ok: true };
    } catch (err) {
      deliveriesResource.mutate(previous);
      return { ok: false, reason: friendlyError(err, 'update') };
    }
  }, []);

  const markDelivered = useCallback((id) => setStatus(id, 'delivered'), [setStatus]);
  const markPending = useCallback((id) => setStatus(id, 'pending'), [setStatus]);

  const inventory = useMemo(() => deliveries.filter((d) => d.status === 'pending'), [deliveries]);
  const delivered = useMemo(() => deliveries.filter((d) => d.status === 'delivered'), [deliveries]);

  const search = useCallback((query, list = deliveries) => {
    if (!query) return list;
    const ql = query.toLowerCase();
    return list.filter((d) =>
      [d.receiverName, d.receiverPhone, d.senderName, d.originCity, d.sourceCompany, d.substanceType, d.originalBillNumber]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(ql))
    );
  }, [deliveries]);

  const error = loadError && !data ? friendlyError(loadError) : null;
  return { deliveries, inventory, delivered, loading: initialLoading, error, refresh, addDelivery, markDelivered, markPending, search };
}
