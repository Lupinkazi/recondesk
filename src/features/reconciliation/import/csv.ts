import Papa from 'papaparse'
import { dimensions, ImportError } from './limits.ts'
import type { RawData } from './model.ts'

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

export function parseCsv(buffer: ArrayBuffer): RawData {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new ImportError('Unreadable CSV. Export as UTF-8 CSV and retry.')
  }
  if (!text.trim()) throw new ImportError('Empty CSV. Choose a file containing records.')
  if (text.includes('\0') || text.startsWith('PK\x03\x04')) throw new ImportError('Invalid CSV. Choose a UTF-8 text file.')
  const warnings: string[] = []
  const rows: RawData['rows'] = []
  // Ignore blank lines during dialect sampling only, never in the actual import.
  const sample = Papa.parse<string[]>(text, {
    delimitersToGuess: [',', ';', '\t'], preview: 10, skipEmptyLines: true,
  })
  let delimiter = sample.meta.delimiter
  if (sample.errors.some(e => e.code === 'UndetectableDelimiter')) {
    const candidates = [';', '\t', ','].filter(d => text.includes(d))
    if (candidates.length === 1) delimiter = candidates[0]
    warnings.push('Delimiter uncertain. Check column boundaries in the preview.')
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
        throw new ImportError('Malformed CSV. Check quoted fields and escaped quotes, then retry.')
      }
      const record = text.slice(cursor, meta.cursor)
      validateRecord(record, delimiter, meta.linebreak)
      dimensions(rows.length + 1, data.length)
      if (rows.length && data.length !== rows[0].cells.length) uneven = true
      rows.push({ sourceRow, cells: data })
      columnCount = Math.max(columnCount, data.length)
      sourceRow += record.match(/\r\n|\r|\n/g)?.length ?? 0
      cursor = meta.cursor
    },
  })
  if (uneven) warnings.push('Rows have different lengths. Original field positions are preserved.')
  return { rows, columnCount, rowCount: rows.length, warnings }
}

