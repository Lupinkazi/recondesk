import type { ImportedCellValue, ImportedDataset } from '../import/model.ts'
import { firstIndex } from '../mapping/detection.ts'
import { assignments, validate } from '../mapping/mapping.ts'
import type { DatasetMappingState } from '../mapping/model.ts'
import type { Field } from '../mapping/fields.ts'
import { code, dateOnly, decimal, type Settings } from './values.ts'

type Issue = { field: Field; severity: 'Error' | 'Warning' | 'Information'; message: string }
type Direction = 'inflow' | 'outflow' | 'zero' | 'unknown'
const blank = (v: ImportedCellValue | undefined) => v == null || (typeof v === 'string' && !v.trim())
export function normalize(data: ImportedDataset, state: DatasetMappingState, s: Settings, revision: number) {
  const m = state.mapping
  if (!state.confirmed || !m.header || !validate(data, m).valid) throw Error('Confirm current mapping')
  const columns = assignments(m)
  const excluded = firstIndex(data, m.header)
  const counts = { ready: 0, 'needs-review': 0, invalid: 0, empty: 0 }
  const rows = data.rows.slice(excluded).map(({ sourceRow, cells }) => {
    const issues: Issue[] = []
    function issue(field: Field, message: string, severity: Issue['severity'] = 'Error') {
      issues.push({ field, message, severity })
    }
    function raw(field: Field) {
      const id = columns[field]
      return id ? (cells[Number(id.slice(7))] ?? null) : null
    }
    function read(field: Field) {
      const v = raw(field)
      if (v == null || typeof v === 'string') return v?.trim() ?? ''
      if (typeof v === 'number' || v instanceof Date) return v
      if (typeof v === 'object') {
        if ('richText' in v) return v.richText.trim()
        if ('hyperlink' in v) return v.text.trim()
      }
      issue(field, 'Unsupported cell or formula. Import literal values.')
      return ''
    }
    const empty = cells.every(blank)
    const description = String(read('description')) || null
    const reference = String(read('reference')) || null
    if (!description && !empty) issue('description', 'Missing description', 'Information')
    if (!reference && !empty) issue('reference', 'Missing reference', 'Information')
    const sourceCurrency = String(read('currency'))
    const currencyCode = code(sourceCurrency || (s.accepted ? s.fallback : ''))
    if (!empty && !currencyCode)
      issue('currency', sourceCurrency ? 'Unknown code or unresolved symbol' : 'Missing currency')
    function parseDate(field: 'transactionDate' | 'valueDate') {
      const v = read(field)
      if (v === '') {
        if (!empty && field === 'transactionDate') issue(field, 'Missing date')
        return null
      }
      try {
        if (typeof v === 'number') throw Error('Numeric cell is not a typed Excel date')
        return { calendar: 'AD' as const, date: dateOnly(v, s) }
      } catch (e) {
        issue(field, (e as Error).message)
        return null
      }
    }
    function money(field: 'amount' | 'debit' | 'credit' | 'balance') {
      const v = read(field)
      try {
        if (v instanceof Date) throw Error('Expected amount')
        return decimal(v, s, currencyCode)
      } catch (e) {
        issue(field, (e as Error).message)
        return null
      }
    }
    const debit = money('debit'),
      credit = money('credit')
    let amount = money('amount')
    let direction: Direction = 'unknown'
    const opposite = (flow: Direction) => (flow === 'inflow' ? 'outflow' : 'inflow')
    if (empty) issue('transactionDate', 'Empty row', 'Information')
    else if (m.amount.kind === 'single') {
      const label = String(read('direction')).toLowerCase()
      const matches = (labels: string) =>
        !!label &&
        labels
          .toLowerCase()
          .split(',')
          .map((v) => v.trim())
          .includes(label)
      const incoming = matches(s.inflow),
        outgoing = matches(s.outflow)
      const mapped = incoming === outgoing ? 'unknown' : incoming ? 'inflow' : 'outflow'
      if (!amount) {
        if (blank(raw('amount'))) issue('amount', 'Missing amount')
      } else if (!['Positive inflow', 'Positive outflow', 'Direction column'].includes(s.convention))
        issue('direction', 'Confirm sign convention')
      else {
        const negative = amount.coefficient.startsWith('-')
        const positive = s.convention === 'Positive outflow' ? 'outflow' : 'inflow'
        const byColumn = s.convention === 'Direction column'
        direction =
          amount.coefficient === '0' ? 'zero' : byColumn ? mapped : negative ? opposite(positive) : positive
        if ((byColumn || label) && mapped === 'unknown') {
          issue('direction', 'Unknown or ambiguous direction label', 'Warning')
          direction = 'unknown'
        } else if (
          label &&
          ((!byColumn && direction !== mapped) ||
            (byColumn && negative && mapped === 'inflow') ||
            direction === 'zero')
        ) {
          issue('direction', 'Sign and direction conflict', 'Warning')
          direction = 'unknown'
        }
      }
    } else {
      const hasDebit = debit && debit.coefficient !== '0',
        hasCredit = credit && credit.coefficient !== '0'
      if (!['Debit inflow', 'Debit outflow'].includes(s.convention))
        issue('debit', 'Confirm debit and credit interpretation')
      else if (issues.some((i) => i.field === 'debit' || i.field === 'credit')) amount = null
      else if (!debit && !credit) issue('amount', 'Missing amount')
      else if (hasDebit && hasCredit) issue('amount', 'Both sides non-zero')
      else {
        amount = hasDebit ? debit : hasCredit ? credit : (debit ?? credit)
        const flow = s.convention === 'Debit inflow' ? 'inflow' : 'outflow'
        if (amount?.coefficient.startsWith('-'))
          issue(hasDebit ? 'debit' : 'credit', 'Negative side requires review', 'Warning')
        else direction = hasDebit ? flow : hasCredit ? opposite(flow) : 'zero'
      }
    }
    const transactionDate = parseDate('transactionDate'),
      valueDate = parseDate('valueDate'),
      balance = money('balance')
    const rowStatus = empty
      ? 'empty'
      : issues.some((i) => i.severity === 'Error')
        ? 'invalid'
        : issues.some((i) => i.severity === 'Warning')
          ? 'needs-review'
          : 'ready'
    counts[rowStatus]++
    return {
      id: data.id + ':' + sourceRow,
      sourceDatasetId: data.id,
      sourceRowNumber: sourceRow,
      transactionDate,
      valueDate,
      description,
      reference,
      currencyCode,
      amount,
      direction,
      sourceDebit: raw('debit'),
      sourceCredit: raw('credit'),
      balance,
      rowStatus,
      issues,
      normalizationMetadata: columns,
    }
  })
  return {
    version: 1 as const,
    sourceDatasetId: data.id,
    revision,
    settings: { ...s },
    mapping: m,
    excluded,
    counts,
    rows,
    mappingConfirmedAt: state.confirmedAt,
    confirmedAt: undefined as string | undefined,
    confirmed: false,
  }
}
export type NormalizedDataset = ReturnType<typeof normalize>
