// Screen 5 — substance preset manager and branch reassignment.
// (Revenue totals moved to the Revenue page.)
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useSettings } from '../hooks/useSettings';

export default function SettingsPage({ branches, selectBranch, currentBranchId }) {
  const { presets, addPreset, removePreset } = useSettings();
  const [newPreset, setNewPreset] = useState('');

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <div className="section-title">Branch</div>
      <div className="card" style={{ marginBottom: 20 }}>
        {branches.map((b) => (
          <button
            key={b.id}
            className="list-item"
            style={{ width: '100%', textAlign: 'left', border: b.id === currentBranchId ? '1px solid var(--amber-500)' : undefined }}
            onClick={() => selectBranch(b.id)}
          >
            <div>
              <div className="title">{b.label}</div>
              <div className="subtitle">{b.address}</div>
            </div>
            {b.id === currentBranchId && <span style={{ color: 'var(--amber-400)' }}>✓</span>}
          </button>
        ))}
      </div>

      <div className="section-title">Substance Presets</div>
      <div className="card">
        {presets.map((p) => (
          <div key={p} className="list-item">
            <span>{p}</span>
            <button className="btn btn-danger" onClick={() => removePreset(p)}>Remove</button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input
            type="text"
            placeholder="New preset name"
            value={newPreset}
            onChange={(e) => setNewPreset(e.target.value)}
            style={{ flex: 1, background: 'var(--navy-700)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: 'var(--slate-100)' }}
          />
          <button className="btn btn-primary" onClick={() => { addPreset(newPreset); setNewPreset(''); }}>Add</button>
        </div>
      </div>
    </motion.div>
  );
}
