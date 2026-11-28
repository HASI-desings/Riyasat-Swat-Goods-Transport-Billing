// Short inline error under a field. Animates in/out so fixing a field
// clears the red state smoothly rather than snapping.
import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export default function FieldError({ message, id }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key="err"
          id={id}
          className="field-error"
          role="alert"
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: 'auto', y: 0 }}
          exit={{ opacity: 0, height: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
