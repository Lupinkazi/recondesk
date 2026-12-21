import test from 'node:test'
import assert from 'node:assert/strict'
import {
  code,
  dateOnly,
  decimal,
  defaults,
  dates,
} from '../src/features/reconciliation/normalization/values.ts'
import { normalize } from '../src/features/reconciliation/normalization/engine.ts'
const s = {
  ...defaults,
  calendar: 'AD',
  format: dates[0],
  profile: 'International',
  convention: 'Positive inflow',
  inflow: 'Cr, deposit',
  outflow: 'Dr, withdrawal',
}
const parse = (input, profile = s.profile) => decimal(input, { ...s, profile }, 'USD')
test('exact string arithmetic, grouping and limits', () => {
  for (const [raw, expected, profile] of [
    [('9'.repeat(60) + '.' + '1'.repeat(18)), '9'.repeat(60) + '.' + '1'.repeat(18)],
    ['1234.56', '1234.56', 'Plain'],
    ['1,234.56', '1234.56'],
    ['1.234,56', '1234.56', 'European'],
    ['1,23,456.78', '123456.78', 'South Asian'],
    ['(1,234.56)', '-1234.56'],
    ['-1234.56', '-1234.56'],
    ['  $000.50 USD ', '0.50'],
    ['-0.00', '0.00'],
    ['9'.repeat(60) + '.01', '9'.repeat(60) + '.01'],
  ])
    assert.equal(parse(raw, profile).canonical, expected)
  assert.deepEqual(parse('-002500.50'), { coefficient: '-250050', scale: 2, canonical: '-2500.50' })
  assert.equal(parse(' '), null)
  assert.equal(parse('1,234', 'European').canonical, '1.234')
  assert.equal(parse('1,234').canonical, '1234')
  assert.throws(() => parse('1,234', ''))
  for (const v of [
    '12,34',
    '1.',
    '--12',
    '(1',
    '1,2,345',
    '1e3',
    '1.2.3',
    '1 EUR',
    '9'.repeat(61),
    '1.' + '0'.repeat(19),
    1234567890123456,
  ])
    assert.throws(() => parse(v))
  for (const group of ["'", ' '])
    assert.equal(decimal('1' + group + '234', { ...s, profile: 'Custom', group }, null).canonical, '1234')
  assert.throws(() => decimal('1.234', s, null, { integer: 4, fraction: 2 }))
})
test('calendar boundaries, ambiguity, typed Excel UTC, BS blocked', () => {
  for (const [i, v] of [
    '2024-02-29',
    '29/02/2024',
    '29-02-2024',
    '29.02.2024',
    '02/29/2024',
    '02-29-2024',
    '2024/02/29',
  ].entries())
    assert.equal(dateOnly(v, { ...s, format: dates[i] }), '2024-02-29')
  for (const v of ['1900-02-29', '2026-13-01', '2026-04-31', '2026-01-00', '2026-1-01'])
    assert.throws(() => dateOnly(v, s))
  assert.equal(dateOnly(new Date('2000-02-29T23:59:59Z'), s), '2000-02-29')
  assert.throws(() => dateOnly('03/04/2026', { ...s, format: '' }))
  assert.throws(() => dateOnly('2083-01-01', { ...s, calendar: 'BS' }), /unverified/)
  assert.throws(() => dateOnly('2083-01-01', defaults))
})
const date = '2026-04-03'
function fixture(rows, split = false) {
  const data = {
    id: 'test',
    role: 'bank-statement',
    columnCount: 5,
    rowCount: rows.length + 1,
    rows: [['Date', 'Amount', 'Side', 'Currency', 'Reference'], ...rows].map((cells, i) => ({
      cells,
      sourceRow: i + 4,
    })),
  }
  const state = {
    confirmed: true,
    mapping: {
      version: 1,
      datasetId: data.id,
      header: { kind: 'header', sourceRow: 4 },
      core: { transactionDate: 'column-0', currency: 'column-3', reference: 'column-4' },
      amount: split
        ? { kind: 'debit-credit', debit: 'column-1', credit: 'column-2' }
        : { kind: 'single', amount: 'column-1', direction: 'column-2' },
    },
  }
  return [data, state]
}
test('sign, column mapping, conflicts and unconfirmed rules', () => {
  const input = fixture([
    [date, '10', 'Cr', 'USD'],
    [date, '-10', 'Dr', 'USD'],
    [date, '-10', 'Cr', 'USD'],
    [date, '10', 'Dr', 'USD'],
    [date, '10', '', 'USD'],
  ])
  const run = (convention) => normalize(...input, { ...s, convention }, 1).rows
  assert.deepEqual(
    run(s.convention).map((r) => r.direction),
    ['inflow', 'outflow', 'unknown', 'unknown', 'inflow'],
  )
  assert.equal(run('Positive outflow')[4].direction, 'outflow')
  assert.equal(run('Direction column')[3].direction, 'outflow')
  assert.equal(run('Direction column')[2].rowStatus, 'needs-review')
  assert.equal(run('')[0].rowStatus, 'invalid')
})
test('split side combinations, blanks, zeros, negatives, invalid opposite', () => {
  const input = fixture(
    [
      ['1', ''],
      ['', '2'],
      ['1', '2'],
      ['0', '0'],
      ['', ''],
      ['-1', ''],
      ['', '-2'],
      ['0', '2'],
      ['bad', '2'],
    ].map((pair) => [date, ...pair, 'NPR']),
    true,
  )
  const r = normalize(...input, { ...s, convention: 'Debit outflow' }, 1)
  assert.deepEqual(
    r.rows.map((row) => row.direction),
    ['outflow', 'inflow', 'unknown', 'zero', 'unknown', 'unknown', 'unknown', 'inflow', 'unknown'],
  )
  assert.deepEqual(r.counts, { ready: 4, invalid: 3, 'needs-review': 2, empty: 0 })
  assert.equal(normalize(...input, { ...s, convention: 'Debit inflow' }, 2).rows[0].direction, 'inflow')
  assert.equal(normalize(...input, s, 1).counts.invalid, 9)
})
test('mixed currency, validated defaults, provenance, integrity and counts', () => {
  for (const c of ['NPR', 'USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']) assert.equal(code(c.toLowerCase()), c)
  for (const c of ['ABC', 'ZZZ', '$', '']) assert.equal(code(c), null)
  assert.throws(() => decimal('$3', s, null))
  const [data, state] = fixture([
    [date, '12.00', '', 'npr', '  001#  A '],
    [date, '4', '', 'EUR'],
    [date, '3', '', 'ABC'],
    [date, '0', '', ''],
    [],
    [42, '2', '', 'USD'],
    [date, { formula: '1+1', result: 2 }, '', 'USD'],
  ])
  const before = structuredClone([data, state])
  const r = normalize(data, state, { ...s, fallback: 'USD', accepted: true }, 2)
  assert.deepEqual(r.counts, { ready: 3, invalid: 3, 'needs-review': 0, empty: 1 })
  assert.deepEqual(
    r.rows.slice(0, 4).map((row) => row.currencyCode),
    ['NPR', 'EUR', null, 'USD'],
  )
  assert.equal(normalize(data, state, { ...s, fallback: 'USD' }, 3).rows[3].currencyCode, null)
  assert.equal(r.rows[0].id, 'test:5')
  assert.equal(r.rows[0].reference, '001#  A')
  assert.equal(r.rows[0].normalizationMetadata.amount, 'column-1')
  assert.equal(r.excluded + r.rows.length, data.rowCount)
  assert.deepEqual([data, state], before)
  assert.throws(() => normalize({ ...data, id: 'new' }, state, s, 1))
  assert.throws(() => normalize(data, { ...state, confirmed: false }, s, 1))
})
