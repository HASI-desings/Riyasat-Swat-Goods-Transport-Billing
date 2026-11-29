// Floating "NEW BILL" button, fixed bottom-right. Shown after a bill is saved.
import React from 'react';
import FloatingDock, { DockButton } from './FloatingDock';
import Icon from './Icon';

export default function NewBillFab({ show, onClick }) {
  return (
    <FloatingDock>
      {show && (
        <DockButton key="new-bill" onClick={onClick}>
          <Icon name="plus" size={20} strokeWidth={2.6} />
          New Bill
        </DockButton>
      )}
    </FloatingDock>
  );
}
