// A single delivery row for Inventory / History. Tapping it opens the
// full receipt-style detail sheet (DeliverySlipTemplate) with a prominent
// Call button — a real tel: link, so tapping it opens the phone's dialer
// with the receiver's number already filled in.
import React, { memo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import DeliverySlipTemplate from './DeliverySlipTemplate';
import Icon from './Icon';

function DeliveryListItem({ delivery, onMarkDelivered, onMarkPending, branchLabel }) {
  const [open, setOpen] = useState(false);
  const slipRef = useRef(null);
  const isPending = delivery.status === 'pending';

  return (
    <>
      <div
        className={`list-item order-row${isPending ? '' : ' is-delivered'}`}
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter') setOpen(true); }}
      >
        {/* Status first, with the Delivered action right beside it. */}
        <div className="order-status">
          <span className={`status-badge status-${delivery.status}`}>
            {isPending ? 'Pending' : 'Delivered'}
          </span>
          {isPending && onMarkDelivered && (
            <button
              type="button"
              className="btn-deliver"
              onClick={(e) => {
                e.stopPropagation();
                onMarkDelivered(delivery.id);
              }}
            >
              <Icon name="check" size={14} strokeWidth={2.8} />
              Delivered
            </button>
          )}
        </div>
        <div className="order-body">
          <div className="title">{delivery.receiverName} · {delivery.pieceCount} pcs</div>
          <div className="subtitle">
            {delivery.substanceType}
            {delivery.originCity ? ` · from ${delivery.originCity}` : ''}
            {delivery.sourceCompany ? ` (${delivery.sourceCompany})` : ''}
            {' · '}{delivery.dateReceived}
            {branchLabel ? ` · ${branchLabel}` : ''}
          </div>
        </div>
        <Icon name="chevronRight" className="row-chevron" />
      </div>

      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <motion.div
            className="sheet"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            onClick={(e) => e.stopPropagation()}
            style={{ maxHeight: '90vh', overflowY: 'auto' }}
          >
            <div className="sheet-grip" aria-hidden="true" />
            <div className="print-area">
              <DeliverySlipTemplate ref={slipRef} delivery={delivery} />
            </div>

            <div className="sheet-action-grid">
              <a href={`tel:${(delivery.receiverPhone || '').replace(/[^\d+]/g, '')}`} className="btn btn-primary">
                <Icon name="phone" /> Call Receiver
              </a>
              <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                <Icon name="print" /> Print
              </button>
              {delivery.status === 'pending' ? (
                <button type="button" className="btn btn-success span-2" onClick={() => { onMarkDelivered(delivery.id); setOpen(false); }}>
                  <Icon name="check" /> Mark Delivered
                </button>
              ) : (
                <button type="button" className="btn btn-secondary span-2" onClick={() => { onMarkPending(delivery.id); setOpen(false); }}>
                  <Icon name="undo" /> Move back to Pending
                </button>
              )}
              <button type="button" className="btn btn-ghost span-2" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}

// Memoised: list re-renders (branch/tab switches) skip unchanged rows.
export default memo(DeliveryListItem);
