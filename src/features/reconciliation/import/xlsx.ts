import { checkStructure } from './structure.ts'
import ExcelJS from 'exceljs'
import { Inflate, strFromU8, strToU8, zipSync } from 'fflate'
import { dimensions, ImportError, limits } from './limits.ts'
import type { ImportedCellValue, RawData, Sheet } from './model.ts'

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

function unpack(input: Uint8Array, method: number, expected: number, checksum: number) {
  let output: Uint8Array
  if (method === 0 && input.length === expected) output = input
  else if (method === 8) {
    output = new Uint8Array(expected)
    let written = 0
    const inflater = new Inflate(chunk => {
      if (chunk.length > expected - written) throw new ImportError('Workbook expansion exceeds the declared size.')
      output.set(chunk, written)
      written += chunk.length
    })
    // Keep transient output small even when the size in the directory is wrong.
    for (let i = 0; i < input.length; i += 1024)
      inflater.push(input.subarray(i, i + 1024), i + 1024 >= input.length)
    if (!input.length || written !== expected) throw new Error()
  } else throw new Error()
  let crc = -1
  for (const byte of output) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  if ((~crc >>> 0) !== checksum) throw new ImportError('Workbook checksum failed. Export the original again.')
  return output
}

// Check declared ZIP expansion before ExcelJS materializes the document.
function checkArchive(buffer: ArrayBuffer) {
  if (buffer.byteLength > limits.xlsx) throw new ImportError('File too large. Export a smaller XLSX file.')
  const view = new DataView(buffer)
  const u32 = (i: number) => view.getUint32(i, true)
  const u16 = (i: number) => view.getUint16(i, true)
  let end = buffer.byteLength - 22
  while (end >= 0 && end >= buffer.byteLength - 65557 && u32(end) !== 0x06054b50) end--
  if (end < 0 || u32(end) !== 0x06054b50 || u32(0) !== 0x04034b50) throw new Error()
  let pos = u32(end + 16)
  let size = 0
  let workbook = false
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const parts: Record<string, Uint8Array> = Object.create(null)
  const directory = pos
  if (u16(end + 10) > 4096 || end + 22 + u16(end + 20) !== buffer.byteLength) throw new Error()
  for (let i = 0; i < u16(end + 10); i++) {
    if (u32(pos) !== 0x02014b50 || u16(pos + 8) & 1) throw new Error()
    size += u32(pos + 24)
    if (size > limits.expanded) throw new ImportError('Workbook expands beyond the memory limit. Export a smaller workbook or CSV.')
    const length = u16(pos + 28)
    const name = decoder.decode(new Uint8Array(buffer, pos + 46, length))
    if (name.startsWith('/') || name.includes('\\') || name.split('/').includes('..') || /^[a-z]:/i.test(name))
      throw new ImportError('Invalid workbook entry path. Export a plain XLSX file.')
    if (name === 'xl/workbook.xml') workbook = true
    if (!name || name.split('/').includes('.') || name.includes('//') || name in parts || name in Object.prototype || name.includes('\0')) throw new Error()
    const local = u32(pos + 42)
    const method = u16(pos + 10)
    if (u32(local) !== 0x04034b50 || u16(local + 6) !== u16(pos + 8) ||
        u16(local + 8) !== method || u16(local + 26) !== length ||
        decoder.decode(new Uint8Array(buffer, local + 30, length)) !== name) throw new Error()
    const start = local + 30 + length + u16(local + 28)
    const compressed = u32(pos + 20)
    if (start + compressed > directory) throw new Error()
    parts[name] = unpack(new Uint8Array(buffer, start, compressed), method, u32(pos + 24), u32(pos + 16))
    if (/vbaProject\.bin$/i.test(name)) throw new ImportError('Macro workbooks are unsupported. Export a plain XLSX file.')
    pos += 46 + length + u16(pos + 30) + u16(pos + 32)
  }
  if (!workbook || pos !== end) throw new Error()
  return parts
}

// ExcelJS matches literal element names, not namespace URIs. Some Open XML
// writers prefix SpreadsheetML elements even in the workbook root.
function excelInput(buffer: ArrayBuffer) {
  // Pass only checked bytes to ExcelJS, never the original compressed stream.
  const parts = checkArchive(buffer)
  checkStructure(parts)
  const path = 'xl/workbook.xml'
  if (!/<[\w.-]+:workbook\b/.test(strFromU8(parts[path]))) return zipSync(parts, { level: 0 }).buffer as ArrayBuffer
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


