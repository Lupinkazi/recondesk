import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import ExcelJS from 'exceljs'

test('ExcelJS override compatibility: extended formatting and streaming ZIP reader', async () => {
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Synthetic')
  sheet.addRows([['Reference', 'Amount'], ['0001', '1234.50']])
  sheet.addConditionalFormatting({
    ref: 'B2',
    rules: [{ type: 'iconSet', iconSet: '3Stars', cfvo: [0, 33, 67].map(value => ({ type: 'percent', value })) }],
  })
  const bytes = await book.xlsx.writeBuffer()
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([Buffer.from(bytes)]))
  const rows = []
  for await (const worksheet of reader) {
    for await (const row of worksheet) rows.push(row.values.slice(1))
  }
  assert.deepEqual(rows, [['Reference', 'Amount'], ['0001', '1234.50']])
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
