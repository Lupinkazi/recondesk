import { outcomes, type Single } from '../review/service.ts'
import { check } from '../matching/engine.ts'
import { settlementChecks } from '../matching/settlements.ts'
import type { CsvChoice, Job, ReportManifest } from './report.ts'

const fields = [
  'Transaction ID',
  'Source row',
  'Date',
  'Reference',
  'Description',
  'Amount',
  'Currency',
  'Direction',
]
function transaction(row: Single['row']) {
  return [
    row.id,
    String(row.sourceRowNumber),
    row.transactionDate?.date ?? '',
    row.reference ?? '',
    row.description ?? '',
    row.amount?.canonical ?? '',
    row.currencyCode ?? '',
    row.direction,
  ]
}
const eventFields = [
  'sequence',
  'id',
  'session',
  'timestamp',
  'actor',
  'action',
  'transactions',
  'matches',
  'group',
  'previous',
  'next',
  'note',
  'algorithm',
  'configuration',
  'bank',
  'ledger',
  'bankMapping',
  'ledgerMapping',
  'bankNormalization',
  'ledgerNormalization',
  'version',
] as const
export function headers(c: CsvChoice) {
  switch (c) {
    case 'Settlement checks':
      return ['Check version', 'Approval', 'Explanation', 'Reference', 'Date', 'Currency', 'Direction',
        'Bank magnitude', 'Ledger magnitude', 'Absolute residual', 'Larger side', 'Bank sources', 'Ledger sources']
    case 'Matched':
    case 'Needs Review':
      return [
        'Match ID',
        ...fields.map((x) => 'Bank ' + x),
        ...fields.map((x) => 'Ledger ' + x),
        'Rule',
        'Reason',
        'Match status',
        'Review status',
        'Reference comparison',
        'Days',
        'Created',
      ]
    case 'Audit Trail':
      return [...eventFields]
    case 'Exceptions':
      return ['Category', 'Record, match or group ID', 'Status', 'Reason', 'Note']
    case 'Duplicate Candidates':
      return ['Group', 'Side', ...fields, 'Decision', 'Note', 'Reason']
    default:
      return [
        'Side',
        ...fields,
        'Match status',
        'Row status',
        'Issues',
        'Acknowledgment',
        'Note',
        'Original cells (JSON)',
        'Normalized record (JSON)',
      ]
  }
}
export function* rows({ s, sources }: Job, c: CsvChoice): Generator<string[]> {
  const r = s.result
  if (c === 'Settlement checks') {
    const refs = (items: Single[]) => JSON.stringify(items.map(({row}) =>
      [row.id, row.sourceRowNumber, row.amount!.canonical]))
    for (const x of settlementChecks(r)) {
      const row = x.bank[0].row
      yield [x.version, x.approval, x.explanation, row.reference ?? '', row.transactionDate!.date,
        row.currencyCode!, row.direction, x.value, x.ledgerValue, x.residual, x.larger, refs(x.bank), refs(x.ledger)]
    }
    return
  }
  if (c === 'Audit Trail') {
    for (const e of s.events)
      yield eventFields.map((k) => (Array.isArray(e[k]) ? JSON.stringify(e[k]) : String(e[k] ?? '')))
  } else if (c === 'Matched' || c === 'Needs Review') {
    for (const list of c === 'Matched' ? [r.exact, r.accepted] : [r.pending])
      for (const p of list)
        yield [
          p.matchId,
          ...transaction(r.input.bank.rows[p.b].row),
          ...transaction(r.input.ledger.rows[p.l].row),
          p.matchingRule,
          p.matchingReasons,
          p.matchStatus,
          p.reviewStatus,
          p.referenceComparison,
          String(p.dateDifferenceDays),
          p.creationTimestamp,
        ]
  } else if (c === 'Duplicate Candidates') {
    for (const g of s.groups) {
      const decision = s.duplicates.get(g.id)
      for (const i of g.members)
        yield [
          g.id,
          g.side,
          ...transaction(r.input[g.side].rows[i].row),
          decision?.status ?? 'Pending',
          decision?.note ?? '',
          'Same date, amount, currency, direction and normalized reference or fallback description',
        ]
    }
  } else {
    if (c === 'Exceptions') {
      const notes = new Map<string, string>()
      for (const e of s.events) for (const id of e.matches) notes.set(id, e.note)
      for (const list of [r.pending, r.rejected])
        for (const p of list)
          yield ['Pair', p.matchId, p.reviewStatus, p.matchingReasons, notes.get(p.matchId) ?? '']
      for (const g of s.groups) {
        const d = s.duplicates.get(g.id)
        if (!d || d.status === outcomes[2])
          yield ['Duplicate group', g.id, d?.status ?? 'Pending', 'Decision required', d?.note ?? '']
      }
    }
    for (const [name, list] of [
      ['Bank Only', r.bankOnly],
      ['Ledger Only', r.ledgerOnly],
      ['Ineligible', r.ineligible],
    ] as const) {
      if (c !== name && c !== 'Exceptions') continue
      for (const { row, side, i, matchStatus } of list) {
        const ack = s.acks.get(row.id)
        const reason =
          row.issues.map((x) => x.message).join('; ') ||
          (row.direction === 'zero' ? 'Zero excluded from automation' : matchStatus)
        if (c === 'Exceptions')
          yield [
            name,
            row.id,
            ack ? 'Acknowledged' : 'Unacknowledged',
            ack?.status ?? reason,
            ack?.note ?? '',
          ]
        else {
          const raw = sources[side].rows[r.input[side].data.excluded + i]
          check(raw?.sourceRow === row.sourceRowNumber)
          yield [
            side,
            ...transaction(row),
            matchStatus,
            row.rowStatus,
            reason,
            ack?.status ?? 'Unacknowledged',
            ack?.note ?? '',
            JSON.stringify(raw.cells),
            JSON.stringify(row),
          ]
        }
      }
    }
  }
}

export function csvLine(values: string[]) {
  return (
    values
      .map((value) => {
        const risky =
          /^[\s\p{Cf}]*[=+@\-\p{Cc}]/u.test(value.normalize('NFKC')) || /^\d+(?:\.\d+)?$/.test(value)
        return '"' + (risky ? "'" : '') + value.replaceAll('"', '""') + '"'
      })
      .join(',') + '\r\n'
  )
}
export function csv(job: Job, c: CsvChoice, m: ReportManifest) {
  const { recordCounts, finalizationSnapshotId, finalizedAt, ...metadata } = m
  const provenance = {
    ...metadata,
    finalizationSnapshotId: finalizationSnapshotId ?? '',
    finalizedAt: finalizedAt ?? '',
    openTasks: recordCounts['Open tasks (pairs, groups, records)'],
    unacknowledged: recordCounts['Unacknowledged records'],
    notice: c === 'Settlement checks' ? 'Advisory only; not posted. Same normalized reference, date, currency and direction. Sources: ID, row, amount.'
      : job.s.snapshot ? 'Final statement' : 'Working results may change',
  }
  const suffix = Object.values(provenance).map((v) =>
    Array.isArray(v) ? JSON.stringify(v) : String(v ?? ''),
  )
  const parts: BlobPart[] = ['\uFEFF']
  const provenanceLine = csvLine(suffix)
  let count = 0,
    chunk = csvLine([...headers(c), ...Object.keys(provenance)])
  for (const row of rows(job, c)) {
    chunk += csvLine(row).slice(0, -2) + ',' + provenanceLine
    count++
    if (chunk.length >= 524288) {
      parts.push(new Blob([chunk]))
      chunk = ''
    }
  }
  if (!count) chunk = csvLine([...headers(c), ...Object.keys(provenance), JSON.stringify(provenance)])
  parts.push(chunk)
  return { blob: new Blob(parts, { type: 'text/csv;charset=utf-8' }), detail: count + ' data rows' }
}
