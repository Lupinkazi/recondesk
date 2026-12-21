import type { Field } from './fields.ts'

export type HeaderConfiguration =
  | { kind: 'header'; sourceRow: number }
  | { kind: 'none'; sourceRow: number }

export type AmountMapping =
  | { kind: 'single'; amount?: string; direction?: string }
  | { kind: 'debit-credit'; debit?: string; credit?: string }

export interface ColumnMapping {
  version: 1
  datasetId: string
  header?: HeaderConfiguration
  core: Partial<Record<Exclude<Field, 'amount' | 'direction' | 'debit' | 'credit'>, string>>
  amount: AmountMapping
}

export interface DatasetMappingState {
  mapping: ColumnMapping
  manual: string[]
  confirmedAt?: string
  confirmed: boolean
  needsReview: boolean
}

export interface SourceColumn {
  id: string
  index: number
  name: string
  samples: string[]
}

export interface MappingSuggestion {
  columnId: string
  field?: Field
  confidence: 'Exact header match' | 'Known alias match' | 'Possible match based on evidence' | 'No suggestion'
  reason: string
  accepted: boolean
  conflict?: string
}

export interface MappingWarning { message: string }
export interface MappingValidationResult {
  errors: string[]
  warnings: MappingWarning[]
  valid: boolean
}
