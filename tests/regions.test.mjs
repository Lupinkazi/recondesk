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

test('portable v1 profiles round trip without accepting signs or fallback currency implicitly', async () => {
  const { presets, parseProfile, proposal } = await import('../src/features/reconciliation/normalization/importProfiles.ts')
  assert.equal(presets.length,8)
  for (const p of presets) {
    assert.deepEqual(parseProfile(JSON.stringify(p)),p)
    assert.equal(proposal(p,false,true).fallback,'')
    assert.equal(proposal(p,false,false).accepted,false)
    assert.equal(proposal(p,false,false).convention,'')
  }
  const split = {...presets[1],convention:'Debit outflow'}
  assert.equal(proposal(split,false,false),undefined)
  assert.equal(proposal(split,true,false).fallback,'NPR')
  for (const change of [{version:2},{profile:'constructor'},{currency:'XYZ'},{delimiter:'unknown'},{accepted:true},{name:null},{format:'auto'},{encoding:'ANSI'}])
    assert.throws(()=>parseProfile(JSON.stringify({...split,...change})))
})

test('Nepali candidate stays outside runtime and matches the reviewed English key set', async () => {
  const {readFileSync} = await import('node:fs')
  const candidate = JSON.parse(readFileSync(new URL('../docs/ne.review.json',import.meta.url),'utf8'))
  assert.equal(candidate.status,'draft')
  assert.deepEqual(Object.keys(candidate.messages).sort(),Object.keys(messages()).sort())
  assert.ok(Object.values(candidate.messages).every(value=>value.trim()))
  for(const locale of [candidate.locale,'ne-NP','constructor','__proto__','unknown'])
    assert.equal(messages(locale),messages())
})

test('duplicated v1 presets parse Unicode CSV without guessing ambiguous fields', async () => {
  const { presets, parseProfile, proposal } = await import('../src/features/reconciliation/normalization/importProfiles.ts')
  const { parseCsv } = await import('../src/features/reconciliation/import/csv.ts')
  for (const p of presets) {
    const copy = parseProfile(JSON.stringify({ ...p, name: p.name + ' माया' }))
    const settings = { ...defaults, ...proposal(copy, false, false) }
    const separator = p.name === 'European' ? ';' : ','
    const amount = separator === ';' ? '1.234,50' : '1,234.50'
    const date = p.format.replace('YYYY', '2026').replace('DD', '03').replace('MM', '04')
    const bytes = Buffer.from('\uFEFFRef' + separator + 'Date' + separator + 'Amount\nमाया' + separator + date + separator + '"' + amount + '"', 'utf16le')
    for (const input of [bytes, Buffer.from(bytes).swap16()]) {
      const [ref, rawDate, rawAmount] = parseCsv(Uint8Array.from(input).buffer, copy.delimiter).rows[1].cells
      assert.equal(ref, 'माया')
      assert.equal(dateOnly(rawDate, settings), '2026-04-03')
      assert.equal(decimal(rawAmount, settings, p.currency || 'USD').coefficient, '123450')
    }
    assert.notEqual(copy.name, p.name)
    assert.throws(() => dateOnly('03/04/2026', { ...settings, format: '' }), /ambiguous/)
    assert.throws(() => decimal('1,234', { ...settings, profile: '' }, 'USD'), /ambiguous/)
  }
})
