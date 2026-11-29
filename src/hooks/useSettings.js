// Substance presets. Seeded from defaultPresets.js and stored in the single
// Supabase `settings` row. Shared cache — fetched once, not on every page
// (it used to be re-fetched by New Bill, Receiving and Settings each time).
import { useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { createResource, useResource, q } from '../lib/store';
import { defaultPresets } from '../data/defaultPresets';

export const settingsResource = createResource(async () => {
  const row = await q(supabase.from('settings').select('*').limit(1).maybeSingle());
  if (row) return row;
  // No settings row yet — create the single admin settings record.
  return q(supabase.from('settings').insert({ substance_presets: defaultPresets }).select().single());
}, { staleMs: 5 * 60000 });

export function useSettings() {
  const { data, initialLoading, refresh } = useResource(settingsResource);
  const presets = data?.substance_presets?.length ? data.substance_presets : defaultPresets;

  const savePresets = useCallback(async (nextPresets) => {
    const current = settingsResource.getState().data;
    settingsResource.mutate((row) => ({ ...(row || {}), substance_presets: nextPresets }));
    if (!current?.id) return { ok: false };
    const { error: err } = await supabase.from('settings').update({ substance_presets: nextPresets }).eq('id', current.id);
    if (err) settingsResource.mutate(current);
    return { ok: !err };
  }, []);

  const addPreset = useCallback((name) => {
    if (!name?.trim()) return;
    savePresets([...new Set([...presets, name.trim()])]);
  }, [presets, savePresets]);

  const removePreset = useCallback((name) => {
    savePresets(presets.filter((p) => p !== name));
  }, [presets, savePresets]);

  return { presets, loading: initialLoading, error: null, addPreset, removePreset, refresh };
}
