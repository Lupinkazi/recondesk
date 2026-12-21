import ExcelJS from 'exceljs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { dimensions, ImportError, limits } from './limits.ts'
import type { ImportedCellValue, RawData, Sheet } from './model.ts'

// Check declared ZIP expansion before ExcelJS materializes the document.
function checkArchive(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  const u32 = (i: number) => view.getUint32(i, true)
  const u16 = (i: number) => view.getUint16(i, true)
  let end = buffer.byteLength - 22
  while (end >= 0 && end >= buffer.byteLength - 65557 && u32(end) !== 0x06054b50) end--
  if (end < 0 || u32(end) !== 0x06054b50 || u32(0) !== 0x04034b50) throw new Error()
  let pos = u32(end + 16)
  let size = 0
  let workbook = false
  const decoder = new TextDecoder()
  for (let i = 0; i < u16(end + 10); i++) {
    if (u32(pos) !== 0x02014b50 || u16(pos + 8) & 1) throw new Error()
    size += u32(pos + 24)
    if (size > limits.expanded) throw new ImportError('Workbook expands beyond the memory limit. Export a smaller workbook or CSV.')
    const length = u16(pos + 28)
    const name = decoder.decode(new Uint8Array(buffer, pos + 46, length))
    if (name.startsWith('/') || name.includes('\\') || name.split('/').includes('..') || /^[a-z]:/i.test(name))
      throw new ImportError('Invalid workbook entry path. Export a plain XLSX file.')
    if (name === 'xl/workbook.xml') workbook = true
    if (/vbaProject\.bin$/i.test(name)) throw new ImportError('Macro workbooks are unsupported. Export a plain XLSX file.')
    pos += 46 + length + u16(pos + 30) + u16(pos + 32)
  }
  if (!workbook || pos !== end) throw new Error()
}

// ExcelJS matches literal element names, not namespace URIs. Some Open XML
// writers prefix SpreadsheetML elements even in the workbook root.
function excelInput(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const path = 'xl/workbook.xml'
  const root = unzipSync(bytes, { filter: entry => entry.name === path })
  if (!/<[\w.-]+:workbook\b/.test(strFromU8(root[path]))) return buffer

  const parts = unzipSync(bytes)
  for (const [name, part] of Object.entries(parts)) {
    // ExcelJS keys worksheet tables by their relative relationship target.
    if (/^xl\/worksheets\/_rels\/sheet\d+\.xml\.rels$/.test(name)) {
      parts[name] = strToU8(strFromU8(part).replace(/(\bTarget=["'])\/xl\/tables\//g, '$1../tables/'))
      continue
    }
    if (!name.startsWith('xl/') || !name.endsWith('.xml')) continue
    const xml = strFromU8(part)
    const declaration = /<([A-Za-z_][\w.-]*):\w+\b[^>]*?\sxmlns:\1=["']http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main["']/
    const prefix = declaration.exec(xml)?.[1]
    if (!prefix) continue
    const normalized = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|(<\/?)([\w.-]+):/g,
      (match, start, ns) => ns === prefix ? start : match)
    parts[name] = strToU8(normalized)
  }
  return zipSync(parts, { level: 0 }).slice().buffer
}

export async function openWorkbook(buffer: ArrayBuffer) {
  const book = new ExcelJS.Workbook()
  try {
    checkArchive(buffer)
    await book.xlsx.load(excelInput(buffer))
  } catch (error) {
    if (error instanceof ImportError) throw error
    throw new ImportError('Corrupt, encrypted or invalid workbook. Export an unprotected XLSX file and retry.')
  }
  const sheets: Sheet[] = book.worksheets.filter(s => s.state === 'visible').map(s => {
    let issue: string | undefined
    try {
      dimensions(s.rowCount, s.columnCount)
      if (!s.actualRowCount) issue = 'Empty worksheet'
    } catch (error) {
      if (!(error instanceof ImportError)) throw error
      issue = error.message
    }
    return { id: s.id, name: s.name, issue }
  })
  const usable = sheets.filter(s => !s.issue)
  if (!usable.length) throw new ImportError(`No usable worksheet. ${sheets[0]?.issue ?? 'All sheets are hidden or missing'}. Choose a visible sheet with data.`)
  return { book, sheets, usable }
}

function readCell(cell: ExcelJS.Cell): ImportedCellValue {
  if (cell.isMerged && cell.master !== cell) return null
  const value = cell.value
  if ((value instanceof Date && !Number.isFinite(value.getTime())) || (typeof value === 'number' && !Number.isFinite(value))) {
    throw new ImportError('Invalid workbook cell. Check numeric and date cells and re-export the workbook.')
  }
  if (value == null || typeof value !== 'object' || value instanceof Date) return value ?? null
  if ('richText' in value) return { richText: value.richText.map(part => part.text).join('') }
  if ('hyperlink' in value || 'error' in value) return value
  // ExcelJS's value getter drops false and zero caches. Read result directly.
  if (!cell.formula) throw new ImportError('Unsupported formula. Export a workbook with standard formulas or a CSV.')
  return { formula: cell.formula, result: cell.result, sharedFormula: 'sharedFormula' in value ? value.sharedFormula : undefined }
}

export function readSheet(workbook: Awaited<ReturnType<typeof openWorkbook>>, id: number): RawData {
  const sheet = workbook.book.getWorksheet(id)
  if (!sheet || !workbook.usable.some(s => s.id === id)) throw new ImportError('Choose a visible, non-empty worksheet within the limits.')
  const rows: RawData['rows'] = []
  let columnCount = 0
  const count = sheet.rowCount
  for (let n = 1; n <= count; n++) {
    const row = sheet.findRow(n)
    const cells: ImportedCellValue[] = Array(row?.cellCount ?? 0).fill(null)
    row?.eachCell((cell, col) => { cells[col - 1] = readCell(cell) })
    columnCount = Math.max(columnCount, cells.length)
    rows.push({ sourceRow: n, cells })
  }
  const warnings = workbook.sheets.flatMap(s => s.issue ? [`Worksheet ${s.id}: ${s.issue}`] : [])
  return { rows, columnCount, rowCount: rows.length, warnings, worksheet: { id, name: sheet.name } }
}


