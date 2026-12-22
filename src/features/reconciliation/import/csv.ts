import Papa from 'papaparse'
import { dimensions, ImportError } from './limits.ts'
import type { CsvDelimiter, RawData } from './model.ts'

// Papa tolerates stray quotes in unquoted fields and mixed record separators.
// Reject ambiguous records rather than allowing two source rows to collapse.
function validateRecord(record: string, delimiter: string, newline: string) {
  const body = record.endsWith(newline) ? record.slice(0, -newline.length) : record
  let quoted = false
  for (let i = 0; i < body.length; i++) {
    const char = body[i]
    if (char === '"') {
      if (quoted && body[i + 1] === '"') {
        i++
        continue
      }
      if (quoted ? i + 1 < body.length && body[i + 1] !== delimiter : i > 0 && body[i - 1] !== delimiter) {
        throw new ImportError('Malformed CSV. Check quoted fields and escaped quotes, then retry.')
      }
      quoted = !quoted
    } else if (!quoted && (char === '\r' || char === '\n')) {
      throw new ImportError('Mixed CSV line endings. Export with consistent line endings and retry.')
    }
  }
  if (quoted) throw new ImportError('Malformed CSV. Close all quoted fields and retry.')
}

const separators = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' } as const

export function parseCsv(buffer: ArrayBuffer, choice: CsvDelimiter = 'auto'): RawData {
  if (choice !== 'auto' && !Object.hasOwn(separators, choice)) throw new ImportError('Invalid CSV delimiter.')
  const bytes = new Uint8Array(buffer)
  // Never guess a legacy code page or UTF-16 byte order from financial content.
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  let text: string
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(buffer)
  } catch {
    throw new ImportError('Unreadable CSV. Export as UTF-8 CSV and retry.')
  }
  if (!text.trim()) throw new ImportError('Empty CSV. Choose a file containing records.')
  if (text.includes('\0') || text.startsWith('PK\x03\x04')) throw new ImportError('Invalid CSV. Choose a UTF-8 text file.')
  const warnings: string[] = []
  const rows: RawData['rows'] = []
  // Ignore blank lines during dialect sampling only, never in the actual import.
  let delimiter: string
  if (choice !== 'auto') delimiter = separators[choice]
  else {
    const sample = Papa.parse<string[]>(text, {
      delimitersToGuess: [',', ';', '\t'], preview: 10, skipEmptyLines: true,
    })
    delimiter = sample.meta.delimiter
    if (sample.errors.some(e => e.code === 'UndetectableDelimiter')) {
      const candidates = [';', '\t', ','].filter(d => text.includes(d))
      if (candidates.length === 1) delimiter = candidates[0]
      warnings.push('Delimiter uncertain. Check column boundaries in the preview.')
    }
  }
  let columnCount = 0
  let cursor = 0
  let sourceRow = 1
  let uneven = false
  Papa.parse<string[]>(text, {
    delimiter, header: false, dynamicTyping: false, skipEmptyLines: false,
    step({ data, errors, meta }) {
      // Papa emits a synthetic final field after a trailing record terminator.
      if (cursor === text.length) return
      if (errors.length) {
        throw new ImportError('Malformed CSV. Check quoted fields and escaped quotes at line ' + sourceRow + '.')
      }
      const record = text.slice(cursor, meta.cursor)
      try {
        validateRecord(record, delimiter, meta.linebreak)
      } catch (error) {
        if (error instanceof ImportError) throw new ImportError(error.message + ' Record starts at line ' + sourceRow + '.')
        throw error
      }
      dimensions(rows.length + 1, data.length)
      if (rows.length && data.length !== rows[0].cells.length) uneven = true
      rows.push({ sourceRow, cells: data })
      columnCount = Math.max(columnCount, data.length)
      sourceRow += record.match(/\r\n|\r|\n/g)?.length ?? 0
      cursor = meta.cursor
    },
  })
  if (uneven) warnings.push('Rows have different lengths. Original field positions are preserved.')
  if (choice !== 'auto' && columnCount === 1) warnings.push('One column found. Verify the selected delimiter.')
  if (choice !== 'auto' || encoding !== 'utf-8') {
    warnings.push('Check preview: ' + encoding.toUpperCase() + ', ' + choice + ' delimiter.')
  }
  return { rows, columnCount, rowCount: rows.length, warnings }
}

