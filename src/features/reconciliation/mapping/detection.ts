import { display, columnLabel } from '../import/cellDisplay.ts'
import type { ImportedDataset, ImportedCellValue } from '../import/model.ts'
import { identify, normalize, label } from './fields.ts'
import type { HeaderConfiguration, SourceColumn } from './model.ts'

export const scanLimit = 50
const dateShape = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/
const numericShape = /^[+−-]?[\d.,()\s]+$/
const textLike = (cell: ImportedCellValue) => {
  const text = display(cell).trim()
  return !!text && !numericShape.test(text) && !dateShape.test(text) && !(cell instanceof Date) && /\p{L}/u.test(text)
}

export function rankHeaders(data: ImportedDataset, limit = scanLimit) {
  return data.rows.slice(0, limit).flatMap(({ cells, sourceRow }, index) => {
    const filled = cells.filter(cell => display(cell).trim())
    const words = filled.filter(textLike).map(display)
    const unique = new Set(words.map(normalize)).size
    const matches = [...new Set(words.map(identify).filter(field => field !== undefined))]
    const following = data.rows.slice(index + 1, index + 4)
    const dataBelow = following.some(row => row.cells.some(cell =>
      cell instanceof Date || typeof cell === 'number' || dateShape.test(display(cell)) ||
      (display(cell).trim() && numericShape.test(display(cell)))))
    const ratio = words.length / Math.max(1, filled.length)
    const duplicates = words.length - unique
    const emptyRatio = 1 - filled.length / Math.max(1, data.columnCount)
    // Exact vocabulary dominates; cap width so long narrative rows cannot win by size alone.
    const score = 8 * matches.length + Math.min(5, unique) + 4 * ratio + (dataBelow ? 3 : 0)
      - 2 * duplicates - 3 * emptyRatio
    if (!following.length || !unique || (!matches.length && (!dataBelow || unique < 2 || ratio < 0.8))) return []
    const reason = matches.length ? 'Recognized: ' + matches.map(label).join(', ') : 'Distinct text labels above data-like values'
    return [{ sourceRow, score, reason: reason + (matches.length && dataBelow ? '. Data-like values follow.' : '') }]
  }).sort((a, b) => b.score - a.score || a.sourceRow - b.sourceRow)
}

export function rowIndex(data: ImportedDataset, sourceRow: number) {
  // CSV multiline fields can leave gaps in physical line numbers.
  let low = 0
  let high = data.rows.length - 1
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const current = data.rows[mid].sourceRow
    if (current === sourceRow) return mid
    if (current < sourceRow) low = mid + 1
    else high = mid - 1
  }
  return -1
}

export function headerIssue(data: ImportedDataset, config: HeaderConfiguration) {
  if (!['header', 'none'].includes(config.kind) || !Number.isSafeInteger(config.sourceRow) || config.sourceRow < 1)
    return config.kind === 'none' ? 'Enter an existing first data row number.' : 'Enter a valid header row number.'
  const index = rowIndex(data, config.sourceRow)
  if (index < 0) return config.kind === 'header' ? 'Enter an existing header row number.' : 'Enter an existing first data row number.'
  if (config.kind === 'header') {
    if (!data.rows[index].cells.some(cell => display(cell).trim())) return 'Selected header row is empty. Choose another row.'
    if (!data.rows[index + 1]) return 'No data follows this header. Choose an earlier row.'
  }
}

export function firstIndex(data: ImportedDataset, config: HeaderConfiguration) {
  return rowIndex(data, config.sourceRow) + Number(config.kind === 'header')
}

export function sourceColumns(data: ImportedDataset, config: HeaderConfiguration): SourceColumn[] {
  if (headerIssue(data, config)) return []
  const start = firstIndex(data, config)
  const headings = config.kind === 'header' ? data.rows[start - 1].cells : []
  const sample = data.rows.slice(start, start + 5)
  return Array.from({ length: data.columnCount }, (_, index) => ({
    index, id: 'column-' + index,
    name: display(headings[index]).trim() || 'Column ' + columnLabel(index),
    samples: sample.map(row => display(row.cells[index])).filter(Boolean),
  }))
}

export function possibleDate(column: SourceColumn) {
  return column.samples.length >= 2 && column.samples.every(sample => dateShape.test(sample.trim()))
}

