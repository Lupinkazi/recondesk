import type { NormalizedDataset as Dataset } from '../normalization/engine.ts'
import { code, dateOnly, decimal, defaults } from '../normalization/values.ts'
import { limits } from '../import/limits.ts'

export const configDefaults = {
  days: 0,
  reference: true,
  automatic: true,
  exactAmount: true,
  requireCurrency: true,
  requireDirection: true,
  reviewTolerance: true,
  algorithmVersion: 1,
  revision: 0,
} as const
export type Config = Omit<typeof configDefaults, 'days' | 'reference' | 'automatic' | 'revision'> & {
  days: number
  reference: boolean
  automatic: boolean
  revision: number
}
type Row = Dataset['rows'][number]
const plain = { ...defaults, calendar: 'AD', format: 'YYYY-MM-DD', profile: 'Plain' }
export function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Matching consistency check failed')
}
function magnitude(row: Row, manual = false) {
  const a = row.amount
  if (!a) return ''
  const parsed = decimal(a.canonical, plain, row.currencyCode)
  if (
    !parsed ||
    parsed.scale !== a.scale ||
    parsed.coefficient !== a.coefficient ||
    parsed.canonical !== a.canonical ||
    (!manual && parsed.coefficient === '0')
  )
    return ''
  const [whole, fraction = ''] = a.canonical.replace(/^-/, '').split('.')
  const tail = fraction.replace(/0+$/, '')
  return whole + (tail ? '.' + tail : '')
}
function eligible(row: Row, data: Dataset, manual = false) {
  try {
    const { transactionDate: t, direction: d, currencyCode: c } = row
    if (
      row.rowStatus !== 'ready' ||
      !c ||
      code(c) !== c ||
      data.settings.calendar !== 'AD' ||
      t?.calendar !== 'AD' ||
      dateOnly(t.date, plain) !== t.date ||
      !(d === 'inflow' || d === 'outflow' || (manual && d === 'zero'))
    )
      return ''
    if (d === 'zero') return row.amount?.coefficient === '0' ? magnitude(row, true) : ''
    const negative = row.amount?.coefficient.startsWith('-')
    const rule = data.settings.convention
    if (data.mapping.amount.kind === 'single') {
      if (rule === 'Direction column') {
        if (negative && d === 'inflow') return ''
      } else if (
        !['Positive inflow', 'Positive outflow'].includes(rule) ||
        ((rule === 'Positive inflow') !== negative) !== (d === 'inflow')
      )
        return ''
    } else if (negative || !['Debit inflow', 'Debit outflow'].includes(rule)) return ''
    return magnitude(row)
  } catch {
    return ''
  }
}
export function key(value: string | null) {
  return (value ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
}
export async function prepare(data: Dataset, signal?: AbortSignal) {
  check(
    data.confirmed &&
      data.sourceDatasetId &&
      data.mapping.datasetId === data.sourceDatasetId &&
      data.rows.length <= limits.rows,
  )
  const ids = new Set<string>(),
    seen = new Map<string, number>(),
    groups = new Map<number, number[]>(),
    duplicates = new Set<number>()
  const rows = []
  for (const [i, row] of data.rows.entries()) {
    if (i % 2048 === 0) {
      signal?.throwIfAborted()
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    check(
      row.sourceDatasetId === data.sourceDatasetId &&
        Number.isSafeInteger(row.sourceRowNumber) &&
        row.id === data.sourceDatasetId + ':' + row.sourceRowNumber &&
        !ids.has(row.id),
    )
    ids.add(row.id)
    const amount = eligible(row, data),
      ref = key(row.reference),
      date = row.transactionDate?.date ?? ''
    if (amount) {
      const group = JSON.stringify([
        date,
        amount,
        row.currencyCode,
        row.direction,
        ref || null,
        ref ? '' : key(row.description),
      ])
      const previous = seen.get(group)
      if (previous !== undefined) {
        const members = groups.get(previous) ?? [previous]
        members.push(i)
        groups.set(previous, members)
        duplicates.add(previous)
        duplicates.add(i)
      } else seen.set(group, i)
    }
    rows.push({ row, amount, ref, date, day: amount ? Date.parse(date + 'T00:00:00Z') / 86400000 : NaN })
  }
  return { data, rows, duplicates, groups }
}
export type Side = Awaited<ReturnType<typeof prepare>>
export type Inputs = { bank: Side; ledger: Side; config: Config }
// Independent final comparison: align the exact coefficients without numeric conversion.
export function equivalent(a: Row['amount'], b: Row['amount']) {
  if (!a || !b) return false
  if (a.coefficient === '0' || b.coefficient === '0') return a.coefficient === b.coefficient
  const scale = Math.max(a.scale, b.scale)
  return (
    a.coefficient.replace(/^-/, '') + '0'.repeat(scale - a.scale) ===
    b.coefficient.replace(/^-/, '') + '0'.repeat(scale - b.scale)
  )
}
export function verify({ bank, ledger, config }: Inputs, b: number, l: number, manual = false) {
  const a = bank.rows[b],
    z = ledger.rows[l]
  function checked(side: Side, i: number) {
    const item = side.rows[i],
      row = item.row,
      data = side.data
    check(
      data.confirmed &&
        data.mapping.datasetId === data.sourceDatasetId &&
        data.rows[i] === row &&
        row.sourceDatasetId === data.sourceDatasetId &&
        row.id === data.sourceDatasetId + ':' + row.sourceRowNumber &&
        item.date === row.transactionDate?.date &&
        item.ref === key(row.reference),
    )
    const amount = eligible(row, data, true)
    check(amount && (amount === item.amount || amount === '0'))
    return amount
  }
  const amount = manual ? checked(bank, b) : a.amount
  const other = manual ? checked(ledger, l) : z.amount
  const days = manual ? Math.abs(Date.parse(a.date) - Date.parse(z.date)) / 86400000 : Math.abs(a.day - z.day)
  check(
    amount &&
      amount === other &&
      equivalent(a.row.amount, z.row.amount) &&
      a.row.currencyCode === z.row.currencyCode &&
      a.row.direction === z.row.direction &&
      days <= config.days,
  )
  const comparison = !a.ref || !z.ref ? 'Missing' : a.ref === z.ref ? 'Equal' : 'Conflict'
  check(manual || !days || comparison !== 'Conflict')
  return {
    b,
    l,
    dateDifferenceDays: days,
    referenceComparison: comparison,
    amountEquivalent: true,
    currencyEquivalent: true,
    directionEquivalent: true,
  }
}
type Edge = ReturnType<typeof verify>
export function classify(input: Inputs, edges: Edge[]) {
  const { bank, ledger, config } = input
  // Count across all passes before choosing a rule. A later competing edge blocks automation.
  const left = new Uint32Array(bank.rows.length),
    right = new Uint32Array(ledger.rows.length)
  for (const { b, l } of edges) {
    left[b]++
    right[l]++
  }
  const creationTimestamp = new Date().toISOString()
  return edges.map((e) => {
    const { b, l, dateDifferenceDays: days, referenceComparison: ref } = e
    const a = bank.rows[b].row,
      z = ledger.rows[l].row
    const duplicate = bank.duplicates.has(b) || ledger.duplicates.has(l)
    const ambiguous = duplicate || left[b] > 1 || right[l] > 1
    const strong = config.reference && ref === 'Equal'
    const conflict = ref === 'Conflict'
    const exact = config.automatic && !ambiguous && !days && !conflict
    const matchingRule = days
      ? 'Date tolerance'
      : conflict
        ? 'Reference conflict'
        : strong
          ? 'Exact reference'
          : 'Exact amount and date'
    const reason = days
      ? 'Exact amount and currency match; transaction dates differ by ' +
        days +
        (days === 1 ? ' day.' : ' days.')
      : strong
        ? 'Exact reference, amount, currency, direction and date match.'
        : 'Exact amount, currency, direction and transaction date match.'
    return {
      ...e,
      matchId: JSON.stringify([a.id, z.id]),
      bankTransactionId: a.id,
      ledgerTransactionId: z.id,
      bankSourceRowNumber: a.sourceRowNumber,
      ledgerSourceRowNumber: z.sourceRowNumber,
      matchStatus: exact ? 'exact-matched' : ambiguous ? 'ambiguous' : 'suggested-review',
      matchingRule,
      confidenceCategory: exact ? 'Exact' : ambiguous ? 'Ambiguous' : 'Suggested',
      matchingReasons: [
        reason,
        conflict ? 'References disagree.' : null,
        duplicate ? 'Potential duplicate.' : ambiguous ? 'Multiple possible pairings.' : null,
      ]
        .filter(Boolean)
        .join(' '),
      reviewStatus: exact ? 'not-required' : 'pending',
      creationTimestamp,
      algorithmVersion: config.algorithmVersion,
    }
  })
}
export type MatchResult = ReturnType<typeof classify>[number]
type Decision = {
  matchId: string
  action: 'accepted' | 'rejected' | 'undo'
  timestamp: string
  reason: string
  previousStatus: string
}
export function validate(input: Inputs, pairs: MatchResult[]) {
  const bank = new Set<number>(),
    ledger = new Set<number>()
  for (const p of pairs) {
    const { b, l } = p
    const a = input.bank.rows[b].row,
      z = input.ledger.rows[l].row
    check(
      !bank.has(b) &&
        !ledger.has(l) &&
        a.id === p.bankTransactionId &&
        z.id === p.ledgerTransactionId &&
        a.sourceDatasetId === input.bank.data.sourceDatasetId &&
        z.sourceDatasetId === input.ledger.data.sourceDatasetId,
    )
    const v = verify(input, b, l, p.matchingRule === 'Manual')
    check(
      v.dateDifferenceDays === p.dateDifferenceDays &&
        v.referenceComparison === p.referenceComparison &&
        (!v.dateDifferenceDays || p.reviewStatus === 'accepted'),
    )
    check(
      a.transactionDate?.date === input.bank.rows[b].date &&
        z.transactionDate?.date === input.ledger.rows[l].date,
    )
    check(
      p.reviewStatus === 'accepted' ||
        (p.reviewStatus === 'not-required' &&
          v.referenceComparison !== 'Conflict' &&
          !input.bank.duplicates.has(b) &&
          !input.ledger.duplicates.has(l)),
    )
    bank.add(b)
    ledger.add(l)
  }
  return { bank, ledger }
}
export function results(input: Inputs, pairs: MatchResult[], history: Decision[] = []) {
  const exact = pairs.filter((p) => p.reviewStatus === 'not-required')
  const accepted = pairs.filter((p) => p.reviewStatus === 'accepted')
  const rejected = pairs.filter((p) => p.reviewStatus === 'rejected')
  const used = validate(input, exact.concat(accepted))
  const pending = pairs.filter(
    (p) => p.reviewStatus === 'pending' && !used.bank.has(p.b) && !used.ledger.has(p.l),
  )
  for (const p of pending) {
    used.bank.add(p.b)
    used.ledger.add(p.l)
  }
  function singles(side: 'bank' | 'ledger') {
    const source = input[side]
    return source.rows.map(({ row, amount }, i) => ({
      side,
      i,
      row,
      eligible: !!amount,
      duplicate: source.duplicates.has(i),
      only: !!amount && !used[side].has(i),
      matchStatus: !amount
        ? 'ineligible'
        : source.duplicates.has(i)
          ? 'duplicate-candidate'
          : 'unmatched-' + side,
    }))
  }
  const bank = singles('bank'),
    ledger = singles('ledger'),
    all = bank.concat(ledger)
  return {
    algorithmVersion: input.config.algorithmVersion,
    configurationRevision: input.config.revision,
    bankRevision: input.bank.data.revision,
    ledgerRevision: input.ledger.data.revision,
    input,
    pairs,
    history,
    exact,
    accepted,
    rejected,
    pending,
    duplicates: all.filter((x) => x.duplicate),
    ineligible: all.filter((x) => !x.eligible && !used[x.side].has(x.i)),
    bankOnly: bank.filter((x) => x.only),
    ledgerOnly: ledger.filter((x) => x.only),
  }
}
export type Results = ReturnType<typeof results>
export function decide(r: Results, p: MatchResult, action: Decision['action']) {
  check(action === 'undo' ? r.accepted.includes(p) || r.rejected.includes(p) : r.pending.includes(p))
  if (action === 'accepted') {
    const { bank, ledger } = r.input
    for (const [side, index] of [
      [bank, p.b],
      [ledger, p.l],
    ] as const) {
      const item = side.rows[index]
      check(
        side.data.confirmed &&
          side.data.rows[index] === item.row &&
          eligible(item.row, side.data) === item.amount &&
          item.ref === key(item.row.reference),
      )
    }
  }
  const event = {
    matchId: p.matchId,
    action,
    timestamp: new Date().toISOString(),
    reason: p.matchingReasons,
    previousStatus: p.reviewStatus,
  }
  const pairs = r.pairs.map((item) =>
    item === p ? { ...p, reviewStatus: action === 'undo' ? 'pending' : action } : item,
  )
  return results(r.input, pairs, [...r.history, event])
}
