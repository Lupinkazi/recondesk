import type { Review } from '../reconciliation/review/service'
import type { Vault } from '../vault/useVault'
import { histories } from '../vault/history'
import { useLicence } from '../../licensing/client'
import { useRef } from 'react'
import { pages } from '../../app/navigation'
import { Icon } from '../../components/Icon'
import { Button, Card, CardContent, EmptyState } from '../../components/ui'

const steps = [
  ['upload', 'Import Your Files', 'Import your bank statement and accounting ledger.'],
  ['match', 'Match Transactions', 'Compare records and identify matching transactions.'],
  ['review', 'Review and Export', 'Review discrepancies and prepare a professional report.'],
] as const

function NewLink({ outline = false }: { outline?: boolean }) {
  return (
    <a className={`rd-button ${outline ? 'rd-outline' : 'rd-primary'}`} href={pages.new.href}>
      <Icon name="plus" />New Reconciliation
    </a>
  )
}

function WelcomeSection() {
  const help = useRef<HTMLDialogElement>(null)
  return (
    <Card className="greeting">
      <CardContent>
        <h1 className="page-title">Welcome to ReconDesk</h1>
        <p>Your workspace for accurate, straightforward financial reconciliation.</p>
        <div className="actions">
          <NewLink />
          <Button variant="outline" aria-haspopup="dialog" onClick={(event) => {
              // WebKit does not focus tapped buttons. Give the dialog a return target.
              event.currentTarget.focus()
              help.current?.showModal()
            }}>
            <Icon name="help" />How it works
          </Button>
        </div>
      </CardContent>
      <img src="/comparison.svg" alt="" />
      <dialog className="guide" aria-labelledby="guide-title" ref={help}>
        <h2 id="guide-title" className="section-heading">How it works</h2>
        <p>Choose a bank statement and an accounting ledger for the same account and date range.</p>
        <p>ReconDesk will compare the two lists. You’ll review unmatched entries and differences before exporting a report.</p>
        <p>Confirm the mapping, dates, currency and signs. Run matching, investigate exceptions and export PDF, Excel or CSV. Save an encrypted revision before leaving.</p>
        <Button onClick={() => help.current?.close()}>Close</Button>
      </dialog>
    </Card>
  )
}

export default function DashboardPage({ v, session }: { v: Vault; session?: Review }) {
  const { current } = useLicence()
  const data = v.data
  const reports = session && data?.archives?.some(a => a.session === session.session)
    ? session.reports?.slice(-5).reverse() ?? [] : []
  const latest = histories(data?.archives ?? []).map(rows => rows.at(-1)!)
  const outstanding = latest.reduce((sum,a)=>sum+a.outstanding,0)
  const finalized = latest.filter(a=>a.status==='FINALIZED').length
  return (
    <>
      <WelcomeSection />
      <section aria-labelledby="quick">
        <h2 id="quick" className="section-heading">Quick Start</h2>
        <Card>
          <ol className="quick-steps">
            {steps.map(([icon, title, description], index) => (
              <li key={icon}>
                <div className="step-icon"><Icon name={icon} /></div>
                <div>
                  <h3 className="card-heading">{index + 1}. {title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </section>
      <section aria-labelledby="recent">
        <h2 id="recent" className="section-heading">Recent Activity</h2>
        <Card className="activity">
          <CardContent>
            {v.active && <p><a href={pages.new.href}>Return to the active workspace</a>. Changes stay temporary until you save a revision.</p>}
            {!data ? <EmptyState icon={<Icon name="shield" />} title={v.exists ? 'Vault locked' : 'Local workspace'}
              description="Create or unlock a vault to see saved work. Locking it does not hide an active session." /> :
            <>
              <p>{data.clients.filter(c=>!c.archived).length} active clients · {data.templates.length} templates · {latest.length} saved reconciliations · {finalized} finalized</p>
              <p>{latest.reduce((sum,a)=>sum+a.pairs,0)} matched pairs · <a href={pages.queue.href}>{outstanding} outstanding items</a> across latest revisions</p>
              {!latest.length && <p>No saved reconciliations yet. Complete matching, then save a revision.</p>}
              {latest.slice(0,5).map(a=><p key={a.id}><strong>{a.name}</strong> · {data.clients.find(c=>c.id===a.client)?.name ?? 'Unassigned'} · {a.status} · Revision {a.revision} · {new Date(a.saved).toLocaleString()} · {a.pairs} pairs · {a.outstanding} outstanding</p>)}
              <p><a href={pages.history.href}>Open saved work</a> · <a href={pages.backup.href}>Back up and verify</a></p>
              <p>Backup: {v.download}. A download does not verify restoration.</p>
              {reports.length > 0 && <section aria-label="Recent reports">
                <h3 className="card-heading">Generated in the open reconciliation</h3>
                {reports.map(report=><p key={report.reportId}>{report.exportFormat} / {report.reportStatus} / {new Date(report.generatedAt).toLocaleString()}</p>)}
              </section>}
              <p>Encrypted archive chunks: {(data.archives ?? []).reduce((sum,a)=>sum+a.bytes,0).toLocaleString()} bytes. Verify a separate backup before clearing browser data.</p>
            </>}
            <p><a href={pages.license.href}>Licence status</a>: {current ? current.state : 'No verified grant loaded'}</p>
          </CardContent>
        </Card>
      </section>
    </>
  )
}

