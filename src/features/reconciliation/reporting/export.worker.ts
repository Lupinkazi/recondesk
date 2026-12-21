import { restoreWorkerMappings } from '../review/service.ts'
import { manifest, summary, filename, validateReport } from './report.ts'
import { csv } from './datasets.ts'

import { receiver } from './transport.ts'
const receive = receiver()
self.onmessage = async ({ data }: MessageEvent<Parameters<typeof receive>[0]>) => {
  let validated = false
  try {
    const job = receive(data)
    if (!job) return
    restoreWorkerMappings(job.s)
    validateReport(job)
    validated = true
    const m = manifest(job)
    const c = job.choice
    const detailed = c === 'Detailed' || c === 'Summary'
    if (detailed) self.postMessage({ progress: 'Calculating exact totals' })
    const sections = detailed ? summary(job.s, m) : []
    self.postMessage({ progress: 'Generating ' + m.exportFormat })
    // Some WebKit workers lack canvas. Send only the validated summary, never the full job.
    if (c === 'Summary' && typeof OffscreenCanvas === 'undefined' &&
        m.sourceFileNames.some((name) => /[^ -~]/.test(name))) {
      self.postMessage({ renderSummary: sections, m, name: filename(m, c), preview: sections.slice(0, 2) })
      return
    }
    const output =
      c === 'Detailed'
        ? await (await import('./workbook.ts')).workbook(job, m, sections)
        : c === 'Summary'
          ? await (await import('./pdf.ts')).pdf(m, sections)
          : csv(job, c, m)
    self.postMessage({ progress: 'Preparing downloadable file' })
    self.postMessage({ ...output, name: filename(m, c), m, preview: sections.slice(0, 2) })
  } catch (e) {
    self.postMessage({
      error: !validated
        ? 'Results changed or audit checks failed. Confirm both sources and rerun matching.'
        : e instanceof Error && e.message.startsWith('Excel cannot')
          ? e.message
          : 'Could not create file. Retry with more free memory or export separate CSV categories.',
    })
  }
}
