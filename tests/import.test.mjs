import test from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { fixture } from './workbook.mjs'
import { parseCsv } from '../src/features/reconciliation/import/csv.ts'
import { openWorkbook, readSheet } from '../src/features/reconciliation/import/xlsx.ts'
import { limits, validate } from '../src/features/reconciliation/import/limits.ts'

const csv = text => parseCsv(new TextEncoder().encode(text).buffer)
test('explicit CSV separators preserve identifiers, quotes and decimal commas', () => {
  for (const [choice, d] of Object.entries({comma:',',semicolon:';',tab:'\t',pipe:'|'})) {
    const text = 'ref'+d+'amount\n"00'+d+'12"'+d+'"1.234,50"'
    const data = parseCsv(new TextEncoder().encode(text).buffer,choice)
    assert.deepEqual(data.rows[1].cells, ['00'+d+'12','1.234,50'])
  }
  const input = new TextEncoder().encode('a,b\nc,d').buffer
  assert.match(parseCsv(input,'pipe').warnings[0], /One column/)
  assert.throws(() => parseCsv(input,'constructor'), /delimiter/)
  assert.throws(() => csv('a,b\n"a\nb",2\nc,"broken'), /line 4/)
})
test('BOM-marked UTF-16 decodes strictly in both byte orders without numeric conversion', () => {
  const le = Buffer.from('\uFEFFनाम|ID\nमाया|000001','utf16le')
  for (const bytes of [le, Buffer.from(le).swap16()]) {
    const data = parseCsv(Uint8Array.from(bytes).buffer,'pipe')
    assert.deepEqual(data.rows[1].cells, ['माया','000001'])
    assert.throws(() => parseCsv(Uint8Array.from(bytes.subarray(0,-1)).buffer), /Unreadable/)
  }
  assert.throws(() => parseCsv(Uint8Array.from(le.subarray(2)).buffer))
  assert.throws(() => parseCsv(new Uint8Array([0xff,0xfe,0,0,65,0,0,0]).buffer))
})
async function open(book) {
  const buffer = await book.xlsx.writeBuffer()
  return openWorkbook(Uint8Array.from(buffer).buffer)
}

for (const delimiter of [',', ';', '\t']) {
  test('CSV dialect ' + JSON.stringify(delimiter), () => {
    const row = ['0012', '1.2300', '', '03/04/05', '"a, ""b"" é"']
    const data = csv('\uFEFF' + ['ID','ID','X','Y','Z'].join(delimiter) + '\r\n' + row.join(delimiter) + '\r\n')
    assert.equal(data.rowCount, 2)
    assert.deepEqual(data.rows[1].cells, ['0012','1.2300','','03/04/05','a, "b" é'])
    assert.deepEqual(data.rows[0].cells.slice(0,2), ['ID','ID'])
  })
}
test('CSV preserves blank and uneven records, multiline positions', () => {
  const data = csv('a,b\n"one\ntwo",3\n\nx,y,z\n')
  assert.deepEqual(data.rows.map(row => row.sourceRow), [1,2,4,5])
  assert.deepEqual(data.rows[2].cells, [''])
  assert.equal(data.columnCount, 3)
  assert.ok(data.warnings.length)
})
test('invalid CSV, limits and terminal newline', () => {
  for (const text of ['', 'a,b\n1,"broken', 'a,b\n1,a"b', 'a,b\n1,"a"x', 'a\0b', 'a,b\n1,2\r3,4', 'a,b"c,""""']) assert.throws(() => csv(text))
  assert.throws(() => csv(','.repeat(200)), /columns/)
  assert.equal(csv('a,b\n'.repeat(100000)).rowCount, 100000)
  assert.throws(() => csv('a,b\n'.repeat(100001)), /rows/)
})
test('file names, unsupported extensions, size and empty files', () => {
  for (const name of ['', '.csv','x.xls','x.xlsm','x.xlsb','x.ods','x.pdf']) assert.throws(() => validate(new File(['x'],name)))
  for (const ext of ['csv','xlsx']) {
    assert.throws(() => validate(new File([], 'x.'+ext)), /Empty/)
    assert.throws(() => validate({ name:'x.'+ext, size:limits[ext]+1 }), /too large/)
    assert.equal(validate({ name:'x.'+ext.toUpperCase(), size:limits[ext] }),ext)
  }
})
test('XLSX types, position, blank rows, zero cache and hidden sheets', async () => {
  const workbook = await open(fixture())
  assert.deepEqual(workbook.usable.map(s => s.name), ['Ledger'])
  assert.equal(workbook.sheets.length, 2)
  const data = readSheet(workbook, 1)
  assert.equal(data.rowCount,5)
  assert.equal(data.columnCount,4)
  assert.deepEqual(data.rows[1].cells, ['0001','Synthetic sample',12.5,true])
  assert.deepEqual(data.rows[2], {sourceRow:3,cells:[]})
  assert.equal(data.rows[3].cells[0],null)
  assert.ok(data.rows[3].cells[1] instanceof Date)
  assert.equal(data.rows[3].cells[2].formula,'C2*2')
  assert.equal(data.rows[3].cells[2].result,25)
  const cells = data.rows[4].cells
  assert.equal(cells[0].richText,'Rich text')
  assert.equal(cells[1].hyperlink,'https://example.invalid/private-marker')
  assert.equal(cells[2].error,'#N/A')
  assert.equal(cells[3].result,0)
  assert.throws(() => readSheet(workbook,2))
})
test('explicit worksheet choice', async () => {
  const workbook = await open(fixture(true))
  assert.equal(workbook.usable.length,2)
  assert.equal(readSheet(workbook,4).rows[0].cells[0],'Second sheet')
})
test('empty, invalid and oversized sheets fail', async () => {
  await assert.rejects(openWorkbook(new ArrayBuffer(128)), /Corrupt/)
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Empty')
  await assert.rejects(open(book), /Empty worksheet/)
  sheet.getCell(1,201).value = 'test'
  await assert.rejects(open(book), /columns/)
  sheet.getCell(100001,1).value = 'test'
  await assert.rejects(open(book), /rows/)
})


test('workbook rejects traversal entry names before parsing', async () => {
  const { zipSync } = await import('fflate')
  const zip = zipSync({'xl/workbook.xml': new Uint8Array(), '../unexpected': new Uint8Array()})
  await assert.rejects(openWorkbook(zip.buffer), /entry path/)
})

test('prefixed SpreadsheetML with absolute table targets preserves transaction text', async () => {
  const { zipSync, unzipSync, strFromU8, strToU8 } = await import('fflate')
  const book = new ExcelJS.Workbook()
  book.addWorksheet('Bank').addTable({
    name: 'Transactions', ref: 'A4', columns: [{name:'Reference'}, {name:'Withdrawal'}],
    rows: [['<x:keep>', '2,500.00']],
  })
  const parts = unzipSync(new Uint8Array(await book.xlsx.writeBuffer()))
  for (const [name, bytes] of Object.entries(parts)) {
    const xml = strFromU8(bytes)
    if (xml.includes('xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"')) {
      parts[name] = strToU8(xml.replace('xmlns=', 'xmlns:x=').replace(/<(\/?)([a-zA-Z]\w*)(?=[\s/>])/g, '<$1x:$2'))
    } else if (name.endsWith('sheet1.xml.rels')) {
      parts[name] = strToU8(xml.replace('../tables/', '/xl/tables/'))
    }
  }
  const data = readSheet(await openWorkbook(zipSync(parts).buffer), 1)
  assert.deepEqual(data.rows[4].cells, ['<x:keep>', '2,500.00'])
})

test('XLSX rejects incorrect expansion sizes and checksum, then recovers', async () => {
  const { zipSync } = await import('fflate')
  const bytes = zipSync({ 'xl/workbook.xml': new Uint8Array(65536) })
  const view = new DataView(bytes.buffer)
  const directory = view.getUint32(bytes.length - 6, true)
  view.setUint32(directory + 24, 32, true)
  await assert.rejects(openWorkbook(bytes.buffer), /expansion exceeds/)
  view.setUint32(directory + 24, 65537, true)
  await assert.rejects(openWorkbook(bytes.buffer), /Corrupt/)
  view.setUint32(directory + 24, 65536, true)
  bytes[directory + 16] ^= 1
  await assert.rejects(openWorkbook(bytes.buffer), /checksum/)
  assert.ok((await open(fixture(true))).usable.length)
})

test('preflight rejects sparse coordinates, oversized ranges, DTD and depth before ExcelJS', async () => {
  const { checkStructure } = await import('../src/features/reconciliation/import/structure.ts')
  const check = xml => checkStructure({ 'xl/worksheets/sheet1.xml': new TextEncoder().encode(xml) })
  for (const part of ['<row r="100001"/>', '<c r="GS1"/>', '<mergeCell ref="A1:D100000"/>',
    '<dataValidation sqref="A1:B100000 C1:D100000"/>', '<col max="99999"/>', '<x>'.repeat(65) + '</x>'.repeat(65)]) {
    assert.throws(() => check('<worksheet><c r="A1"/>' + part + '</worksheet>'), /limits|columns|rows/)
  }
  assert.throws(() => check('<!DOCTYPE worksheet><worksheet><c r="A1"/></worksheet>'), /limits/)
  check('<worksheet><row r="100000"><c r="GR100000"/></row></worksheet>')
})
