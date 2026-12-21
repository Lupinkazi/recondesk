import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { unzipSync, zipSync } from 'fflate'
import ExcelJS from 'exceljs'
import { openWorkbook, readSheet } from '../src/features/reconciliation/import/xlsx.ts'

const expected = [['Reference', 'Amount'], ['0001', '1234.50']]
async function fixture() {
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Synthetic')
  sheet.addRows([['Reference', 'Amount'], ['0001', '1234.50']])
  sheet.addConditionalFormatting({
    ref: 'B2',
    rules: [{ type: 'iconSet', iconSet: '3Stars', cfvo: [0, 33, 67].map(value => ({ type: 'percent', value })) }],
  })
  const bytes = await book.xlsx.writeBuffer()
  const parts = unzipSync(bytes)
  return { bytes, parts }
}

test('application imports ExcelJS output even when shared strings precede workbook metadata', async () => {
  const { bytes, parts } = await fixture()
  const early = zipSync({ 'xl/sharedStrings.xml': parts['xl/sharedStrings.xml'], ...parts })
  for (const buffer of [bytes, early]) {
    const loaded = await openWorkbook(Uint8Array.from(buffer).buffer)
    assert.equal(loaded.usable[0].name, 'Synthetic')
    assert.deepEqual(readSheet(loaded, loaded.usable[0].id).rows.map(row => row.cells), expected)
  }
})

test('ExcelJS override compatibility: extended formatting and streaming ZIP reader', async () => {
  const { parts } = await fixture()
  // Node-only WorkbookReader can access model.sheets before workbook.xml.
  // Put its prerequisites first without changing any XML or the application parser.
  const first = ['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml']
  const bytes = zipSync({ ...Object.fromEntries(first.map(path => [path, parts[path]])), ...parts })
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([Buffer.from(bytes)]))
  const rows = []
  for await (const worksheet of reader) {
    assert.equal(worksheet.name, 'Synthetic')
    for await (const row of worksheet) rows.push(row.values.slice(1))
  }
  assert.deepEqual(rows, expected)
})

test('both ExcelJS archiver utilities retain synchronous inclusion and exclusion', async () => {
  const { createRequire } = await import('node:module')
  const fromExcel = createRequire(import.meta.resolve('exceljs'))
  const fromArchive = createRequire(fromExcel.resolve('archiver'))
  for (const load of [fromArchive, createRequire(fromArchive.resolve('zip-stream'))]) {
    const { file } = load('archiver-utils')
    assert.deepEqual(file.expand({ cwd: process.cwd() }, ['package*.json', '!package-lock.json']), ['package.json'])
  }
})
