// "All Branches" + every branch, as a compact select. Shared by History
// and Revenue. value === 'all' means no filter.
import React from 'react';
import { branches } from '../data/defaultPresets';

export function branchLabel(branchId) {
  const b = branches.find((x) => x.id === branchId);
  return b ? `${b.label} · ${b.address}` : null;
}

export function matchesBranch(branchFilter, branchId) {
  return branchFilter === 'all' || branchId === branchFilter;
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
