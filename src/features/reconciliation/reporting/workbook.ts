import ExcelJS from 'exceljs'
import { Zip, ZipDeflate, unzipSync, strFromU8, strToU8 } from 'fflate'
import { categories, categorySizes, type Job, type ReportManifest, type Section } from './report.ts'
import { headers, rows } from './datasets.ts'

export const maxRows = 1048575
export function sheetName(name: string, index: number) {
  return index ? name.slice(0, 24) + ' ' + (index + 1) : name
}
function safe(value: string) {
  if (
    value.length > 32767 ||
    Array.from(value).some((x) => x.charCodeAt(0) < 32 && !['\n', '\t', '\r'].includes(x)) ||
    /[\uFFFE\uFFFF]/u.test(value)
  )
    throw Error('Excel cannot represent a field. Use the corresponding CSV instead.')
  return value
}
type Stream = { data: Iterator<string[]>; size: number; letters: string[] }
// Keep ExcelJS styles, views, filters and relationships. Stream large sheet bodies
// into the package instead of retaining millions of ExcelJS Cell objects.
function fillSheets(buffer: Uint8Array, streams: Map<string, Stream>) {
  const parts: BlobPart[] = []
  const zip = new Zip((err, chunk) => {
    if (err) throw err
    parts.push(new Uint8Array(chunk))
  })
  for (const [path, bytes] of Object.entries(unzipSync(buffer))) {
    const file = new ZipDeflate(path, { level: 1 })
    zip.add(file)
    const stream = streams.get(path)
    if (!stream) {
      file.push(bytes, true)
      continue
    }
    const { letters, data, size } = stream
    const xml = strFromU8(bytes).replace(
      /<dimension ref="[^"]+"\/>/,
      '<dimension ref="A1:' + letters.at(-1) + (size + 1) + '"/>',
    )
    const cut = xml.indexOf('</sheetData>')
    const style = xml.match(/<col [^>]*style="(\d+)"/)?.[1]
    if (cut < 0 || !style) throw Error('Template mismatch')
    let chunk = xml.slice(0, cut)
    for (let i = 2; i <= size + 1; i++) {
      const next = data.next()
      if (next.done) throw Error('Incomplete sheet')
      chunk += '<row r="' + i + '">'
      next.value.forEach((v, j) => {
        const escaped = safe(v)
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;')
          .replaceAll('\r', '&#13;')
        chunk +=
          '<c r="' +
          letters[j] +
          i +
          '" s="' +
          style +
          '" t="inlineStr"><is><t xml:space="preserve">' +
          escaped +
          '</t></is></c>'
      })
      chunk += '</row>'
      if (chunk.length > 262144) {
        file.push(strToU8(chunk))
        chunk = ''
      }
    }
    file.push(strToU8(chunk + xml.slice(cut)), true)
  }
  zip.end()
  return parts
}
export async function workbook(job: Job, m: ReportManifest, sections: Section[]) {
  const book = new ExcelJS.Workbook()
  const streams = new Map<string, Stream>()
  function sheet(
    name: string,
    head: string[],
    data: Iterator<string[]>,
    size: number,
    wide = false,
    streamed = false,
  ) {
    const ws = book.addWorksheet(name, {
      views: [{ state: 'frozen', ySplit: 1 }],
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: '1:1',
      },
    })
    ws.columns = head.map((h, i) => ({
      width: wide
        ? i
          ? 85
          : 38
        : /ID|Reason|Description|note|timestamp|JSON/.test(h)
          ? 42
          : Math.max(19, h.length + 3),
      style: { numFmt: '@' },
    }))
    const header = ws.addRow(head)
    header.height = 24
    header.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF142E49' } }
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.alignment = { vertical: 'middle' }
    })
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: size + 1, column: head.length } }
    if (streamed) {
      streams.set('xl/worksheets/sheet' + ws.id + '.xml', {
        data,
        size,
        letters: head.map((_, i) => ws.getColumn(i + 1).letter),
      })
    } else
      for (let i = 0; i < size; i++) {
        const next = data.next()
        if (next.done) throw Error('Incomplete sheet')
        const row = ws.addRow(next.value.map(safe))
        if (wide) {
          row.alignment = { wrapText: true, vertical: 'top' }
          row.height = 16 * Math.max(1, Math.ceil(next.value[1].length / 65))
          if (!next.value[1] || next.value[0] === 'Report status')
            row.font = { bold: true, color: { argb: 'FF16645E' } }
        }
      }
  }
  const summary = [
    ['Report status', m.reportStatus],
    ...sections.flatMap((section) => [[section.title, ''], ...section.rows]),
  ]
  sheet('Summary', ['ReconDesk', 'Reconciliation Summary'], summary.values(), summary.length, true)
  const r = job.s.result
  const sizes = categorySizes(job.s, m.recordCounts)
  for (const c of categories) {
    const data = rows(job, c)
    for (let offset = 0; offset < sizes[c]; offset += maxRows)
      sheet(
        sheetName(c, offset / maxRows),
        headers(c),
        data,
        Math.min(maxRows, sizes[c] - offset),
        false,
        sizes[c] > 10000,
      )
    // Large sheets consume the shared iterator later, in workbook order.
    if (sizes[c] <= 10000 && !data.next().done) throw Error('Unexpected records')
  }
  const metadata = [
    ...Object.entries(m),
    ['matchingRules', r.input.config],
    ['bankSettings', r.input.bank.data.settings],
    ['ledgerSettings', r.input.ledger.data.settings],
  ].map(([k, v]) => [String(k), typeof v === 'object' ? JSON.stringify(v) : String(v)])
  sheet(
    'Manifest & Methodology',
    ['Field', 'Value (bank then ledger)'],
    metadata.values(),
    metadata.length,
    true,
  )
  const buffer = new Uint8Array(await book.xlsx.writeBuffer())
  const parts = streams.size ? fillSheets(buffer, streams) : [buffer]
  for (const stream of streams.values()) if (!stream.data.next().done) throw Error('Unexpected records')
  return {
    blob: new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    detail: book.worksheets.length + ' sheets',
  }
}
