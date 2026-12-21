import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, decimal } from '../src/features/reconciliation/normalization/values.ts'
import {
  prepare,
  verify,
  classify,
  results,
  configDefaults,
} from '../src/features/reconciliation/matching/engine.ts'
const settings = { ...defaults, calendar: 'AD', profile: 'International', convention: 'Positive inflow' }
function data(id, records) {
  return {
    confirmed: true,
    revision: 7,
    sourceDatasetId: id,
    mapping: { datasetId: id, amount: { kind: 'single' } },
    settings,
    rows: records.map(({ date = '2025-12-31', value = '100', ...overrides }, i) => ({
      id: id + ':' + (i + 2),
      sourceDatasetId: id,
      sourceRowNumber: i + 2,
      transactionDate: { calendar: 'AD', date },
      reference: '000-A',
      amount: decimal(value, settings, 'USD'),
      direction: value.startsWith('-') ? 'outflow' : 'inflow',
      currencyCode: 'USD',
      rowStatus: 'ready',
      ...overrides,
    })),
  }
}
async function fixture(a = [{}], b = [{}], config = {}) {
  const bank = data('b', a),
    ledger = data('l', b),
    original = structuredClone([bank, ledger])
  const input = {
    bank: await prepare(bank),
    ledger: await prepare(ledger),
    config: { ...configDefaults, ...config },
  }
  const edges = []
  for (const i of a.keys()) for (const j of b.keys()) edges.push(verify(input, i, j))
  const r = results(input, classify(input, edges))
  assert.deepEqual([bank, ledger], original)
  return r
}
import {
  start,
  apply,
  consistency,
  counts,
  blockers,
  reasons,
  outcomes,
} from '../src/features/reconciliation/review/service.ts'
async function manual(a = [{}], b = [{}]) {
  return start(
    results(
      { bank: await prepare(data('b', a)), ledger: await prepare(data('l', b)), config: configDefaults },
      [],
    ),
  )
}
const pair = { action: 'pair', b: 0, l: 0 }
const finish = (s) => apply(s, { action: 'finalize' }, '', true)
test('pending, rejection, compensating event, acceptance and snapshot', async () => {
  let s = start(await fixture([{}], [{}], { automatic: false }))
  assert.throws(() => finish(s))
  s = apply(s, { action: 'rejected', pair: s.result.pending[0] })
  assert.equal(counts(s)['Rejected pairs'], 1)
  const first = s.events[0]
  s = apply(s, { action: 'undo', pair: s.result.rejected[0] })
  s = apply(s, { action: 'accepted', pair: s.result.pending[0] })
  assert.equal(counts(s)['Manual pairs'], 1)
  assert.equal(s.events[0], first)
  assert.ok(Object.isFrozen(first) && Date.parse(first.timestamp))
  s = finish(s)
  consistency(s)
  assert.equal(s.snapshot.boundary, 4)
  assert.ok(Object.isFrozen(s.snapshot.counts))
  assert.throws(() => apply(s, { action: 'unmatch', pair: s.result.accepted[0] }))
  assert.throws(() => apply(s, { action: 'reopen' }))
  s = apply(s, { action: 'reopen' }, 'Correction')
  assert.equal(s.snapshot, undefined)
  assert.equal(finish(s).snapshot.boundary, 6)
})
test('ambiguous reservations, duplicate history and acknowledgment', async () => {
  let s = start(await fixture([{}, {}]))
  assert.equal(counts(s)['Of which ambiguous'], 2)
  s = apply(s, { action: 'accepted', pair: s.result.pending[0] })
  assert.throws(() => apply(s, { ...pair, b: 1 }))
  const group = s.groups[0]
  for (const status of [outcomes[2], outcomes[0], outcomes[1]]) {
    assert.throws(() => finish(s))
    s = apply(s, { action: 'duplicate', group, status }, 'Verified')
    assert.equal(s.result.accepted.length, 1)
    assert.equal(s.result.duplicates.length, 2)
  }
  s = apply(s, { action: 'acknowledge', item: s.result.bankOnly[0], status: reasons[0] })
  assert.equal(finish(s).snapshot.counts['Bank only'], 1)
})
test('reassignment atomic on failure and success', async () => {
  let s = apply(await manual([{}], [{}, {}, { value: '101' }]), pair)
  const old = s.result.accepted[0]
  assert.throws(() => apply(s, { ...pair, l: 2, old }))
  assert.equal(s.events.length, 1)
  s = apply(s, { ...pair, l: 1, old })
  assert.equal(s.events[1].matches[0], old.matchId)
  assert.equal(s.result.accepted[0].l, 1)
  assert.equal(s.result.ledgerOnly.length, 2)
  assert.throws(() => apply(s, { ...pair, l: 1, old }))
})
for (const row of [
  { value: '100.01' },
  { currencyCode: 'EUR' },
  { value: '-100' },
  { date: '2026-01-01' },
  { date: '2025-02-29' },
]) {
  test('incompatible ' + JSON.stringify(row), async () => {
    const s = await manual([row])
    assert.throws(() => apply(s, pair, 'note', true))
  })
}
test('zero and conflict require explicit note and confirmation', async () => {
  const zero = { value: '0.00', direction: 'zero' }
  for (const s of [await manual([zero], [{ ...zero, value: '0' }]), await manual([{ reference: '0002' }])]) {
    assert.throws(() => apply(s, pair))
    assert.throws(() => apply(s, pair, 'note'))
    assert.equal(finish(apply(s, pair, 'verified', true)).snapshot.counts['Manual pairs'], 1)
  }
})
test('ineligible, ledger-only, stale revisions, stale audit', async () => {
  let s = await manual([{ direction: 'unknown' }])
  for (const item of [s.result.ineligible[0], s.result.ledgerOnly[0]]) {
    assert.throws(() => finish(s))
    s = apply(s, { action: 'acknowledge', item, status: 'Other' }, 'Source issue')
  }
  assert.equal(finish(s).snapshot.acknowledgements.length, 2)
  assert.throws(() => finish({ ...s, events: [{ ...s.events[0], transactions: ['bad'] }, s.events[1]] }))
  s.result.input.bank.data.revision++
  assert.ok(blockers(s).length)
  assert.throws(() => finish(s))
})
