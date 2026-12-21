export const limits = {
  csv: 20 * 1024 ** 2,
  xlsx: 10 * 1024 ** 2,
  expanded: 128 * 1024 ** 2,
  rows: 100_000,
  columns: 200,
  preview: 25,
  timeout: 60_000,
}

export class ImportError extends Error {}

export function validate(file: File) {
  const invalidName = Array.from(file.name).some(c => c.charCodeAt(0) < 32 || '/\\'.includes(c))
  if (invalidName || !file.name.split('.').slice(0, -1).join('.').trim()) {
    throw new ImportError('Check the file name. Choose a named file ending in .csv or .xlsx.')
  }
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext !== 'csv' && ext !== 'xlsx') throw new ImportError('Unsupported format. Export a CSV or XLSX file and retry.')
  if (!file.size) throw new ImportError('Empty file. Choose a file containing records.')
  if (file.size > limits[ext]) throw new ImportError(`File too large. Split it into files of at most ${limits[ext] / 1024 ** 2} MiB each.`)
  return ext
}

export function dimensions(rows: number, columns: number) {
  if (rows > limits.rows) throw new ImportError(`Too many rows. Split the source into at most ${limits.rows.toLocaleString('en-US')} rows per file.`)
  if (columns > limits.columns) throw new ImportError(`Too many columns. Export at most ${limits.columns} columns.`)
}

