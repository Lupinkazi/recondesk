import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, decimal } from '../src/features/reconciliation/normalization/values.ts'
import {
  prepare,
  verify,
  classify,
  results,
  decide,
  validate,
  configDefaults,
  key,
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
test('Unicode, case, punctuation and zeros', async () => {
  assert.equal(key('  ０００-Ａ  B '), '000-a b')
  assert.equal((await fixture([{ reference: '000-a' }])).exact[0].matchingRule, 'Exact reference')
  for (const reference of ['0-A', '000A'])
    assert.equal((await fixture([{ reference }])).pending[0].referenceComparison, 'Conflict')
  for (const reference of [null, ''])
    assert.equal((await fixture([{ reference }])).exact[0].matchingRule, 'Exact amount and date')
  assert.equal(
    (await fixture([{}], [{}], { reference: false })).exact[0].matchingRule,
    'Exact amount and date',
  )
  assert.equal((await fixture([{}], [{}], { automatic: false })).pending.length, 1)
})
test('coefficient alignment, grouping, signed values and precision', async () => {
  const huge = '9'.repeat(60) + '.' + '1'.repeat(18)
  for (const [a, b] of [
    ['100.00', '100.00'],
    ['100', '100.00'],
    ['1,000.50', '1000.50'],
    [huge, huge],
    ['-0.100', '-0.1'],
  ]) {
    const r = await fixture([{ value: a }], [{ value: b }])
    assert.equal(r.exact.length, 1)
    assert.equal(r.bankRevision, 7)
  }
  await assert.rejects(fixture([{ value: huge }], [{ value: huge.slice(0, -1) + '2' }]))
  for (const diff of [{ value: '-100' }, { currencyCode: 'INR' }, { value: '101' }])
    await assert.rejects(fixture([diff]))
})
test('ineligible zeros, invalid dates, BS calendar and direction conflicts', async () => {
  const bank = await prepare(
    data('b', [
      { value: '0', direction: 'zero' },
      { date: '2026-02-29' },
      { transactionDate: { calendar: 'BS', date: '2082-02-01' } },
      { direction: 'outflow' },
      { currencyCode: null },
      { amount: null },
      { amount: { canonical: '1', coefficient: '2', scale: 0 } },
    ]),
  )
  const r = results({ bank, ledger: await prepare(data('l', [])), config: configDefaults }, [])
  assert.equal(r.ineligible.length, 7)
})
for (const days of [1, 2, 3, 7])
  test('Gregorian year boundary ' + days, async () => {
    const b = [{ date: '2026-01-0' + days }]
    const r = await fixture([{}], b, { days })
    assert.equal(r.pending[0].dateDifferenceDays, days)
    await assert.rejects(fixture([{}], b, { days: days - 1 }))
    await assert.rejects(fixture([{ reference: 'conflict' }], b, { days }))
  })
for (const [a, b] of [
  [1, 2],
  [2, 1],
  [2, 2],
])
  test('bidirectional collision ' + a + 'x' + b, async () => {
    const r = await fixture(Array(a).fill({}), Array(b).fill({}))
    assert.equal(r.exact.length, 0)
    assert.equal(r.duplicates.length, (a === 2 ? 2 : 0) + (b === 2 ? 2 : 0))
    const p = r.pending[0],
      accepted = decide(r, p, 'accepted')
    assert.equal(accepted.pending.length, (a - 1) * (b - 1))
    assert.throws(() => validate(r.input, [accepted.accepted[0], accepted.accepted[0]]))
    assert.throws(() => decide(accepted, r.pending[1], 'accepted'))
    const undone = decide(accepted, accepted.accepted[0], 'undo')
    assert.equal(undone.pending.length, a * b)
    const rejected = decide(undone, undone.pending[0], 'rejected')
    assert.equal(rejected.pending.length, a * b - 1)
    assert.equal(rejected.history.length, 3)
    assert.equal(decide(rejected, rejected.rejected[0], 'undo').pending.length, a * b)
  })
test('later tolerance collision blocks exact; acceptance revalidates source', async () => {
  const r = await fixture([{}], [{}, { date: '2026-01-01' }], { days: 1 })
  assert.equal(r.pending.length, 2)
  assert.equal(r.duplicates.length, 0)
  r.input.bank.rows[0].row.amount.canonical = '9'
  assert.throws(() => decide(r, r.pending[0], 'accepted'))
})
test('ownership and confirmation', async () => {
  const d = data('b', [{}])
  await assert.rejects(prepare({ ...d, confirmed: false }))
  await assert.rejects(prepare({ ...d, sourceDatasetId: 'x' }))
  d.rows[0].id = 'stale'
  await assert.rejects(prepare(d))
})

test('whole-reference-v1 exact grouped settlements are advisory in either direction', async () => {
  const { settlementSuggestions, settlementVersion } = await import('../src/features/reconciliation/matching/settlements.ts')
  assert.equal(settlementVersion, 'whole-reference-v1')
  async function singles(left,right) {
    const input = { bank:await prepare(data('b',left)),ledger:await prepare(data('l',right)),config:configDefaults }
    return results(input, [])
  }
  const one = [{value:'9007199254740993.30'}]
  const many = [{value:'9007199254740993.1'}, {value:'0.20'}]
  for (const [a,b] of [[one,many],[many,one]]) {
    const r = await singles(a,b)
    const before = structuredClone(r)
    const [proposal] = settlementSuggestions(r)
    assert.equal(proposal.value,'9007199254740993.30')
    assert.deepEqual(proposal.bank.map(x=>x.row.id),a.map((_,i)=>'b:'+(i+2)))
    assert.deepEqual(r,before)
  }
  for (const diff of [{value:'0.21'}, {date:'2026-01-01'}, {currencyCode:'NPR'}, {reference:'other'}, {value:'-0.20'}])
    assert.deepEqual(settlementSuggestions(await singles(one,[many[0],{...many[1],...diff}])),[])
  assert.deepEqual(settlementSuggestions(await singles([{value:'2'}],[{value:'1'},{value:'1'}])),[])
})

test('v2 residual checks verify source decimals, never post, and bound groups', async () => {
  const { settlementChecks } = await import('../src/features/reconciliation/matching/settlements.ts')
  const check = async (left,right) => results({bank:await prepare(data('b',left)),ledger:await prepare(data('l',right)),config:configDefaults},[])
  const one = [{value:'10.01'}], many = [{value:'3.4'},{value:'6.60'}]
  for (const [a,b,larger] of [[one,many,'Bank'],[many,one,'Ledger'],[one,[{value:'10'}],'Bank']]) {
    const result = await check(a,b)
    const [x] = settlementChecks(result)
    assert.equal(x.residual,'0.01')
    assert.equal(x.larger,larger)
    assert.equal(x.approval,'Unapproved')
    x.bank[0].row.amount.canonical='2.00'
    assert.deepEqual(settlementChecks(result),[])
  }
  assert.deepEqual(settlementChecks(await check(one,Array.from({length:21},(_,i)=>({value:String(i+1)})))),[])
})

test('monthly advisory requires consecutive dates and unchanged group totals across year boundary', async () => {
  const { settlementChecks } = await import('../src/features/reconciliation/matching/settlements.ts')
  const days=['2025-12-10','2026-01-10','2026-03-10','2026-04-10']
  const bank=await prepare(data('b',days.map(date=>({date,value:'50'}))))
  const ledger=await prepare(data('l',days.map((date,i)=>({date,value:i===3?'49.98':'49.99'}))))
  const checks=settlementChecks(results({bank,ledger,config:configDefaults},[]))
  assert.equal(checks.length,4)
  assert.deepEqual(checks.map(c=>c.explanation.includes('Monthly check v1')),[false,true,false,false])
  assert.match(checks[1].explanation,/bank row 2, 2025-12-10/)
  assert.ok(checks.every(c=>c.approval==='Unapproved'))
})

test('partial receipts and possible fees stay unapproved and isolated by currency', async () => {
  const { settlementChecks, settlementSuggestions } = await import('../src/features/reconciliation/matching/settlements.ts')
  const bank = await prepare(data('b', [
    { value: '97.50' }, { value: '20', currencyCode: 'EUR' }, { value: '30.10', currencyCode: 'EUR' },
  ]))
  const ledger = await prepare(data('l', [
    { value: '100' }, { value: '25.05', currencyCode: 'EUR' },
  ]))
  const result = results({ bank, ledger, config: configDefaults }, [])
  const before = structuredClone(result)
  const checks = settlementChecks(result)
  assert.deepEqual(checks.map(x => [x.bank[0].row.currencyCode, x.value, x.ledgerValue, x.residual, x.larger]), [
    ['USD', '97.50', '100.00', '2.50', 'Ledger'],
    ['EUR', '50.10', '25.05', '25.05', 'Bank'],
  ])
  assert.ok(checks.every(x => !x.exact && x.approval === 'Unapproved'))
  assert.deepEqual(settlementSuggestions(result), [])
  assert.deepEqual(result, before)
})
