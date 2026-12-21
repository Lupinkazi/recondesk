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
        <p>You can now import and preview CSV and XLSX files. Matching and reporting are not available yet.</p>
        <Button onClick={() => help.current?.close()}>Close</Button>
      </dialog>
    </Card>
  )
}

export default function DashboardPage() {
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
          <EmptyState icon={<Icon name="inbox" />} title="No reconciliations yet"
            description="Your completed reconciliation sessions will appear here."
            action={<NewLink outline />} />
        </Card>
      </section>
    </>
  )
}

