import {
  check,
  decide,
  results,
  validate,
  verify,
  type Results,
  type MatchResult,
} from '../matching/engine.ts'

export type Single = Results['ineligible'][number]
export type Side = Single['side']
export const sides = ['bank', 'ledger'] as const
export const reasons = [
  'Expected timing difference',
  'Missing ledger entry',
  'Missing bank entry',
  'Not yet investigated',
  'Other',
] as const
export const outcomes = ['Confirmed duplicate', 'Not a duplicate', 'Requires further review'] as const
export type Group = { id: string; side: Side; members: number[] }
type Entry = { status: string; note: string }
type Change = {
  action: string
  previous: string
  next: string
  transactions: string[]
  matches: string[]
  group?: string
  note: string
}
type Event = Omit<Change, 'transactions' | 'matches'> & {
  transactions: readonly string[]
  matches: readonly string[]
} & ReturnType<typeof versions> & {
    id: string
    session: string
    timestamp: string
    actor: string
    sequence: number
  }
type Snapshot = ReturnType<typeof versions> & {
  id: string
  session: string
  timestamp: string
  boundary: number
  counts: ReturnType<typeof counts>
  acknowledgements: readonly (readonly [string, Entry])[]
}
export type Review = {
  result: Results
  session: string
  revision: ReturnType<typeof versions>
  events: readonly Event[]
  groups: Group[]
  duplicates: ReadonlyMap<string, Entry>
  acks: ReadonlyMap<string, Entry>
  reports?: import('../reporting/report').ReportManifest[]
  history?: readonly Snapshot[]
  snapshot?: Snapshot
}
const mappings = new WeakMap<object, string>()
// A worker receives cloned objects, not the originating realm's WeakMap.
export function restoreWorkerMappings(s: Review) {
  for (const side of sides) {
    const mapping = s.result.input[side].data.mapping
    if (!mappings.has(mapping)) mappings.set(mapping, s.revision[`${side}Mapping`])
  }
}
function mappingId(mapping: object) {
  if (!mappings.has(mapping)) mappings.set(mapping, crypto.randomUUID())
  return mappings.get(mapping)!
}
function versions(r: Results, version: number) {
  const { bank, ledger } = r.input
  return {
    bank: bank.data.sourceDatasetId,
    ledger: ledger.data.sourceDatasetId,
    bankMapping: mappingId(bank.data.mapping),
    ledgerMapping: mappingId(ledger.data.mapping),
    bankNormalization: bank.data.revision,
    ledgerNormalization: ledger.data.revision,
    configuration: r.input.config.revision,
    algorithm: r.input.config.algorithmVersion,
    version,
  }
}
export function start(result: Results): Review {
  const groups = sides.flatMap((side) =>
    Array.from(result.input[side].groups, ([i, members]) => ({
      id: result.input[side].rows[i].row.id,
      side,
      members,
    })),
  )
  const session = crypto.randomUUID()
  // Carry only confirmations belonging to the current inputs into this run.
  const confirmations = sides
    .flatMap((side) => {
      const data = result.input[side].data
      return [
        { action: 'mapping-confirmed', side, timestamp: data.mappingConfirmedAt },
        { action: 'normalization-confirmed', side, timestamp: data.confirmedAt },
      ]
    })
    .filter((x) => x.timestamp)
    .sort((a, b) => a.timestamp!.localeCompare(b.timestamp!))
  const events = confirmations.map(({ side, action, timestamp }, i) =>
    Object.freeze({
      ...versions(result, i + 1),
      id: crypto.randomUUID(),
      session,
      sequence: i + 1,
      action,
      timestamp: timestamp!,
      previous: side + ' unconfirmed',
      next: side + ' confirmed',
      note: '',
      actor: 'Local session user',
      transactions: Object.freeze([]) as readonly string[],
      matches: Object.freeze([]) as readonly string[],
    }),
  )
  return {
    result,
    reports: [],
    session,
    revision: versions(result, events.length),
    events: Object.freeze(events),
    groups,
    duplicates: new Map(),
    acks: new Map(),
  }
}
export function current(s: Review) {
  const r = s.result
  return (
    sides.every(
      (side) => r.input[side].data.confirmed && r.input[side].data.mapping.datasetId === s.revision[side],
    ) &&
    r.bankRevision === s.revision.bankNormalization &&
    r.ledgerRevision === s.revision.ledgerNormalization &&
    r.configurationRevision === s.revision.configuration &&
    r.algorithmVersion === s.revision.algorithm &&
    JSON.stringify(versions(r, s.events.length)) === JSON.stringify(s.revision)
  )
}
export function counts(s: Review) {
  const r = s.result
  let confirmed = 0,
    dismissed = 0
  for (const { status } of s.duplicates.values()) {
    if (status === outcomes[0]) confirmed++
    if (status === outcomes[1]) dismissed++
  }
  const bank = r.ineligible.filter((x) => x.side === 'bank').length
  return {
    'Bank records': r.input.bank.rows.length,
    'Ledger records': r.input.ledger.rows.length,
    'Matched pairs': r.exact.length + r.accepted.length,
    'Exact pairs': r.exact.length,
    'Manual pairs': r.accepted.length,
    'Pending pairs': r.pending.length,
    'Of which ambiguous': r.pending.filter((p) => p.matchStatus === 'ambiguous').length,
    'Rejected pairs': r.rejected.length,
    'Open duplicate groups': s.groups.length - confirmed - dismissed,
    'Confirmed groups': confirmed,
    'Dismissed groups': dismissed,
    'Bank only': r.bankOnly.length,
    'Ledger only': r.ledgerOnly.length,
    'Ineligible bank': bank,
    'Ineligible ledger': r.ineligible.length - bank,
    'Acknowledged records': s.acks.size,
  }
}
export function blockers(s: Review) {
  const c = counts(s),
    r = s.result
  const n = r.bankOnly.length + r.ledgerOnly.length + r.ineligible.length - s.acks.size
  return [
    !current(s) && 'Results changed. Confirm normalization and run matching again.',
    r.pending.length && r.pending.length + ' pending pairs',
    c['Open duplicate groups'] && c['Open duplicate groups'] + ' undecided duplicate groups',
    n && n + ' records need acknowledgment',
  ].filter(Boolean)
}
export type Command =
  | { action: 'accepted' | 'rejected' | 'undo' | 'unmatch'; pair: MatchResult }
  | { action: 'pair'; b: number; l: number; old?: MatchResult }
  | { action: 'duplicate'; group: Group; status: (typeof outcomes)[number] }
  | { action: 'acknowledge'; item: Single; status: (typeof reasons)[number] }
  | { action: 'finalize' | 'reopen' }

export function proposal(r: Results, b: number, l: number, old?: MatchResult) {
  if (old) check((r.exact.includes(old) || r.accepted.includes(old)) && (old.b === b) !== (old.l === l))
  const occupied = (p: MatchResult) => p !== old && (p.b === b || p.l === l)
  if (r.exact.some(occupied) || r.accepted.some(occupied)) throw Error('A transaction is already matched.')
  const edge = verify(r.input, b, l, true)
  const a = r.input.bank.rows[b].row,
    z = r.input.ledger.rows[l].row
  return {
    ...edge,
    bankTransactionId: a.id,
    ledgerTransactionId: z.id,
    bankSourceRowNumber: a.sourceRowNumber,
    ledgerSourceRowNumber: z.sourceRowNumber,
    matchId: JSON.stringify([a.id, z.id]),
    matchingRule: 'Manual',
    matchingReasons: 'Reviewer paired equal amounts, currency and direction within date tolerance.',
    matchStatus: 'manual',
    reviewStatus: 'accepted',
    confidenceCategory: 'Manual',
    creationTimestamp: new Date().toISOString(),
    algorithmVersion: r.algorithmVersion,
  }
}
export function warning(r: Results, p: MatchResult) {
  return [
    r.input.bank.rows[p.b].row.direction === 'zero'
      ? 'Both records contain a zero amount. Confirm that these records represent the same transaction.'
      : '',
    p.referenceComparison === 'Conflict'
      ? 'References conflict. Confirm that both records represent the same transaction.'
      : '',
  ]
    .filter(Boolean)
    .join(' ')
}
function singles(r: Results) {
  return [...r.bankOnly, ...r.ledgerOnly, ...r.ineligible]
}
export function consistency(s: Review) {
  const r = s.result
  check(current(s))
  const active = [...r.exact, ...r.accepted]
  const used = validate(r.input, active)
  const ids = new Set<string>()
  for (const side of sides) {
    const src = r.input[side]
    check(src.rows.length === src.data.rows.length)
    src.rows.forEach(({ row }, i) => {
      check(
        row === src.data.rows[i] &&
          row.sourceDatasetId === s.revision[side] &&
          row.id === row.sourceDatasetId + ':' + row.sourceRowNumber &&
          !ids.has(row.id),
      )
      ids.add(row.id)
    })
  }
  const activeSet = new Set(active)
  const rejected = new Set(r.rejected)
  const pending = new Set(r.pending)
  const pairs = new Set<string>()
  for (const p of r.pairs) {
    const a = r.input.bank.rows[p.b].row,
      z = r.input.ledger.rows[p.l].row
    check(
      a.id === p.bankTransactionId &&
        z.id === p.ledgerTransactionId &&
        p.matchId === JSON.stringify([a.id, z.id]) &&
        !pairs.has(p.matchId),
    )
    check(
      p.bankSourceRowNumber === a.sourceRowNumber &&
        p.ledgerSourceRowNumber === z.sourceRowNumber &&
        p.algorithmVersion === r.algorithmVersion,
    )
    check(activeSet.has(p) === (p.reviewStatus === 'accepted' || p.reviewStatus === 'not-required'))
    check(rejected.has(p) === (p.reviewStatus === 'rejected'))
    pairs.add(p.matchId)
    check(pending.has(p) === (p.reviewStatus === 'pending' && !used.bank.has(p.b) && !used.ledger.has(p.l)))
  }
  // Open candidates can overlap. Count each source row once, not each edge.
  for (const p of pending) {
    check(pairs.has(p.matchId))
    used.bank.add(p.b)
    used.ledger.add(p.l)
  }
  for (const p of active) {
    check(pairs.has(p.matchId))
    if (p.reviewStatus === 'accepted') verify(r.input, p.b, p.l, true)
    else check(r.exact.length > 0 && p.dateDifferenceDays === 0 && r.input.config.automatic)
  }
  const remaining = new Set<string>()
  for (const x of singles(r)) {
    check(!used[x.side].has(x.i) && r.input[x.side].rows[x.i].row === x.row && !remaining.has(x.row.id))
    remaining.add(x.row.id)
  }
  check(remaining.size + used.bank.size + used.ledger.size === ids.size)
  for (const id of s.acks.keys()) check(remaining.has(id))
  const groups = new Set(s.groups.map((g) => g.id))
  check(s.groups.reduce((n, g) => n + g.members.length, 0) === r.duplicates.length)
  for (const id of s.duplicates.keys()) check(groups.has(id))
  s.events.forEach((e, i) =>
    check(
      e.sequence === i + 1 &&
        e.session === s.session &&
        e.transactions.every((id) => ids.has(id)) &&
        e.matches.every((id) => pairs.has(id)) &&
        (!e.group || groups.has(e.group)),
    ),
  )
  if (s.snapshot)
    check(
      s.snapshot.boundary === s.events.length &&
        JSON.stringify(s.snapshot.counts) === JSON.stringify(counts(s)),
    )
}
export function apply(s: Review, c: Command, note = '', confirmed = false): Review {
  if (!current(s)) throw Error('Results changed. Confirm both datasets and run matching again.')
  check(!!s.snapshot === (c.action === 'reopen'))
  note = note.trim()
  const r = s.result,
    next = { ...s },
    timestamp = new Date().toISOString()
  const change: Change = { action: c.action, previous: '', next: '', transactions: [], matches: [], note }
  function record(p: MatchResult) {
    change.transactions.push(p.bankTransactionId, p.ledgerTransactionId)
    change.matches.push(p.matchId)
  }
  function requireNote() {
    if (!note) throw Error('Enter an explanation.')
  }
  function accept(p: MatchResult) {
    if (warning(r, p)) {
      requireNote()
      check(confirmed)
    }
  }
  if ('pair' in c) {
    const p = c.pair
    record(p)
    change.previous = p.reviewStatus
    if (c.action === 'unmatch' || (c.action === 'undo' && p.matchingRule === 'Manual')) {
      check(r.exact.includes(p) || r.accepted.includes(p))
      next.result = results(
        r.input,
        r.pairs.map((x) => (x === p ? { ...p, reviewStatus: 'unmatched' } : x)),
        r.history,
      )
      change.next = 'unmatched'
    } else {
      if (c.action === 'accepted') {
        verify(r.input, p.b, p.l, true)
        accept(p)
      }
      next.result = decide(r, p, c.action)
      change.next = c.action === 'undo' ? 'pending' : c.action
    }
  } else if (c.action === 'pair') {
    const p = proposal(r, c.b, c.l, c.old)
    accept(p)
    if (c.old) record(c.old)
    record(p)
    change.action = c.old ? 'match-reassigned' : 'match-created-manually'
    change.previous =
      c.old?.reviewStatus ?? r.pairs.find((x) => x.matchId === p.matchId)?.reviewStatus ?? 'unmatched'
    change.next = 'accepted'
    next.result = results(
      r.input,
      [
        ...r.pairs
          .filter((x) => x.matchId !== p.matchId)
          .map((x) => (x === c.old ? { ...x, reviewStatus: 'unmatched' } : x)),
        p,
      ],
      r.history,
    )
  } else if (c.action === 'duplicate') {
    check(s.groups.includes(c.group) && outcomes.includes(c.status))
    if (c.status === outcomes[0]) requireNote()
    change.group = c.group.id
    change.transactions = c.group.members.map((i) => r.input[c.group.side].rows[i].row.id)
    change.previous = s.duplicates.get(c.group.id)?.status ?? 'Pending'
    change.next = c.status
    next.duplicates = new Map(s.duplicates).set(c.group.id, Object.freeze({ status: c.status, note }))
  } else if (c.action === 'acknowledge') {
    check(
      (r.bankOnly.includes(c.item) || r.ledgerOnly.includes(c.item) || r.ineligible.includes(c.item)) &&
        reasons.includes(c.status),
    )
    if (c.status === 'Other' || !c.item.eligible) requireNote()
    const id = c.item.row.id
    change.transactions = [id]
    change.previous = s.acks.get(id)?.status ?? 'Unacknowledged'
    change.next = c.status
    next.acks = new Map(s.acks).set(id, Object.freeze({ status: c.status, note }))
  } else if (c.action === 'finalize') {
    check(confirmed && !blockers(s).length)
    try {
      consistency(s)
    } catch {
      throw Error(
        'Finalization blocked: match, source or audit references disagree. Check the results and rerun matching.',
      )
    }
    change.previous = 'ready-to-finalize'
    change.next = 'finalized'
  } else {
    requireNote()
    change.previous = 'finalized'
    change.next = 'reopened'
    next.history = Object.freeze([...(s.history ?? []), s.snapshot!])
    next.snapshot = undefined
  }
  if (next.result !== r && s.acks.size) {
    const acks = new Map(s.acks)
    const stillSingle = new Set(singles(next.result).map((x) => x.row.id))
    for (const id of acks.keys()) if (!stillSingle.has(id)) acks.delete(id)
    next.acks = acks
  }
  next.revision = versions(next.result, s.events.length + 1)
  Object.freeze(change.transactions)
  Object.freeze(change.matches)
  const event = Object.freeze({
    ...change,
    ...next.revision,
    sequence: s.events.length + 1,
    timestamp,
    session: s.session,
    id: crypto.randomUUID(),
    actor: 'Local session user',
  })
  next.events = Object.freeze([...s.events, event])
  if (c.action === 'finalize')
    next.snapshot = Object.freeze({
      id: event.id,
      ...next.revision,
      session: s.session,
      timestamp,
      boundary: event.sequence,
      counts: Object.freeze(counts(s)),
      acknowledgements: Object.freeze(Array.from(s.acks, (x) => Object.freeze(x))),
    })
  return next
}
