// Screen 5 — substance preset manager and branch reassignment.
// (Revenue totals moved to the Revenue page.)
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useSettings } from '../hooks/useSettings';
import Icon from '../components/Icon';

export default function SettingsPage({ branches, selectBranch, currentBranchId }) {
  const { presets, addPreset, removePreset } = useSettings();
  const [newPreset, setNewPreset] = useState('');

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <header className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">This device's branch and substance presets</p>
        </div>
      </header>

      <div className="section-title">Branch</div>
      <div className="card settings-card">
        {branches.map((b) => (
          <button
            key={b.id}
            className={`list-item branch-option${b.id === currentBranchId ? ' selected' : ''}`}
            onClick={() => selectBranch(b.id)}
          >
            <div>
              <div className="title">{b.label}</div>
              <div className="subtitle">{b.address}</div>
            </div>
            {b.id === currentBranchId && <span className="check-mark" aria-label="Selected">✓</span>}
          </button>
        ))}
      </div>

      <div className="section-title">Substance Presets</div>
      <div className="card">
        {presets.map((p) => (
          <div key={p} className="list-item preset-row">
            <span>{p}</span>
            <button type="button" className="btn btn-danger btn-icon btn-sm" onClick={() => removePreset(p)} aria-label={`Remove ${p}`}><Icon name="trash" size={16} /></button>
          </div>
        ))}
        <form
          className="inline-add"
          onSubmit={(e) => { e.preventDefault(); addPreset(newPreset); setNewPreset(''); }}
        >
          <div className="field">
            <input type="text" placeholder="New preset name" value={newPreset} onChange={(e) => setNewPreset(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary"><Icon name="plus" size={17} strokeWidth={2.6} /> Add</button>
        </form>
      </div>
    </motion.div>
  );
}
