// Floating "NEW BILL" button, fixed bottom-right. Shown after a bill is
// saved. Rendered through a portal so page transition transforms can
// never pull it out of its fixed position.
import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

export default function NewBillFab({ show, onClick }) {
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          className="fab"
          onClick={onClick}
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 20 }}
          transition={{ type: 'spring', bounce: 0.35, duration: 0.5 }}
          whileTap={{ scale: 0.95 }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Bill
        </motion.button>
      )}
    </AnimatePresence>,
    document.body
  );
}
