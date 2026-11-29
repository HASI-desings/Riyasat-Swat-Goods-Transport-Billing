// CRUD + search for bills in Supabase, with an offline-first save path:
// if the network write fails, the bill is queued locally and synced
// automatically once the connection returns (security.md).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { offlineQueue } from '../lib/storage';
import { reserveNextBillNumber } from '../lib/billNumber';
import { withTimeout } from '../lib/withTimeout';
import { createResource, useResource, q } from '../lib/store';
import { friendlyError } from '../lib/messages';

function toRow(bill) {
  return {
    bill_number: bill.billNumber,
    date: bill.date,
    branch_id: bill.branchId,
    sender_name: bill.senderName,
    sender_phone: bill.senderPhone || null,
    receiver_name: bill.receiverName,
    receiver_phone: bill.receiverPhone || null,
    destination: bill.destination,
    substance_type: bill.substanceType,
    weight_or_volume: bill.weightOrVolume || null,
    piece_count: bill.pieceCount,
    rate_per_piece: bill.ratePerPiece,
    discounted_rate: bill.discountedRate || null,
    amount: bill.amount,
    toll_tax: bill.tollTax,
    company_commission: bill.companyCommission,
    labour_cost: bill.labourCost,
    kharcha: bill.kharcha,
    total_amount: bill.total,
  };
}

function fromRow(row) {
  return {
    id: row.id,
    billNumber: row.bill_number,
    date: row.date,
    branchId: row.branch_id,
    senderName: row.sender_name,
    senderPhone: row.sender_phone,
    receiverName: row.receiver_name,
    receiverPhone: row.receiver_phone,
    destination: row.destination,
    substanceType: row.substance_type,
    weightOrVolume: row.weight_or_volume,
    pieceCount: row.piece_count,
    ratePerPiece: row.rate_per_piece,
    discountedRate: row.discounted_rate,
    amount: row.amount,
    tollTax: row.toll_tax,
    companyCommission: row.company_commission,
    labourCost: row.labour_cost,
    kharcha: row.kharcha,
    total: row.total_amount,
    createdAt: row.created_at,
  };
}

// One shared, cached copy of all bills for every screen (see lib/store.js).
export const billsResource = createResource(async () => {
  const rows = await q(supabase.from('bills').select('*').order('bill_number', { ascending: false }));
  return (rows || []).map(fromRow);
});

// Only one queue flush at a time, even if several screens mount at once —
// otherwise a queued bill could be inserted twice.
let syncing = false;

export function useBills() {
  const { data, error: loadError, initialLoading, refresh } = useResource(billsResource);
  const bills = data || [];
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Attempt to flush any locally-queued bills that failed to save earlier.
  const syncQueue = useCallback(async () => {
    if (syncing) return;
    const queued = offlineQueue.getAll();
    if (!queued.length) return;
    syncing = true;
    try {
      for (const entry of queued) {
        try {
          const { error: err } = await withTimeout(supabase.from('bills').insert(toRow(entry.bill)));
          if (!err) offlineQueue.remove(entry.localId);
        } catch {
          // still offline / still failing — leave in queue, try again next time
        }
      }
      refresh();
    } finally {
      syncing = false;
    }
  }, [refresh]);

  useEffect(() => {
    if (isOnline) syncQueue();
  }, [isOnline, syncQueue]);

  const saveBill = useCallback(async (billWithoutNumber) => {
    let billNumber = billWithoutNumber.billNumber;
    const insert = async (bill) => {
      const { data: inserted, error: err } = await withTimeout(
        supabase.from('bills').insert(toRow(bill)).select().single()
      );
      return { inserted, err };
    };
    try {
      if (!billNumber) billNumber = await withTimeout(reserveNextBillNumber());
      let { inserted, err } = await insert({ ...billWithoutNumber, billNumber });
      // Duplicate bill number race — retry once with a fresh number.
      if (err && err.code === '23505') {
        const retryNumber = await withTimeout(reserveNextBillNumber());
        ({ inserted, err } = await insert({ ...billWithoutNumber, billNumber: retryNumber }));
      }
      if (err) throw err;
      const saved = fromRow(inserted);
      // Show it everywhere immediately; confirm with a quiet refresh.
      billsResource.mutate((list) => [saved, ...(list || []).filter((b) => b.id !== saved.id)]);
      refresh();
      return { ok: true, bill: saved };
    } catch (err) {
      // Network/Supabase failure — never lose the admin's typed data.
      // Queue locally (with a temporary number if none was reserved) and
      // report a friendly, non-technical error with a retry action.
      const fallbackNumber = billNumber || `TEMP-${Date.now()}`;
      offlineQueue.add({ ...billWithoutNumber, billNumber: fallbackNumber });
      return { ok: false, queued: true, reason: friendlyError(err, 'save') };
    }
  }, [refresh]);

  const search = useCallback((query) => {
    if (!query) return bills;
    const ql = query.toLowerCase();
    return bills.filter((b) =>
      [b.billNumber, b.senderName, b.receiverName, b.destination, b.substanceType]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(ql))
    );
  }, [bills]);

  const error = loadError && !data ? friendlyError(loadError) : null;
  return { bills, loading: initialLoading, error, isOnline, refresh, saveBill, search, syncQueue };
}
