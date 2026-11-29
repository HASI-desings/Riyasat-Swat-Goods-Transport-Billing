// Branch filtering, shared by History and Revenue.
//   <BranchTabs>   — one tab per branch (+ All Branches), with counts
//   <BranchFilter> — compact dropdown version
// value === 'all' means no filter.
import React from 'react';
import { motion } from 'framer-motion';
import { branches } from '../data/defaultPresets';

export function branchLabel(branchId) {
  const b = branches.find((x) => x.id === branchId);
  return b ? `${b.label} · ${b.address}` : null;
}

export function matchesBranch(branchFilter, branchId) {
  return branchFilter === 'all' || branchId === branchFilter;
}

/** Counts per branch id (+ 'all') for a list of items with `branchId`. */
export function countByBranch(items) {
  const counts = { all: items.length };
  for (const b of branches) counts[b.id] = 0;
  for (const it of items) if (counts[it.branchId] !== undefined) counts[it.branchId] += 1;
  return counts;
}

export function BranchTabs({ value, onChange, counts, layoutId = 'branch-tabs' }) {
  const options = [{ id: 'all', label: 'All Branches', address: 'Every branch' }, ...branches];
  return (
    <div className="branch-tabs" role="tablist" aria-label="Branch">
      {options.map((b) => {
        const active = value === b.id;
        return (
          <button
            key={b.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`branch-tab${active ? ' active' : ''}`}
            onClick={() => onChange(b.id)}
          >
            {active && <motion.span layoutId={layoutId} className="branch-tab-bg" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} />}
            <span className="branch-tab-text">
              <span className="branch-tab-name">{b.label}</span>
              <span className="branch-tab-addr">{b.address}</span>
            </span>
            {counts && <span className="count-chip">{counts[b.id] ?? 0}</span>}
          </button>
        );
      })}
    </div>
  );
}

export default function BranchFilter({ value, onChange, id = 'branch-filter' }) {
  return (
    <div className="field branch-filter">
      <label htmlFor={id}>Branch</label>
      <div className="select-wrap">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.label} — {b.address}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
