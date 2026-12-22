import test from 'node:test'
import assert from 'node:assert/strict'
import {
  balanceText,
  balanceUnits,
  compareBalances,
  movements,
} from '../src/features/reconciliation/review/balances.ts'

const row = (currencyCode, direction, canonical, coefficient, scale) => ({
  rowStatus: 'ready',
  currencyCode,
  direction,
  amount: { canonical, coefficient, scale },
})

test('balance checks use all normalized movements, not matched subsets or source signs', () => {
  const data = {
    confirmed: true,
    rows: [
      row('NPR', 'inflow', '-15.5', '-155', 1),
      row('NPR', 'outflow', '2.050', '2050', 3),
      row('NPR', 'outflow', '2.050', '2050', 3),
      row(
        'USD',
        'inflow',
        '9007199254740993.000000000000000001',
        '9007199254740993000000000000000001',
        18,
      ),
      row('USD', 'zero', '0.00', '0', 2),
      { rowStatus: 'empty' },
    ],
  }
  const original = structuredClone(data)
  const { groups, empty, unresolved } = movements(data)
  assert.equal(groups.size, 2)
  assert.equal(empty, 1)
  assert.equal(unresolved, 0)
  assert.equal(groups.get('USD').count, 2)
  assert.equal(
    balanceText(groups.get('USD').incoming),
    '9007199254740993.000000000000000001',
  )
  const { incoming, outgoing } = groups.get('NPR')
  const { expected, difference } = compareBalances(
    '-12.40',
    '-1.01',
    incoming - outgoing,
  )
  assert.equal(balanceText(expected), '-1')
  assert.equal(balanceText(difference), '-0.01')
  assert.deepEqual(data, original)
})

test('balance entries never guess dates, punctuation, precision or invalid rows', () => {
  for (const value of [
    '',
    '1,00',
    '1 000',
    '1e5',
    '0x10',
    'NaN',
    '+1',
    '1.',
    '5'.repeat(61),
    '0.' + '1'.repeat(19),
  ]) {
    assert.equal(balanceUnits(value), null)
    assert.equal(compareBalances('0', value, 0n), null)
  }
  const rows = [
    row('USD', 'unknown', '1', '1', 0),
    row('USD', 'inflow', '1', '99', 0),
    row(null, 'outflow', '-1', '-1', 0),
    row('EUR', 'zero', '1', '1', 0),
  ]
  assert.equal(movements({ rows, confirmed: true }).unresolved, 4)
  assert.equal(
    movements({ rows: [row('USD', 'inflow', '1', '1', 0)], confirmed: false })
      .unresolved,
    1,
  )
})

test('100k rows reconcile independently to zero residual at 18 decimal places', () => {
  const rows = Array.from({ length: 100000 }, (_, i) =>
    row('USD', 'inflow', String(i + 1) + '.01', String(i + 1) + '01', 2),
  )
  const { groups, unresolved } = movements({ confirmed: true, rows })
  assert.equal(unresolved, 0)
  const { incoming } = groups.get('USD')
  assert.equal(
    compareBalances(
      '0.000000000000000001',
      '5000051000.000000000000000001',
      incoming,
    ).difference,
    0n,
  )
})
