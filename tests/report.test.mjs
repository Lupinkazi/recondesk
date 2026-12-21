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
    excluded: 0,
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
      issues: [],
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
import { start, apply, reasons } from '../src/features/reconciliation/review/service.ts'
async function manual(a = [{}], b = [{}]) {
  return start(
    results(
      { bank: await prepare(data('b', a)), ledger: await prepare(data('l', b)), config: configDefaults },
      [],
    ),
  )
}
const finish = (s) => apply(s, { action: 'finalize' }, '', true)
import ExcelJS from 'exceljs'
import { csvLine, csv, rows } from '../src/features/reconciliation/reporting/datasets.ts'
import {
  manifest,
  summary,
  validateReport,
  totals,
  filename,
  categories,
} from '../src/features/reconciliation/reporting/report.ts'
import { workbook, sheetName, maxRows } from '../src/features/reconciliation/reporting/workbook.ts'
function job(s) {
  const source = (id) => ({
    id,
    name: 'नेपाल.csv',
    rows: s.result.input[id === 'b' ? 'bank' : 'ledger'].rows.map(({ row }) => ({
      sourceRow: row.sourceRowNumber,
      cells: [row.reference, row.amount.canonical],
    })),
  })
  return { s, choice: 'Detailed', sources: { bank: source('b'), ledger: source('l') } }
}
test('CSV guard handles spreadsheet triggers, controls, multiline and precision', async () => {
  for (const v of [
    '=',
    '+',
    '-',
    '@',
    '\t',
    '\r',
    '\n',
    '＝',
    '＋',
    '－',
    '＠',
    '  =',
    '\ufeff=',
    '-100.00',
    '0001',
  ])
    assert.equal(csvLine([v]), '"\'' + v + '"\r\n')
  assert.equal(csvLine(['a,"b"\n;=1', '']), '"a,""b""\n;=1",""\r\n')
  const j = job(start(await fixture()))
  const { blob } = csv(j, 'Matched', manifest({ ...j, choice: 'Matched' }))
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer()).slice(0, 3)], [239, 187, 191])
  assert.match(await blob.text(), /DRAFT — NOT FINALIZED/)
})
test('snapshot, revisions, audit sequence and reopened history', async () => {
  const s = finish(start(await fixture()))
  validateReport(job(s))
  const m = manifest(job(s))
  assert.equal(m.finalizationSnapshotId, s.events[0].id)
  assert.equal(m.reportStatus, 'FINALIZED')
  assert.doesNotMatch(filename({ ...m, reconciliationId: '../../' }, 'Detailed'), /\.\.|\//)
  for (const k of Object.keys(s.revision))
    assert.throws(() => validateReport(job({ ...s, revision: { ...s.revision, [k]: 'stale' } })))
  for (const k of ['id', 'boundary', 'session', 'timestamp', ...Object.keys(s.revision)])
    assert.throws(() => validateReport(job({ ...s, snapshot: { ...s.snapshot, [k]: 'old' } })))
  assert.throws(() => validateReport(job({ ...s, events: [...s.events, s.events[0]] })))
  const reopened = apply(s, { action: 'reopen' }, 'Correction')
  const updated = apply(reopened, { action: 'unmatch', pair: reopened.result.exact[0] })
  validateReport(job(updated))
  assert.equal(manifest(job(updated)).reportStatus, 'REOPENED / NOT FINALIZED')
  assert.deepEqual(
    [...rows(job(updated), 'Audit Trail')].map((x) => x[5]),
    ['finalize', 'reopen', 'unmatch'],
  )
})
test('BigInt accumulation beyond source limits, distinct currencies and sides', async () => {
  const amount = '9'.repeat(60) + '.' + '9'.repeat(18)
  const s = await manual(
    [{ value: amount }, { value: '0.000000000000000001' }, { currencyCode: 'NPR' }],
    [{ value: '-10.10' }],
  )
  const sums = Object.fromEntries(totals(s))
  assert.equal(sums['bank only / USD / inflow'], '1' + '0'.repeat(60) + '.' + '0'.repeat(18))
  assert.equal(sums['bank only / NPR / inflow'], '100')
  assert.equal(sums['ledger only / USD / outflow'], '10.10')
})
test('workbook inventory, original rows, acknowledgments and exact text roundtrip', async () => {
  const item = { value: '-9007199254740993123.0000000000001', reference: '00001', description: '=SUM(A1)' }
  const a = data('b', [item, {}, {}, { value: '0' }, { value: '45' }]),
    b = data('l', [item, {}, { value: '123' }])
  const input = { bank: await prepare(a), ledger: await prepare(b), config: configDefaults }
  const r = results(input, classify(input, [verify(input, 0, 0), verify(input, 1, 1), verify(input, 2, 1)]))
  const s = apply(start(r), { action: 'acknowledge', item: r.bankOnly[0], status: reasons[0] }, '=test')
  const j = job(s),
    m = manifest(j)
  validateReport(j)
  const { blob } = await workbook(j, m, summary(s, m))
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(await blob.arrayBuffer())
  assert.deepEqual(
    book.worksheets.map((x) => x.name),
    ['Summary', ...categories, 'Manifest & Methodology'],
  )
  book.eachSheet((ws) =>
    ws.eachRow((row) => {
      assert.ok(!row.hidden)
      row.eachCell((cell) => assert.equal(cell.type, ExcelJS.ValueType.String))
    }),
  )
  const pair = book.getWorksheet('Matched').getRow(2)
  assert.equal(pair.getCell(3).value, '2')
  assert.equal(pair.getCell(5).value, '00001')
  assert.equal(pair.getCell(6).value, item.description)
  assert.equal(pair.getCell(7).value, item.value)
  assert.equal(pair.getCell(7).numFmt, '@')
  assert.equal(book.getWorksheet('Audit Trail').getCell('B2').value, s.events[0].id)
  assert.equal(book.getWorksheet('Manifest & Methodology').getCell('B2').value, m.reportId)
  assert.equal(book.getWorksheet('Exceptions').rowCount, 7)
  assert.equal(sheetName('Exceptions', Math.floor(1048575 / maxRows)), 'Exceptions 2')
})
test('streamed ExcelJS sheet reopens with every row in order', async () => {
  const s = start(await fixture())
  const j = job({
    ...s,
    events: Array.from({ length: 10001 }, (_, i) => ({
      sequence: i + 1,
      matches: [],
      id: '=A&<' + i,
      note: ' नेपाल ',
    })),
  })
  const m = manifest(j),
    book = new ExcelJS.Workbook()
  await book.xlsx.load(await (await workbook(j, m, summary(j.s, m))).blob.arrayBuffer())
  const ws = book.getWorksheet('Audit Trail')
  assert.equal(ws.rowCount, 10002)
  assert.equal(ws.getCell('B10002').value, '=A&<10000')
  assert.equal(ws.getCell('B10002').numFmt, '@')
  assert.equal(ws.getCell('L2').value, ' नेपाल ')
})

import { sendJob, receiver } from '../src/features/reconciliation/reporting/transport.ts'
import { restoreWorkerMappings } from '../src/features/reconciliation/review/service.ts'

test('worker transfer cancels, rejects changed revisions and restores shared rows', async () => {
  const j = job(start(await fixture()))
  const receive = receiver()
  let completed
  const worker = {
    postMessage(part) {
      completed = receive(structuredClone(part))
    },
  }
  await sendJob(worker, j, () => false)
  assert.equal(completed, undefined)
  await sendJob(worker, j, () => true)
  restoreWorkerMappings(completed.s)
  validateReport(completed)
  assert.equal(completed.s.result.exact[0], completed.s.result.pairs[0])
  const changed = job(start(await fixture()))
  await assert.rejects(
    sendJob(
      {
        postMessage() {
          changed.s.result.input.bank.data.revision++
        },
      },
      changed,
      () => true,
    ),
  )
  j.sources.bank.id = 'replacement'
  assert.throws(() => validateReport(j))
  j.s.result.input.bank.data.mapping = { ...j.s.result.input.bank.data.mapping }
  await assert.rejects(sendJob(worker, j, () => true))
})

test('empty exports contain provenance without synthetic transactions', async () => {
  const j = { ...job(start(await fixture())), choice: 'Needs Review' }
  const text = await csv(j, j.choice, manifest(j)).blob.text()
  assert.equal(text.split('\r\n').length, 2)
  assert.ok(text.includes(j.s.session))
})

test('Excel overlength fails explicitly while CSV keeps the complete description', async () => {
  const description = 'न'.repeat(32768)
  const j = job(start(await fixture([{ description }])))
  const m = manifest(j)
  await assert.rejects(workbook(j, m, summary(j.s, m)), /Excel cannot represent/)
  assert.ok(
    (await csv(j, 'Matched', manifest({ ...j, choice: 'Matched' })).blob.text()).includes(description),
  )
})

test('advisory CSV v2 includes independent residual and both source lists, never posts', async () => {
  const s = await manual([{value:'10.01'}],[{value:'3.4'},{value:'6.60'}])
  const j = {...job(s),choice:'Settlement checks'}
  const m = manifest(j)
  assert.equal(m.reportVersion,2)
  const before = totals(s)
  const text = await csv(j,j.choice,m).blob.text()
  for(const value of ['settlement-control-v2','Unapproved','Advisory only','0.01','b:2','l:2','l:3'])
    assert.ok(text.includes(value),value)
  assert.deepEqual(totals(s),before)
  assert.equal(s.events.length,0)
})
