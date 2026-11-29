// Fixed bottom-right action dock (Back, New Bill...). Rendered through a
// portal so page-transition transforms never pull it out of place.
import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

export default function FloatingDock({ children }) {
  return createPortal(
    <div className="fab-dock">
      <AnimatePresence>{children}</AnimatePresence>
    </div>,
    document.body
  );
}

// One floating button. `variant` = 'primary' | 'secondary'.
export function DockButton({ onClick, variant = 'primary', children, delay = 0, ...rest }) {
  return (
    <motion.button
      type="button"
      className={`fab${variant === 'secondary' ? ' fab-secondary' : ''}`}
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.85, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 16 }}
      transition={{ type: 'spring', bounce: 0.3, duration: 0.5, delay }}
      whileTap={{ scale: 0.95 }}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
