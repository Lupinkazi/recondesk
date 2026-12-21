import { useState } from 'react'
import { useNormalization } from '../normalization/useNormalization'
import { initial } from './mapping'

export function useColumnMapping(datasetId?: string) {
  const [state, setState] = useState(() => initial(datasetId ?? ''))
  // Reset before rendering children, including when replacement completes off-page.
  if (state.mapping.datasetId !== (datasetId ?? '')) setState(initial(datasetId ?? ''))
  return { state, setState, normalization: useNormalization(state) }
}

export type MappingSlot = ReturnType<typeof useColumnMapping>

