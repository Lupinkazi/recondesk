import type { ImportedDataset } from '../import/model.ts'
import { firstIndex, headerIssue, possibleDate, sourceColumns } from './detection.ts'
import { fields, identify, label, normalize, type Field } from './fields.ts'
import type { AmountMapping, ColumnMapping, DatasetMappingState, HeaderConfiguration, MappingSuggestion, MappingValidationResult, SourceColumn } from './model.ts'

export function initial(datasetId: string): DatasetMappingState {
  return { mapping: { version: 1, datasetId, core: {}, amount: { kind: 'single' } },
    manual: [], confirmed: false, needsReview: false }
}

export function edit(state: DatasetMappingState): DatasetMappingState {
  return { ...state, confirmed: false, needsReview: state.needsReview || state.confirmed }
}

export function configure(state: DatasetMappingState, header?: HeaderConfiguration, data?: ImportedDataset) {
  const next = initial(state.mapping.datasetId)
  next.mapping.header = header
  if (data && header?.kind === 'header') {
    const names = sourceColumns(data, header).map(column => identify(column.name))
    if (!names.includes('amount') && !names.includes('direction') &&
        names.filter(name => name === 'debit').length === 1 &&
        names.filter(name => name === 'credit').length === 1) {
      next.mapping.amount = { kind: 'debit-credit' }
    }
  }
  next.needsReview = edit(state).needsReview
  return next
}

export function changeMode(state: DatasetMappingState, kind: AmountMapping['kind']) {
  if (kind === state.mapping.amount.kind) return state
  const core = state.mapping.core
  return { ...edit(state), mapping: { ...state.mapping, amount: { kind } as AmountMapping },
    manual: state.manual.filter(id => Object.values(core).includes(id)) }
}

export function activeFields(kind: AmountMapping['kind']) {
  return fields.filter(field => !(kind === 'single' ? ['debit', 'credit'] : ['amount', 'direction']).includes(field))
}

export function assignments(mapping: ColumnMapping): Partial<Record<Field, string>> {
  const result: Partial<Record<Field, string>> = { ...mapping.core }
  const amount = mapping.amount
  if (amount.kind === 'single') return { ...result, amount: amount.amount, direction: amount.direction }
  return { ...result, debit: amount.debit, credit: amount.credit }
}

export function assign(state: DatasetMappingState, id: string, field?: Field, manual = true) {
  const { mapping } = state
  const values = assignments(mapping)
  if (field && (!activeFields(mapping.amount.kind).includes(field) || (values[field] && values[field] !== id))) return state
  for (const key of fields) if (values[key] === id) delete values[key]
  if (field) values[field] = id
  const { amount, direction, debit, credit, ...core } = values
  const mode: AmountMapping = mapping.amount.kind === 'single' ? { kind: 'single', amount, direction } : { kind: 'debit-credit', debit, credit }
  return { ...edit(state), mapping: { ...mapping, core, amount: mode },
    manual: manual ? [...new Set([...state.manual, id])] : state.manual }
}

export function suggest(columns: SourceColumn[], state: DatasetMappingState): MappingSuggestion[] {
  const values = assignments(state.mapping)
  const matches = columns.map(column => identify(column.name))
  return columns.map((column, i) => {
    const field = matches[i]
    const columnId = column.id
    if (!field) {
      const possible = possibleDate(column)
      return { columnId, field: possible ? 'transactionDate' : undefined,
        confidence: possible ? 'Possible match based on evidence' : 'No suggestion',
        reason: possible ? 'Sample values resemble dates. Choose manually.' : 'No known header alias.',
        accepted: possible && values.transactionDate === columnId }
    }
    const accepted = values[field] === columnId
    let conflict: string | undefined
    if (!activeFields(state.mapping.amount.kind).includes(field)) conflict = 'Requires the other amount mode.'
    else if (!accepted && values[field]) conflict = 'Field already assigned elsewhere.'
    else if (!accepted && matches.filter(match => match === field).length > 1) conflict = 'Multiple candidates. Choose one manually.'
    else if (!accepted && (state.manual.includes(columnId) || Object.values(values).includes(columnId))) conflict = 'Manual choice retained.'
    return { columnId, field, conflict, accepted,
      confidence: normalize(column.name) === normalize(label(field)) ? 'Exact header match' : 'Known alias match',
      reason: 'Selected header matches ' + label(field) + '.' }
  })
}

export function applySuggestions(state: DatasetMappingState, columns: SourceColumn[]) {
  return suggest(columns, state).reduce((next, item) =>
    item.field && !item.accepted && !item.conflict && item.confidence !== 'Possible match based on evidence'
      ? assign(next, item.columnId, item.field, false) : next, state)
}

export function validate(data: ImportedDataset | undefined, mapping: ColumnMapping): MappingValidationResult {
  const errors: string[] = []
  const warnings: { message: string }[] = []
  if (!data || mapping.datasetId !== data.id || mapping.version !== 1)
    return { valid: false, errors: ['Source changed or missing. Reopen mapping for the current file.'], warnings }
  if (!mapping.amount || !mapping.core || !['single', 'debit-credit'].includes(mapping.amount.kind))
    return { valid: false, errors: ['Invalid mapping. Reset the header and choose an amount mode.'], warnings }
  const amountKeys = mapping.amount.kind === 'single' ? ['amount', 'direction'] : ['debit', 'credit']
  if (Object.keys(mapping.amount).some(key => key !== 'kind' && !amountKeys.includes(key)) ||
      Object.keys(mapping.core).some(key => !['transactionDate', 'description', 'reference', 'currency', 'balance', 'valueDate'].includes(key))) {
    errors.push('Conflicting mapping fields. Reset the header and choose one amount mode.')
  }
  if (!mapping.header) errors.push('Confirm the header or first data row.')
  else {
    const issue = headerIssue(data, mapping.header)
    if (issue) errors.push(issue)
    const names = sourceColumns(data, mapping.header).map(c => normalize(c.name))
    if (new Set(names).size < names.length) warnings.push({ message: 'Duplicate headings. Use column letters to distinguish them.' })
  }
  const values = assignments(mapping)
  const ids = Object.values(values).filter(id => id !== undefined)
  if (!values.transactionDate) errors.push('Map Transaction Date.')
  if (mapping.amount.kind === 'single') {
    if (!values.amount) errors.push('Map Amount.')
  } else if (mapping.amount.kind === 'debit-credit') {
    if (!values.debit && !values.credit) errors.push('Map Debit, Credit, or both.')
    else if (!values.debit || !values.credit) warnings.push({ message: values.debit
      ? 'Only Debit is mapped. Credit data may be unavailable.' : 'Only Credit is mapped. Debit data may be unavailable.' })
  }
  if (ids.some(id => typeof id !== 'string' || !/^column-(0|[1-9]\d*)$/.test(id) || Number(id.slice(7)) >= data.columnCount))
    errors.push('Mapped source column no longer exists. Reconfigure the header.')
  if (new Set(ids).size !== ids.length) errors.push('Two fields share a source column. Assign separate columns.')
  for (const field of ['description', 'reference'] as const) {
    if (!values[field]) warnings.push({ message: label(field) + ' column has not been mapped.' })
  }
  return { errors, warnings, valid: !errors.length }
}

export function preview(data: ImportedDataset, mapping: ColumnMapping) {
  if (!mapping.header || mapping.datasetId !== data.id || headerIssue(data, mapping.header)) return []
  const start = firstIndex(data, mapping.header)
  const values = assignments(mapping)
  return data.rows.slice(start, start + 10).map(row => ({
    sourceRow: row.sourceRow,
    cells: activeFields(mapping.amount.kind).map(field => {
      const id = values[field]
      return id ? row.cells[Number(id.slice(7))] : undefined
    }),
  }))
}

export function confirm(bank: ImportedDataset, ledger: ImportedDataset, left: DatasetMappingState, right: DatasetMappingState) {
  if (bank.role !== 'bank-statement' || ledger.role !== 'accounting-ledger' ||
      !validate(bank, left.mapping).valid || !validate(ledger, right.mapping).valid) return
  return [left, right].map(state => ({ ...state, confirmedAt: new Date().toISOString(), confirmed: true, needsReview: false }))
}

