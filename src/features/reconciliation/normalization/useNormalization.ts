import { useEffect, useState } from 'react'
import type { DatasetMappingState } from '../mapping/model'
import type { ImportedDataset } from '../import/model'
import { defaults, type Settings } from './values'
import { normalize, type NormalizedDataset } from './engine'

function initial(mapping: DatasetMappingState['mapping'] | null) {
  return {
    mapping,
    settings: defaults,
    revision: 0,
    result: null as NormalizedDataset | null,
    pending: null as ImportedDataset | null,
  }
}
export function useNormalization(state: DatasetMappingState) {
  const mapping = state.confirmed ? state.mapping : null
  const [slot, set] = useState(() => initial(mapping))
  if (mapping !== slot.mapping) set(initial(mapping))
  useEffect(() => {
    const data = slot.pending
    if (!data || !state.confirmed || state.mapping !== slot.mapping) return
    const timer = setTimeout(() => {
      const result = normalize(data, state, slot.settings, slot.revision)
      set((current) => (current === slot ? { ...slot, pending: null, result } : current))
    }, 30)
    return () => clearTimeout(timer)
  }, [slot, state])
  return {
    ...slot,
    restore: (result: NormalizedDataset) =>
      set({
        mapping: result.mapping,
        result,
        settings: result.settings,
        revision: result.revision,
        pending: null,
      }),
    update: (patch: Partial<Settings>) =>
      set({ ...initial(mapping), settings: { ...slot.settings, ...patch }, revision: slot.revision + 1 }),
    run: (pending: ImportedDataset) => set({ ...slot, pending, result: null }),
    confirm: () =>
      set((current) => {
        const r = current.result
        if (
          !r ||
          r.mapping !== mapping ||
          r.revision !== current.revision ||
          !r.counts.ready ||
          r.counts.invalid ||
          r.counts['needs-review']
        )
          return current
        return { ...current, result: { ...r, confirmed: true, confirmedAt: new Date().toISOString() } }
      }),
  }
}
