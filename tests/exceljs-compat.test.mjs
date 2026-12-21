import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { unzipSync, zipSync } from 'fflate'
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
  const parts = unzipSync(bytes)
  // With cached strings, ExcelJS can dispatch a worksheet before workbook.xml
  // supplies model.sheets. Force this order rather than relying on ZIP timing.
  const early = Buffer.from(zipSync({ 'xl/sharedStrings.xml': parts['xl/sharedStrings.xml'], ...parts }))
  for (const buffer of [Buffer.from(bytes), early]) {
    const expected = [['Reference', 'Amount'], ['0001', '1234.50']]
    const loaded = new ExcelJS.Workbook()
    await loaded.xlsx.load(buffer)
    assert.deepEqual(loaded.getWorksheet('Synthetic').getSheetValues().slice(1).map(r => r.slice(1)), expected)

    // Emit strings separately so worksheets defer until all metadata is read.
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([buffer]), { sharedStrings: 'emit' })
    const strings = []
    const rows = []
    for await (const event of reader.parse()) {
      if ('index' in event) strings[event.index] = event.text
      if (event.eventType !== 'worksheet') continue
      assert.equal(event.value.name, 'Synthetic')
      for await (const row of event.value) rows.push(row.values.slice(1).map(cell => strings[cell.sharedString]))
    }
    assert.deepEqual(rows, expected)
  }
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
