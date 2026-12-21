import { SaxesParser } from 'saxes'
import { dimensions, ImportError, limits } from './limits.ts'

// Aggregate budgets include hidden sheets. Reject the document, never truncate it.
function reject(): never {
  throw new ImportError('Workbook exceeds safe structure limits. Split the workbook or export CSV.')
}

function point(value: string) {
  const match = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/.exec(value)
  if (!match) reject()
  let col = 0
  for (const letter of match[1]) col = col * 26 + letter.charCodeAt(0) - 64
  const row = Number(match[2])
  dimensions(row, col)
  return { row, col }
}

function area(value: string) {
  const [first, last = first, ...extra] = value.split(':')
  if (extra.length) reject()
  const a = point(first), b = point(last)
  return (Math.abs(a.row - b.row) + 1) * (Math.abs(a.col - b.col) + 1)
}

export function checkStructure(parts: Record<string, Uint8Array>) {
  let columnSpans = 0, nodes = 0, cells = 0, rows = 0, strings = 0, ranges = 0, merges = 0, sheets = 0
  for (const [path, bytes] of Object.entries(parts)) {
    if (!/\.(xml|rels)$/i.test(path)) continue
    let depth = 0
    const parser = new SaxesParser()
    parser.on('doctype', reject)
    parser.on('closetag', () => { depth-- })
    parser.on('opentag', ({ name, attributes: a }) => {
      if (++depth > 64 || ++nodes > 4000000) reject()
      const tag = name.slice(name.lastIndexOf(':') + 1)
      if (tag === 'worksheet' && ++sheets > 128) reject()
      if (tag === 'si' && ++strings > 500000) reject()
      if (tag === 'row') {
        if (++rows > 250000 || (a.r && !/^[1-9]\d{0,6}$/.test(a.r))) reject()
        dimensions(Number(a.r || 1), 1)
      }
      if (tag === 'dimension' && a.ref) point(a.ref.split(':').at(-1)!)
      if (tag === 'c' && a.r) point(a.r)
      if (tag === 'c' && ++cells > 1200000) reject()
      if (tag === 'col' && a.max) {
        if (!/^[1-9]\d{0,4}$/.test(a.min) || Number(a.min) > Number(a.max)) reject()
        columnSpans += Number(a.max) - Number(a.min) + 1
        if (columnSpans > 100000) reject()
        if (!/^[1-9]\d{0,4}$/.test(a.max) || Number(a.max) > 16384) reject()
      }
      if (tag === 'mergeCell' || tag === 'hyperlink' || tag === 'dataValidation') {
        if (tag === 'mergeCell' && ++merges > 2048) reject()
        const refs = tag === 'dataValidation' ? a.sqref : a.ref
        if (!refs || refs.length > 65536) reject()
        for (const ref of refs.trim().split(/\s+/)) {
          ranges += area(ref)
          if (ranges > 250000) reject()
        }
      }
    })
    const decoder = new TextDecoder('utf-8', { fatal: true })
    for (let i = 0; i < bytes.length; i += 65536)
      parser.write(decoder.decode(bytes.subarray(i, i + 65536), { stream: true }))
    parser.write(decoder.decode()).close()
  }
  if (!sheets || bytesOverLimit(parts)) reject()
}

function bytesOverLimit(parts: Record<string, Uint8Array>) {
  return Object.values(parts).reduce((sum, part) => sum + part.length, 0) > limits.expanded
}
