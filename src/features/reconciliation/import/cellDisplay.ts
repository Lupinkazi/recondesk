import type { ImportedCellValue } from './model'

export function columnLabel(index: number): string {
  return (index >= 26 ? columnLabel(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + index % 26)
}

export function display(value: ImportedCellValue | undefined): string {
  if (value == null) return ''
  if (typeof value !== 'object') return String(value)
  if (value instanceof Date) return value.toISOString()
  if ('formula' in value) return `=${value.formula}\nCached: ${value.result == null ? 'Unavailable' : display(value.result)}`
  if ('error' in value) return `Error: ${value.error}`
  if ('hyperlink' in value) return `${value.text}\nTarget: ${value.hyperlink}`
  return value.richText
}


