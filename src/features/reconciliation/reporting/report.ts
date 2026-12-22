import { consistency, counts, blockers, sides, type Review, type Single } from '../review/service.ts'
import { check } from '../matching/engine.ts'
import type { ImportedDataset } from '../import/model.ts'

export const categories = [
  'Matched',
  'Needs Review',
  'Bank Only',
  'Ledger Only',
  'Duplicate Candidates',
  'Ineligible',
  'Exceptions',
  'Audit Trail',
] as const
export type Category = (typeof categories)[number]
export type CsvChoice = Category | 'Settlement checks'
export type Choice = CsvChoice | 'Summary' | 'Detailed'
export type Sources = Record<Single['side'], ImportedDataset>
export type Job = { s: Review; sources: Sources; choice: Choice }
export const status = (s: Review) =>
  s.snapshot
    ? 'FINALIZED'
    : s.events.some((e) => e.action === 'reopen')
      ? 'REOPENED / NOT FINALIZED'
      : 'DRAFT — NOT FINALIZED'
export const format = (choice: Choice) =>
  choice === 'Summary' ? 'PDF' : choice === 'Detailed' ? 'XLSX' : 'CSV'

export function validateReport({ s, sources }: Job) {
  consistency(s)
  for (const side of sides) check(sources[side].id === s.revision[side])
  const ids = new Set<string>()
  let finalized = false
  for (const e of s.events) {
    check(
      e.id &&
        !ids.has(e.id) &&
        e.sequence === e.version &&
        Object.entries(s.revision).every(([k, v]) => k === 'version' || e[k as keyof typeof e] === v),
    )
    ids.add(e.id)
    check(finalized === (e.action === 'reopen'))
    finalized = e.action === 'finalize'
  }
  const snap = s.snapshot
  check(!!snap === finalized)
  if (snap) {
    const last = s.events.at(-1)!
    check(
      snap.id === last.id &&
        snap.timestamp === last.timestamp &&
        snap.session === s.session &&
        !blockers(s).length &&
        Object.entries(s.revision).every(([k, v]) => snap[k as keyof typeof snap] === v) &&
        JSON.stringify(snap.acknowledgements) === JSON.stringify([...s.acks]),
    )
  }
}

export function totals(s: Review) {
  const sums = new Map<string, { units: bigint; scale: number }>()
  function add(row: Single['row'], label: string) {
    const a = row.amount
    if (
      !a ||
      !row.currencyCode ||
      !['inflow', 'outflow'].includes(row.direction) ||
      row.rowStatus !== 'ready'
    )
      return
    const key = label + ' / ' + row.currencyCode + ' / ' + row.direction
    const prior = sums.get(key) ?? { units: 0n, scale: 0 }
    const scale = Math.max(a.scale, prior.scale)
    sums.set(key, {
      scale,
      units:
        prior.units * 10n ** BigInt(scale - prior.scale) +
        BigInt(a.coefficient.replace(/^-/, '')) * 10n ** BigInt(scale - a.scale),
    })
  }
  const r = s.result
  for (const side of sides) {
    const source = r.input[side]
    for (const item of source.rows) if (item.amount) add(item.row, side + ' eligible')
    for (const list of [r.exact, r.accepted])
      for (const p of list) add(source.rows[side === 'bank' ? p.b : p.l].row, side + ' matched')
    for (const item of r[`${side}Only`]) add(item.row, side + ' only')
  }
  return Array.from(sums, ([key, { units, scale }]) => {
    const digits = String(units).padStart(scale + 1, '0')
    return [key, scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits]
  })
}
export function categorySizes(s: Review, c = counts(s)) {
  const r = s.result
  return {
    Matched: r.exact.length + r.accepted.length,
    'Needs Review': r.pending.length,
    'Bank Only': r.bankOnly.length,
    'Ledger Only': r.ledgerOnly.length,
    'Duplicate Candidates': r.duplicates.length,
    Ineligible: r.ineligible.length,
    'Audit Trail': s.events.length,
    Exceptions:
      r.pending.length +
      r.rejected.length +
      r.bankOnly.length +
      r.ledgerOnly.length +
      r.ineligible.length +
      c['Open duplicate groups'],
  }
}
export function manifest({ s, sources, choice }: Job) {
  const v = s.revision,
    r = s.result,
    c = s.snapshot?.counts ?? counts(s)
  const unresolved = r.bankOnly.length + r.ledgerOnly.length + r.ineligible.length - s.acks.size
  return {
    reportId: crypto.randomUUID(),
    reconciliationId: s.session,
    reportVersion: choice === 'Settlement checks' ? 2 : 1,
    generatedAt: new Date().toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reportStatus: status(s),
    ...(s.snapshot ? { finalizationSnapshotId: s.snapshot.id, finalizedAt: s.snapshot.timestamp } : {}),
    sourceDatasetIds: [v.bank, v.ledger],
    sourceFileNames: [sources.bank.name, sources.ledger.name],
    mappingVersions: [v.bankMapping, v.ledgerMapping],
    normalizationVersions: [v.bankNormalization, v.ledgerNormalization],
    matchingConfigurationRevision: v.configuration,
    matchingAlgorithmVersion: v.algorithm,
    resultVersion: v.version,
    auditEventCount: s.events.length,
    auditSequenceStart: s.events[0]?.sequence ?? null,
    auditSequenceBoundary: s.snapshot?.boundary ?? s.events.at(-1)?.sequence ?? null,
    reportCategories:
      choice === 'Detailed'
        ? [
            'Summary',
            ...categories.filter((category) => categorySizes(s, c)[category] > 0),
            'Manifest & Methodology',
          ]
        : [choice],
    exportFormat: format(choice),
    recordCounts: {
      ...c,
      'Duplicate members': r.duplicates.length,
      'Unacknowledged records': unresolved,
      'Open tasks (pairs, groups, records)': r.pending.length + c['Open duplicate groups'] + unresolved,
    },
  }
}
export type ReportManifest = ReturnType<typeof manifest>
export function filename(m: ReportManifest, choice: Choice) {
  const clean = m.reconciliationId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'Session'
  return (
    [
      'ReconDesk',
      clean,
      choice.replaceAll(' ', ''),
      m.reportStatus.split(' ')[0],
      m.generatedAt.replace(/[:.]/g, '-'),
      m.reportId,
    ].join('_') +
    '.' +
    m.exportFormat.toLowerCase()
  )
}
export type Section = { title: string; rows: string[][] }
export function summary(s: Review, m: ReportManifest): Section[] {
  const config = s.result.input.config
  let first = '',
    last = ''
  for (const side of sides)
    for (const { date } of s.result.input[side].rows)
      if (date) {
        if (!first || date < first) first = date
        if (date > last) last = date
      }
  const actions: Record<string, number> = {
    accepted: 0,
    'match-created-manually': 0,
    'match-reassigned': 0,
    unmatch: 0,
    duplicate: 0,
    acknowledge: 0,
    finalize: 0,
    reopen: 0,
  }
  for (const e of s.events) actions[e.action] = (actions[e.action] ?? 0) + 1
  const entries = (o: object) => Object.entries(o).map(([k, v]) => [k, String(v)])
  const amounts = totals(s)
  return [
    {
      title: 'Statement',
      rows: [
        ['Reconciliation ID', s.session],
        ['Generated', m.generatedAt + ' / ' + m.timezone],
        ['Bank statement', m.sourceFileNames[0]],
        ['Accounting ledger', m.sourceFileNames[1]],
        ['Transaction period', first ? first + ' to ' + last : 'Unavailable'],
        ...(s.snapshot
          ? [
              ['Snapshot', s.snapshot.id],
              ['Finalized', s.snapshot.timestamp],
            ]
          : [['Working results', 'Not a final statement. Decisions may change.']]),
      ],
    },
    {
      title: 'Results and exceptions',
      rows: [
        ...entries(m.recordCounts),
        [
          'Counting policy',
          'Pairs link two records. Pending pairs may overlap. Duplicate groups overlap results. Bank Only and Ledger Only exclude pending records.',
        ],
        ['Exceptions', 'Acknowledgment records an explanation, not a match. Open tasks block finalization.'],
      ],
    },
    {
      title: 'Financial summary',
      rows: [
        [
          'Gross amounts',
          'Eligible includes pending. Matched and only are subsets. No totals for unknown flows, zero or ineligible rows.',
        ],
        ...(amounts.length ? amounts : [['Totals', 'Unavailable']]),
      ],
    },
    {
      title: 'Matching methodology',
      rows: [
        ['Algorithm', String(config.algorithmVersion)],
        [
          'Exact rules',
          (config.reference ? 'Exact reference; ' : '') +
            'exact amount and date. Same currency and direction required.',
        ],
        [
          'Automatic',
          config.automatic
            ? 'Unique same-day matches only; no conflicts or duplicate candidates.'
            : 'Disabled',
        ],
        [
          'Review',
          'Date tolerance: ' +
            config.days +
            ' days. Review ambiguity and reference conflicts. Zero requires manual pairing. Invalid or unresolved rows excluded.',
        ],
        ...sides.map((side) => [side + ' convention', s.result.input[side].data.settings.convention]),
      ],
    },
    { title: 'Audit summary', rows: [['Material events', String(s.events.length)], ...entries(actions)] },
    {
      title: 'Provenance / bank then ledger',
      rows: Object.entries(m)
        .filter(
          ([k]) =>
            ![
              'sourceFileNames',
              'recordCounts',
              'generatedAt',
              'timezone',
              'reconciliationId',
              'finalizedAt',
              'finalizationSnapshotId',
            ].includes(k),
        )
        .map(([k, v]) => [k, String(v ?? 'None')]),
    },
  ]
}
