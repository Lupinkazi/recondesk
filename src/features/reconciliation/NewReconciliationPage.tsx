import { useState } from 'react'
import { Workspace } from './review/Workspace'
import { MatchingWorkspace } from './matching/MatchingWorkspace'
import type { Matching } from './matching/useMatching'
import { NormalizationPanel } from './normalization/NormalizationPanel'
import MappingWorkspace from './mapping/MappingWorkspace'
import type { MappingSlot } from './mapping/useColumnMapping'
import { pages } from '../../app/navigation'
import { Icon } from '../../components/Icon'
import { Alert } from '../../components/ui'
import { FileImportCard } from './import/FileImportCard'
import { FilePreview } from './import/FilePreview'
import type { FileSlot } from './import/useFileImport'
import '../../styles/import.css'

interface Slots {
  bank: FileSlot
  ledger: FileSlot
}

function progress({ bank, ledger }: Slots) {
  if (bank.busy || ledger.busy) return 'Import in progress.'
  if (bank.status === 'error' || ledger.status === 'error') return 'Import error. Check the affected file.'
  if (bank.dataset && ledger.dataset) return 'Both files are ready for the next step.'
  if (bank.dataset) return 'Bank statement imported.'
  if (ledger.dataset) return 'Accounting ledger imported.'
  return 'No files imported.'
}

export default function NewReconciliationPage({
  bank,
  ledger,
  bankMapping,
  ledgerMapping,
  matching,
}: Slots & { matching: Matching; bankMapping: MappingSlot; ledgerMapping: MappingSlot }) {
  const [opened, open] = useState('')
  if (
    bank.dataset &&
    ledger.dataset &&
    matching.session &&
    (opened === matching.session.session || matching.session.snapshot)
  )
    return (
      <Workspace
        key={opened}
        s={matching.session}
        matching={matching}
        bank={bank.dataset}
        ledger={ledger.dataset}
        back={() => open('')}
      />
    )
  return (
    <div className="imports">
      <h1 className="page-title">New Reconciliation</h1>
      <p>Start by preparing the financial files you want to compare.</p>
      <div className="import-grid">
        <FileImportCard slot={bank} />
        <FileImportCard slot={ledger} />
      </div>
      <div className="import-status">
        <p role="status">{progress({ bank, ledger })}</p>
        <span>
          <Icon name="shield" />
          Files processed locally in this browser.
        </span>
      </div>
      {(bank.dataset || ledger.dataset) && (
        <Alert>
          Your files are currently held in this browser session. Refreshing or closing this page will clear
          the imported data.
        </Alert>
      )}
      <MappingWorkspace bank={bank} ledger={ledger} bankMapping={bankMapping} ledgerMapping={ledgerMapping} />
      {bank.dataset && bankMapping.state.confirmed && (
        <NormalizationPanel profile={bank.profile} data={bank.dataset} mapping={bankMapping} />
      )}
      {ledger.dataset && ledgerMapping.state.confirmed && (
        <NormalizationPanel profile={ledger.profile} data={ledger.dataset} mapping={ledgerMapping} />
      )}
      {bank.dataset && ledger.dataset && (
        <MatchingWorkspace
          open={() => {
            open(matching.session!.session)
            window.scrollTo(0, 0)
            document.querySelector('main')?.scrollTo(0, 0)
          }}
          matching={matching}
          bank={bank.dataset}
          ledger={ledger.dataset}
        />
      )}
      {bank.dataset && <FilePreview dataset={bank.dataset} />}
      {ledger.dataset && <FilePreview dataset={ledger.dataset} />}
      <a href={pages.overview.href} className="rd-button rd-outline">
        <Icon name="back" />
        Back to Overview
      </a>
    </div>
  )
}
