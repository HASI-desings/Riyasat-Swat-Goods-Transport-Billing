// Screen 2 — clean printable layout using SlipTemplate, with Print /
// WhatsApp / Save-as-PNG actions.
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import SlipTemplate from '../components/SlipTemplate';
import ShareActions from '../components/ShareActions';
import FloatingDock, { DockButton } from '../components/FloatingDock';
import Icon from '../components/Icon';
import { formatBillNumber } from '../lib/billNumber';
import { friendlyError } from '../lib/messages';
import ErrorBanner from '../components/ErrorBanner';
import { supabase } from '../lib/supabaseClient';
import { withTimeout } from '../lib/withTimeout';
import { billsResource } from '../hooks/useBills';
import { draftStorage, lastSavedStorage } from '../lib/storage';

export default function SlipPreviewPage() {
  const { billId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const slipRef = useRef(null);
  // Instant when we came from a list (router state) or the bill is already
  // in the shared cache; only a cold direct link has to fetch.
  const initial = location.state?.bill || billsResource.getState().data?.find((b) => b.id === billId) || null;
  const [bill, setBill] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (bill) return;
    (async () => {
      setLoading(true);
      let data = null;
      let err = null;
      try {
        ({ data, error: err } = await withTimeout(supabase.from('bills').select('*').eq('id', billId).maybeSingle()));
      } catch (e) {
        err = e;
      }
      if (err) setError(friendlyError(err));
      else if (data) {
        setBill({
          id: data.id,
          billNumber: data.bill_number,
          date: data.date,
          branchId: data.branch_id,
          senderName: data.sender_name,
          senderPhone: data.sender_phone,
          receiverName: data.receiver_name,
          receiverPhone: data.receiver_phone,
          destination: data.destination,
          substanceType: data.substance_type,
          weightOrVolume: data.weight_or_volume,
          pieceCount: data.piece_count,
          ratePerPiece: data.rate_per_piece,
          discountedRate: data.discounted_rate,
          amount: data.amount,
          tollTax: data.toll_tax,
          companyCommission: data.company_commission,
          labourCost: data.labour_cost,
          kharcha: data.kharcha,
          total: data.total_amount,
        });
      } else {
        setError('This bill could not be found.');
      }
      setLoading(false);
    })();
  }, [billId, bill]);

  if (loading) return <div className="page-skeleton" aria-label="Loading bill"><span /><span /><span /></div>;
  if (error) return <ErrorBanner message={error} onRetry={() => window.location.reload()} />;
  if (!bill) return null;

  // Remember where we came from so the back link returns there — history
  // shouldn't force a detour through New Bill just to get back to itself.
  const cameFromHistory = location.state?.from === 'history';
  const cameFromNew = location.state?.from === 'new';
  const backTo = location.state?.backTo || (cameFromHistory ? '/history' : '/');
  const backLabel = (location.state?.backLabel || (cameFromHistory ? 'History' : 'New Bill')).replace(/^←\s*/, '');

  function startNewBill() {
    lastSavedStorage.clear();
    draftStorage.clear();
    navigate('/');
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Bill {formatBillNumber(bill.billNumber)}</h1>
          <p className="page-sub">{bill.senderName} → {bill.receiverName}</p>
        </div>
      </header>

      <div className="slip-layout">
        <div className="print-area slip-frame">
          <SlipTemplate ref={slipRef} bill={bill} />
        </div>
        <ShareActions slipRef={slipRef} bill={bill} />
      </div>

      {/* Back (and New Bill after a fresh save) — bottom-right */}
      <FloatingDock>
        {cameFromNew && (
          <DockButton key="new" onClick={startNewBill}>
            <Icon name="plus" size={20} strokeWidth={2.6} /> New Bill
          </DockButton>
        )}
        <DockButton key="back" variant="secondary" onClick={() => navigate(backTo)} delay={0.05} aria-label={`Back to ${backLabel}`}>
          <Icon name="back" size={20} strokeWidth={2.6} /> Back to {backLabel}
        </DockButton>
      </FloatingDock>
    </motion.div>
  );
}
