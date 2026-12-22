import { useState } from 'react'
import { Button, Card, CardContent } from '../components/ui'
import { inspectBrowser } from './diagnostics'

export default function HelpPage() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof inspectBrowser>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function check() {
    setBusy(true)
    setReport(undefined)
    setError('')
    try {
      setReport(await inspectBrowser())
    } catch {
      setError('Browser check unavailable. Check storage permissions and try again.')
    } finally {
      setBusy(false)
    }
  }

  const json = JSON.stringify(report, null, 2)
  function download() {
    try {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      link.download = 'recondesk-diagnostics.json'
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      link.click()
    } catch {
      setError('Download unavailable. Copy the preview instead.')
    }
  }

  return <>
    <h1 className="page-title">Help and Documentation</h1>
    <Card><CardContent>
      <h2 className="card-heading">Start a reconciliation</h2>
      <p>Import trusted files, confirm each column and check the currency and direction before matching.
        Review exceptions and save an encrypted backup before changing browsers.</p>
      <div className="actions">
        <a href="/guide/docs/" target="_blank" rel="noreferrer">Read the guide</a>
        <a href="/guide/support/" target="_blank" rel="noreferrer">Get support</a>
      </div>
    </CardContent></Card>
    <Card><CardContent>
      <h2 className="card-heading">Browser diagnostics</h2>
      <p>Check browser features and cached matching files without opening your vault.
        Nothing is sent. Never share statements, passphrases or licence tokens.</p>
      <div className="actions"><Button disabled={busy} onClick={check}>Check this browser</Button></div>
      <p role="status">{error || (busy ? 'Checking…' : report && 'Matching assets: ' + report.matchingAssets)}</p>
      {report && <>
        <p>{report.matchingAssets === 'present'
          ? 'Files are listed in the cache. This cannot guarantee offline operation.'
          : 'Stay online for matching. Files may be missing or the cache could not be checked.'}</p>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{json}</pre>
        <Button variant="ghost" onClick={download}>Download diagnostics</Button>
      </>}
    </CardContent></Card>
  </>
}
