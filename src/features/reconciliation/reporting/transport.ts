import { check, results, type MatchResult, type Side as Prepared } from '../matching/engine.ts'
import { current, counts, sides, type Review, type Side } from '../review/service.ts'
import type { Job, Sources } from './report.ts'

const batch = 2000
type Part =
  | { kind: 'source'; side: Side; items: Prepared['rows']; raw: Sources[Side]['rows']; offset: number }
  | { kind: 'pairs'; items: MatchResult[] }
  | { kind: 'events'; items: Review['events'] }
  | { kind: 'finish'; job: Job; expected: ReturnType<typeof counts> }

// Structured cloning one graph of 200k rows can block input for a second.
// Send each normalized record once and reconstruct shared references in the worker.
export async function sendJob(worker: Worker, { s, choice, sources }: Job, active: () => boolean) {
  check(current(s))
  const r = s.result
  const send = (part: Part) => worker.postMessage(part)
  const pause = () => new Promise((resolve) => setTimeout(resolve, 0))
  for (const side of sides) {
    const src = r.input[side]
    const raw =
      choice === 'Detailed' ||
      choice === 'Ineligible' ||
      choice === (side === 'bank' ? 'Bank Only' : 'Ledger Only')
    check(src.rows.length === src.data.rows.length)
    for (let i = 0; i < src.rows.length; i += batch) {
      if (!active()) return
      const items = src.rows.slice(i, i + batch)
      check(items.every((item, j) => item.row === src.data.rows[i + j]))
      const offset = i + src.data.excluded
      send({
        kind: 'source',
        side,
        items,
        offset,
        raw: raw ? sources[side].rows.slice(offset, offset + batch) : [],
      })
      await pause()
    }
  }
  for (let i = 0; i < r.pairs.length; i += batch) {
    if (!active()) return
    send({ kind: 'pairs', items: r.pairs.slice(i, i + batch) })
    await pause()
  }
  for (let i = 0; i < s.events.length; i += batch) {
    if (!active()) return
    send({ kind: 'events', items: s.events.slice(i, i + batch) })
    await pause()
  }
  if (!active()) return
  const empty = (src: Prepared): Prepared => ({ ...src, rows: [], data: { ...src.data, rows: [] } })
  const input = { config: r.input.config, bank: empty(r.input.bank), ledger: empty(r.input.ledger) }
  const result = {
    ...r,
    input,
    pairs: [],
    pending: [],
    exact: [],
    accepted: [],
    rejected: [],
    history: [],
    bankOnly: [],
    ledgerOnly: [],
    ineligible: [],
    duplicates: [],
  }
  check(current(s))
  send({
    kind: 'finish',
    expected: counts(s),
    job: {
      s: { ...s, result, events: [] },
      choice,
      sources: { bank: { ...sources.bank, rows: [] }, ledger: { ...sources.ledger, rows: [] } },
    },
  })
}

export function receiver() {
  const prepared: Record<Side, Prepared['rows']> = { bank: [], ledger: [] }
  const raw: Record<Side, Sources[Side]['rows']> = { bank: [], ledger: [] }
  const pairs: MatchResult[] = [],
    events: Review['events'][number][] = []
  return (part: Part) => {
    switch (part.kind) {
      case 'source':
        prepared[part.side].push(...part.items)
        part.raw.forEach((row, i) => (raw[part.side][part.offset + i] = row))
        return
      case 'pairs':
        pairs.push(...part.items)
        return
      case 'events':
        events.push(...part.items)
        return
      case 'finish': {
        const job = part.job
        const input = job.s.result.input
        for (const side of sides) {
          input[side].rows = prepared[side]
          input[side].data.rows = prepared[side].map((item) => item.row)
          job.sources[side].rows = raw[side]
        }
        job.s = { ...job.s, events, result: results(input, pairs) }
        check(JSON.stringify(counts(job.s)) === JSON.stringify(part.expected))
        return job
      }
    }
  }
}
