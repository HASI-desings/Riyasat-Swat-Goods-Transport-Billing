// Print / WhatsApp / Save-as-PNG — all three render from the SlipTemplate
// node passed in via slipRef, so output is always pixel-identical.
import React, { useState } from 'react';
import { exportSlipAsPng } from '../lib/exportImage';
import { shareSlipToWhatsApp } from '../lib/whatsappShare';
import { useToast } from './Toast';
import Icon from './Icon';

export default function ShareActions({ slipRef, bill }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const handlePrint = () => window.print();

  const handlePng = async () => {
    setBusy('png');
    const res = await exportSlipAsPng(slipRef.current, `${bill.billNumber || 'bill'}.png`);
    setBusy(null);
    if (res.ok) toast.success('Slip saved as image');
    else toast.error('Download not available — try Print instead.');
  };

  const handleWhatsApp = async () => {
    setBusy('wa');
    const res = await shareSlipToWhatsApp(slipRef.current, {
      phone: bill.receiverPhone || bill.senderPhone,
      text: `Bill ${bill.billNumber} — Riyasat Swat Goods Transport`,
    });
    setBusy(null);
    if (!res.ok) toast.error('Sharing not available — try Print or Save as PNG instead.');
  };

  return (
    <div className="share-panel card">
      <h3 className="card-title">Share this slip</h3>
      <span className="card-hint">Print it, send it on WhatsApp, or save it as an image</span>
      <div className="share-grid">
        <button type="button" className="btn btn-primary btn-lg" onClick={handlePrint}>
          <Icon name="print" size={20} /> Print
        </button>
        <button type="button" className={`btn btn-whatsapp btn-lg${busy === 'wa' ? ' is-loading' : ''}`} onClick={handleWhatsApp}>
          {busy === 'wa' ? <span className="spinner" aria-hidden="true" /> : <Icon name="whatsapp" size={20} />} WhatsApp
        </button>
        <button type="button" className={`btn btn-secondary btn-lg${busy === 'png' ? ' is-loading' : ''}`} onClick={handlePng}>
          {busy === 'png' ? <span className="spinner" aria-hidden="true" /> : <Icon name="download" size={20} />} Save as PNG
        </button>
      </div>
    </div>
  );
}
