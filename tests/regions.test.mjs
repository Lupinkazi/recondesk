import test from 'node:test'
import assert from 'node:assert/strict'
import { regionalSettings, regions } from '../src/features/reconciliation/normalization/regions.ts'
import { dateOnly, decimal, defaults } from '../src/features/reconciliation/normalization/values.ts'
import { messages } from '../src/app/messages.ts'

test('explicit Gregorian presets retain exact values and require confirmation', () => {
  const cases = {
    NP:['2026-04-03','1,23,456.78','NPR'], IN:['03/04/2026','1,23,456.78','INR'],
    US:['04/03/2026','123,456.78','USD'], GB:['03/04/2026','123,456.78','GBP'],
    DE:['03.04.2026','123.456,78','EUR'], CA:['2026-04-03','123,456.78','CAD'],
    AU:['03/04/2026','123,456.78','AUD'],
  }
  assert.deepEqual(Object.keys(regions), Object.keys(cases))
  for (const [key,[date,amount,currency]] of Object.entries(cases)) {
    const s = {...defaults,...regionalSettings(key,false)}
    assert.equal(s.fallback,currency)
    assert.equal(s.accepted,false)
    assert.equal(s.convention,'')
    assert.equal(dateOnly(date,s),'2026-04-03')
    assert.equal(decimal(amount,s,currency).coefficient,'12345678')
    assert.equal(regionalSettings(key,true).fallback,'')
  }
  for(const lang of ['ne','hi','de','fr','es']) assert.equal(messages(lang),messages('en'))
})
