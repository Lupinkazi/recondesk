import { jsPDF } from 'jspdf'
import fontURL from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2?url'
import type { ReportManifest, Section } from './report.ts'

export async function pdf(m: ReportManifest, sections: Section[]) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  doc.setProperties({
    title: 'ReconDesk | Reconciliation Summary',
    subject: m.reportStatus + ' / ' + m.reportId,
  })
  const draft = !m.finalizationSnapshotId
  const navy = '#152F49',
    teal = '#12665F',
    amber = '#96470B'
  let y = 0,
    warning = ''
  const unsupported = 'PDF cannot display this text. See the XLSX manifest for the original.'
  let registered: FontFace | undefined
  let ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null
  if (m.sourceFileNames.some((x) => /[^ -~]/.test(x))) {
    try {
      const face = await new FontFace('Nepali', 'url("' + fontURL + '")').load()
      if (typeof document === 'undefined') {
        ;(self as unknown as { fonts: FontFaceSet }).fonts.add(face)
        ctx = new OffscreenCanvas(1000, 72).getContext('2d')
      } else {
        document.fonts.add(face)
        const canvas = document.createElement('canvas')
        canvas.width = 1000
        canvas.height = 72
        ctx = canvas.getContext('2d')
        registered = face
      }
      if (ctx) ctx.font = '28px Nepali, sans-serif'
    } catch {
      ctx = null
    }
  }
  function page() {
    if (y) doc.addPage()
    doc.setFillColor(navy).rect(0, 0, 596, 86, 'F')
    doc.setTextColor('#FFFFFF').setFont('helvetica', 'bold').setFontSize(12).text('ReconDesk', 40, 30)
    doc.setFontSize(21).text('Reconciliation Summary', 40, 61)
    doc.setFontSize(10).text(m.reportStatus, 554, 30, { align: 'right' })
    y = 106
  }
  function heading(title: string) {
    doc.setFillColor('#E4F2F0').rect(40, y, 515, 24, 'F')
    doc
      .setFontSize(10)
      .setFont('helvetica', 'bold')
      .setTextColor(teal)
      .text(title, 49, y + 16)
    doc.setFontSize(8).text('DETAIL', 240, y + 16)
    y += 24
  }
  page()
  for (const section of sections) {
    if (y > 705) page()
    heading(section.title)
    for (const [index, [label, raw]] of section.rows.entries()) {
      doc.setFont('helvetica', 'normal').setFontSize(10)
      let value = raw
      const raster = /[^ -~—]/u.test(raw)
      const images: string[] = []
      if (raster) {
        if (
          ctx &&
          Array.from(raw).every(
            (c) => /^[ -~]$/.test(c) || (c.charCodeAt(0) >= 2304 && c.charCodeAt(0) <= 2431),
          )
        ) {
          let line = ''
          const paint = () => {
            images.push(line)
            line = ''
          }
          for (const { segment } of new Intl.Segmenter('ne', { granularity: 'grapheme' }).segment(raw)) {
            if (ctx.measureText(line + segment).width > 980) paint()
            line += segment
          }
          paint()
        } else {
          value = unsupported
          warning = unsupported
        }
      }
      const lines: string[] = images.length ? images : doc.splitTextToSize(value, 302)
      const labels: string[] = doc.splitTextToSize(label, 178)
      const height = Math.max(lines.length * (images.length ? 23 : 13), labels.length * 13) + 10
      if (y + height > 774) {
        page()
        heading(section.title + ' / continued')
      }
      if (index % 2) doc.setFillColor('#F3F6F9').rect(40, y, 515, height, 'F')
      doc
        .setTextColor(navy)
        .setFont('helvetica', 'normal')
        .setFontSize(10)
        .text(labels, 49, y + 15)
      if (images.length && ctx) {
        for (const [i, line] of images.entries()) {
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, 1000, 72)
          ctx.fillStyle = navy
          ctx.fillText(line, 2, 46)
          doc.addImage(ctx.getImageData(0, 0, 1000, 72), 'RGBA', 240, y + 4 + i * 23, 310, 22)
        }
      } else doc.setTextColor(value === unsupported ? amber : navy).text(lines, 240, y + 15)
      y += height
    }
    y += 14
  }
  if (registered) document.fonts.delete(registered)
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    if (draft) {
      doc.saveGraphicsState().setGState(doc.GState({ opacity: 0.1 }))
      doc
        .setTextColor(navy)
        .setFont('helvetica', 'bold')
        .setFontSize(60)
        .text('DRAFT', 205, 490, { angle: 43 })
      doc.restoreGraphicsState().setFont('helvetica', 'normal')
    }
    doc.setDrawColor('#D3DFE6').line(40, 785, 555, 785)
    doc
      .setFontSize(9)
      .setTextColor(draft ? amber : teal)
      .text(m.reportStatus, 40, 801)
    doc.setTextColor(navy).text('Generated locally in your browser. No financial data uploaded.', 40, 816)
    doc
      .text(m.generatedAt, 555, 801, { align: 'right' })
      .text('Page ' + i + ' of ' + pages, 555, 816, { align: 'right' })
  }
  return { blob: doc.output('blob'), detail: pages + ' pages', warning }
}
