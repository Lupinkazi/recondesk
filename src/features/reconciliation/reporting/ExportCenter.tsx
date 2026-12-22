import {useContext} from 'react'
import {Preferences} from '../../vault/useVault'
import { sendJob } from './transport'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, CardContent } from '../../../components/ui'
import { current } from '../review/service'
import {
  categories,
  status,
  format,
  type Choice,
  type Job,
  type Sources,
  type ReportManifest,
  type Section,
} from './report'
import './export.css'

type Ready = {
  blob: Blob
  name: string
  m: ReportManifest
  detail: string
  warning?: string
  preview: Section[]
}
export function ExportCenter({ s, bank, ledger }: Sources & Pick<Job, 's'>) {
  const worker = useRef<Worker | null>(null)
  const [progress, setProgress] = useState('')
  const {report}=useContext(Preferences)
  const [choice, select] = useState<Choice>('Summary')
  const [ready, setReady] = useState<Ready>()
  const [error, fail] = useState('')
  const [url, setUrl] = useState('')
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])
  function stop() {
    worker.current?.terminate()
    worker.current = null
    setProgress('')
  }
  function valid() {
    return current(s) && s.revision.bank === bank.id && s.revision.ledger === ledger.id
  }
  function generate(c: Choice) {
    if (worker.current) return
    select(c)
    fail('')
    setReady(undefined)
    setUrl('')
    if (!valid()) {
      fail('Sources changed. Rerun matching.')
      return
    }
    setProgress('Preparing report data')
    const failed = () => {
      stop()
      fail('Export failed. Retry with more free memory or choose a separate CSV category.')
    }
    try {
      const w = new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onerror = failed
      w.onmessageerror = failed
      w.onmessage = async ({ data }) => {
        if (worker.current !== w) return
        if (data.progress) {
          setProgress(data.progress)
          return
        }
        if (data.renderSummary) {
          try {
            const { pdf } = await import('./pdf')
            if (worker.current !== w) return
            Object.assign(data, await pdf(data.m, data.renderSummary))
          } catch {
            if (worker.current === w) failed()
            return
          }
          if (worker.current !== w) return
        }
        stop()
        if (data.error) fail(data.error)
        else if (valid()) {
          setUrl(URL.createObjectURL(data.blob))
          s.reports?.push(data.m)
          setReady(data)
        } else fail('Review changed. Generate a new report.')
      }
      void sendJob(w, { s, choice: c, sources: { bank, ledger } }, () => worker.current === w).catch(() => {
        if (worker.current === w) failed()
      })
    } catch {
      failed()
    }
  }
  const action = (c: Choice, label: string) => (
    <Button
      key={c}
      disabled={!!progress}
      variant={c === report ? 'primary' : 'outline'}
      onClick={() => generate(c)}
    >
      {label}
    </Button>
  )
  const cards = [
    [
      'PDF',
      'Reconciliation Summary',
      'A professional printable reconciliation statement.',
      action('Summary', 'Generate PDF Report'),
    ],
    [
      'XLSX',
      'Detailed Reconciliation Workbook',
      'Complete transaction results, exceptions and audit trail.',
      action('Detailed', 'Generate Excel Workbook'),
    ],
    [
      'CSV',
      'Transaction and Exception Data',
      'Download individual machine-readable reconciliation datasets.',
      [...categories, 'Settlement checks' as const]
        .filter((c) => c !== 'Audit Trail' && c !== 'Exceptions')
        .map((c) => action(c, 'Export ' + (c === 'Ineligible' ? 'Ineligible Records' : c))),
    ],
    [
      'CSV',
      'Reconciliation Audit Trail',
      'Export the complete decision history.',
      action('Audit Trail', 'Export Audit Trail'),
    ],
  ] as const
  return (
    <section className="exports" aria-label="Export Center">
      <div className="rv-line">
        <h2>Export Center</h2>
        <strong className={s.snapshot ? '' : 'rv-warn'}>{status(s)}</strong>
      </div>
      <p>
        Files stay on this device. CSV prefixes risky and numeric text with an apostrophe. Use XLSX for exact
        spreadsheet values.
      </p>
      <div className="export-grid">
        {cards.map(([kind, title, description, buttons]) => (
          <Card key={title}>
            <CardContent>
              <strong>{kind}</strong>
              <h3>{title}</h3>
              <p>{description}</p>
              <div className="rv-line">{buttons}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div role="status">
        {progress && (
          <div className="rv-line">
            <strong>
              Generating · {choice} · {progress}
            </strong>
            <Button variant="outline" onClick={stop}>
              Cancel generation
            </Button>
          </div>
        )}
        {ready && url && <Preview ready={ready} url={url} choice={choice} valid={valid} />}
      </div>
      {error && (
        <div role="alert">
          Failed · {error} <Button onClick={() => generate(choice)}>Retry</Button>
        </div>
      )}
    </section>
  )
}
function Preview({
  ready,
  url,
  choice,
  valid,
}: {
  ready: Ready
  url: string
  choice: Choice
  valid: () => boolean
}) {
  const [message, set] = useState('')
  const { m } = ready
  function download() {
    if (!valid()) {
      set('Review changed. Regenerate before downloading.')
      return
    }
    const link = document.createElement('a')
    link.href = url
    link.download = ready.name
    link.click()
    set('Download initiated')
  }
  return (
    <article>
      <div className="rv-line">
        <h3>
          Ready · {choice} · {ready.detail}
        </h3>
        <Button onClick={download}>Download {format(choice)}</Button>
      </div>
      <p>
        {m.reportStatus} · {m.generatedAt} · {message}
      </p>
      {m.exportFormat !== 'CSV' && (
        <p>
          {m.recordCounts['Bank records']} bank records · {m.recordCounts['Ledger records']} ledger records ·{' '}
          {m.recordCounts['Matched pairs']} matched pairs
        </p>
      )}
      {ready.warning && <p role="alert">{ready.warning}</p>}
      {choice === 'Summary' && <iframe title="PDF preview" src={url + '#page=1&view=FitH'} />}
      {choice === 'Detailed' && (
        <table aria-label="Workbook summary">
          <tbody>
            {ready.preview.flatMap((section) =>
              section.rows.map(([k, v]) => (
                <tr key={k}>
                  <th>{k}</th>
                  <td>{v}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      )}
    </article>
  )
}
