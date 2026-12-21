export type FileRole = 'bank-statement' | 'accounting-ledger'
export type ImportStatus = 'idle' | 'validating' | 'parsing' | 'selecting-worksheet' | 'ready' | 'error'
type Scalar = string | number | boolean | Date | null | { error: string }
export type ImportedCellValue = Scalar
  | { formula: string; result?: Scalar; sharedFormula?: string }
  | { richText: string }
  | { text: string; hyperlink: string; tooltip?: string }

export interface RawData {
  rows: { sourceRow: number; cells: ImportedCellValue[] }[]
  rowCount: number
  columnCount: number
  warnings: string[]
  worksheet?: { id: number; name: string }
}

export interface ImportedDataset extends RawData {
  id: string
  role: FileRole
  name: string
  size: number
  extension: 'csv' | 'xlsx'
  mimeType: string
  lastModified: number
  importedAt: number
}

export interface Sheet {
  id: number
  name: string
  issue?: string
}

export const csvDelimiters = { auto: 'Automatic', comma: 'Comma', semicolon: 'Semicolon', tab: 'Tab', pipe: 'Pipe' }
export type CsvDelimiter = keyof typeof csvDelimiters
export type Request = { file: File; role: FileRole; delimiter: CsvDelimiter } | { sheetId: number }
export type Response =
  | { status: 'parsing' }
  | { status: 'selecting-worksheet'; sheets: Sheet[] }
  | { status: 'error'; message: string }
  | { status: 'ready'; dataset: ImportedDataset }
