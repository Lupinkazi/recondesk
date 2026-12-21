import { useRef, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Alert, Badge, Button, Card, CardContent, Select } from '../../../components/ui'
import type { FileSlot } from './useFileImport'
import { limits } from './limits'
import { csvDelimiters, type CsvDelimiter } from './model'

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  return bytes < 1024 ** 2 ? (bytes / 1024).toFixed(1) + ' KiB' : (bytes / 1024 ** 2).toFixed(2) + ' MiB'
}

import { ProfileEditor } from './ProfileEditor'

export function FileImportCard({ slot }: { slot: FileSlot }) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const { dataset, status, busy, role } = slot
  const bank = role === 'bank-statement'
  const title = bank ? 'Bank Statement' : 'Accounting Ledger'
  return (
    <Card className="import-card">
      <CardContent>
        <section aria-label={title} className={dragging ? 'dragging' : ''}
          onDragOver={event => {
            event.preventDefault()
            if (!busy) setDragging(true)
          }}
          onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
          }}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            if (!busy) slot.start(event.dataTransfer.files)
          }}>
          <div className="slot-title">
            <span className="step-icon"><Icon name={bank ? 'reports' : 'files'} /></span>
            <h2 className="section-heading">{title}</h2>
          </div>
          <p>{bank ? 'Import the statement provided by your bank.' : 'Import your accounting or bookkeeping records.'}</p>
          <ProfileEditor slot={slot} />
          {!slot.profile && <details>
            <summary>CSV options</summary>
            <Select label="Delimiter for next CSV" value={slot.delimiter} disabled={busy}
              options={Object.entries(csvDelimiters).map(([value, label]) => ({ value, label }))}
              onChange={event => slot.setDelimiter(event.target.value as CsvDelimiter)} />
          </details>}
          <input hidden type="file" accept=".csv,.xlsx" aria-label={title}
            ref={input} onChange={event => {
              if (event.target.files) slot.start(event.target.files)
              event.target.value = ''
            }} />
          {busy ? <div className="pending-file">
            <p role="status">{status === 'validating' ? 'Validating' : status === 'parsing' ? 'Parsing' : 'Choose a worksheet for'} {slot.pendingName}</p>
            {status === 'selecting-worksheet' && slot.sheets && <Select label="Worksheet" defaultValue=""
              options={[{ value: '', label: 'Select a worksheet', disabled: true }, ...slot.sheets.map(sheet => ({
                value: String(sheet.id), disabled: !!sheet.issue, label: sheet.name + (sheet.issue ? ' — ' + sheet.issue : ''),
              }))]} onChange={event => slot.select(Number(event.target.value))} />}
            <Button variant="outline" onClick={slot.cancel}>Cancel</Button>
          </div> : !dataset && <Button variant="outline" className="drop-zone" onClick={() => input.current?.click()}>
            <Icon name="upload" />
            <span>Drop a file here or <strong>browse</strong></span>
            <small>CSV up to {limits.csv / 1024 ** 2} MiB · XLSX up to {limits.xlsx / 1024 ** 2} MiB</small>
          </Button>}
          {slot.message && <Alert variant="error">{slot.message}{dataset && ' Previous file retained.'}</Alert>}
          {dataset && <div className="file-summary">
            <Badge variant="success">Imported</Badge>
            <h3 className="card-heading">{dataset.name}</h3>
            <p>{dataset.extension.toUpperCase()} · {formatSize(dataset.size)} · {dataset.rowCount.toLocaleString()} rows · {dataset.columnCount} columns</p>
            {dataset.worksheet && <p>Worksheet: {dataset.worksheet.name}</p>}
            {!!dataset.warnings.length && <details>
              <summary><Badge variant="warning">Warnings: {dataset.warnings.length}</Badge></summary>
              {dataset.warnings.map(warning => <p key={warning}>{warning}</p>)}
            </details>}
            {!busy && <div className="actions">
              <Button variant="outline" onClick={() => input.current?.click()}>Replace</Button>
              <Button variant="ghost" onClick={slot.remove}>Remove</Button>
            </div>}
          </div>}
        </section>
      </CardContent>
    </Card>
  )
}
