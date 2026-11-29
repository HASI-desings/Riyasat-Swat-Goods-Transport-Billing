// Long lists without lag. Renders the first `pageSize` rows immediately and
// the rest as the user scrolls near the bottom (or taps "Show more").
//
// Why: History/Revenue can hold thousands of bills. Rendering every row on
// each branch or tab switch froze budget phones for seconds; rendering ~40
// rows keeps every switch under one frame-ish, whatever the data size.
//
// `resetKey` — change it (e.g. branch + search) to jump back to the top page.
import React, { useEffect, useRef, useState } from 'react';

export default function IncrementalList({ items, renderItem, resetKey, pageSize = 40, className = 'list' }) {
  // Count is stored with the key it belongs to, so a new filter starts at
  // one page in the very same render (no extra render, no flash).
  const [state, setState] = useState({ key: resetKey, count: pageSize });
  const count = state.key === resetKey ? state.count : pageSize;
  const sentinelRef = useRef(null);
  const hasMore = count < items.length;

  const showMore = () =>
    setState((s) => ({ key: resetKey, count: (s.key === resetKey ? s.count : pageSize) + pageSize }));

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) showMore();
      },
      { rootMargin: '800px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, resetKey, count]);

  return (
    <div className={className}>
      {items.slice(0, count).map(renderItem)}
      {hasMore && (
        <div ref={sentinelRef} className="list-more">
          <button type="button" className="btn btn-secondary btn-sm" onClick={showMore}>
            Show more · {items.length - count} left
          </button>
        </div>
      )}
    </div>
  );
}
