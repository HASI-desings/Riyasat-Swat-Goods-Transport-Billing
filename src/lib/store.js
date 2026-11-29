// Shared in-memory data cache (stale-while-revalidate).
//
// Why: before this, every page and every History tab switch re-downloaded
// all bills/deliveries from Supabase (Tokyo region) and showed "Loading…"
// each time — slow on Pakistani mobile networks, and a stalled request
// could hang forever. Now:
//   - each dataset is fetched ONCE and shared by every screen
//   - switching pages/tabs shows cached data instantly
//   - data refreshes quietly in the background when it's older than
//     `staleMs`, when the app comes back to the foreground, or when the
//     connection returns
//   - concurrent requests for the same data are merged into one
//   - every request has a timeout, so nothing can spin forever
import { useEffect, useSyncExternalStore } from 'react';
import { withTimeout } from './withTimeout';

const registry = new Set();

export function createResource(fetcher, { staleMs = 30000, timeoutMs = 15000 } = {}) {
  let state = { data: undefined, error: null, loading: false, fetchedAt: 0 };
  const subscribers = new Set();
  let inflight = null;

  const set = (patch) => {
    state = { ...state, ...patch };
    subscribers.forEach((fn) => fn());
  };

  const resource = {
    getState: () => state,
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    get hasSubscribers() {
      return subscribers.size > 0;
    },
    /** Fetch if missing or stale (or always, with force). Never throws. */
    load({ force = false } = {}) {
      if (inflight) return inflight;
      const fresh = state.data !== undefined && Date.now() - state.fetchedAt < staleMs;
      if (fresh && !force) return Promise.resolve(state.data);
      set({ loading: true });
      inflight = (async () => {
        try {
          const data = await withTimeout(fetcher(), timeoutMs);
          set({ data, error: null, loading: false, fetchedAt: Date.now() });
          return data;
        } catch (err) {
          // Keep any data we already have — just flag the error.
          set({ error: err || new Error('load-failed'), loading: false });
          return state.data;
        } finally {
          inflight = null;
        }
      })();
      return inflight;
    },
    /** Update the cached data locally (optimistic updates, inserts). */
    mutate(updater) {
      const data = typeof updater === 'function' ? updater(state.data) : updater;
      set({ data, fetchedAt: Date.now() });
    },
    markStale() {
      state = { ...state, fetchedAt: 0 };
    },
  };

  registry.add(resource);
  return resource;
}

/** Subscribe a component to a resource and make sure it's loaded. */
export function useResource(resource) {
  const state = useSyncExternalStore(resource.subscribe, resource.getState, resource.getState);
  useEffect(() => {
    resource.load();
  }, [resource]);
  return {
    ...state,
    // "loading" only when there's nothing to show yet — never flashes
    // a spinner over data the user is already looking at.
    initialLoading: state.data === undefined && !state.error,
    refresh: () => resource.load({ force: true }),
  };
}

/** Warm every cache in the background (called once after sign-in). */
export function prefetchAll(resources) {
  resources.forEach((r) => r.load());
}

// Refresh what's on screen when the app returns to the foreground or the
// connection comes back.
function revalidateVisible() {
  registry.forEach((r) => {
    r.markStale();
    if (r.hasSubscribers) r.load();
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', revalidateVisible);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') revalidateVisible();
  });
}

/** Unwrap a Supabase response: return data or throw its error. */
export async function q(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
