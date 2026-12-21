import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reader, serialize } from '../src/features/vault/codec.ts'

test('paged graph preserves identity, typed source cells, formula cache and decimals', () => {
  const cell = {
    formula: '=A1',
    result: new Date('2025-01-02'),
    coefficient: '000010001000001234567899',
    scale: 4,
  }
  const x = {
    bytes: new Uint8Array([1, 255]),
    buffer: new ArrayBuffer(20000),
    cell,
    rows: Array(2000).fill(cell),
    map: new Map([[cell, 123456789012345678901234567890n]]),
    set: new Set([NaN, undefined, null]),
    cells: [
      false,
      -0,
      { error: '#REF!' },
      { richText: 'test' },
      { hyperlink: 'https://example.invalid', text: 'test' },
    ],
  }
  const r = reader()
  for (const bytes of serialize(x)) r.push(bytes)
  const y = r.finish()
  assert.deepEqual(y, x)
  assert.equal(y.rows[1999], y.cell)
  assert.equal(y.map.get(y.cell), x.map.get(cell))
})
test('reject unsupported types, unknown tags and dangling references', () => {
  assert.throws(() => [...serialize({ key: new WeakMap() })])
  for (const tag of [['bad'], ['r', 45]])
    assert.throws(() => reader().push(new TextEncoder().encode(JSON.stringify([0, 'a', [tag]]))))
})
