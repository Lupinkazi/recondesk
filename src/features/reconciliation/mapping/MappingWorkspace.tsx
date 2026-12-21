import { useMemo, useState } from 'react'
import { Alert, Badge, Button, Card, CardContent, Input, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui'
import { columnLabel, display } from '../import/cellDisplay'
import type { ImportedDataset } from '../import/model'
import type { FileSlot } from '../import/useFileImport'
import { firstIndex, headerIssue, rankHeaders, sourceColumns } from './detection'
import { label, type Field } from './fields'
import { activeFields, applySuggestions, assign, assignments, changeMode, configure, confirm, edit, preview, suggest, validate } from './mapping'
import type { ColumnMapping, HeaderConfiguration } from './model'
import type { MappingSlot } from './useColumnMapping'
import '../../../styles/mapping.css'

interface PanelProps {
  data: ImportedDataset
  slot: MappingSlot
}

function HeaderPicker({ data, slot }: PanelProps) {
  const candidates = useMemo(() => rankHeaders(data), [data])
  const [kind, setKind] = useState<HeaderConfiguration['kind']>('header')
  const [number, setNumber] = useState('')
  const config = { kind, sourceRow: Number(number) }
  const issue = headerIssue(data, config)
  const best = candidates[0]
  return (
    <div className="header-picker">
      <Select label="Header configuration" value={kind} options={[
        { value: 'header', label: 'Header present' }, { value: 'none', label: 'No header' },
      ]} onChange={event => {
        setKind(event.target.value === 'none' ? 'none' : 'header')
        setNumber('')
      }} />
      {kind === 'header' && (best ? <>
        <p>Suggested header: <strong>Row {best.sourceRow}</strong>. {best.reason}</p>
        <Select label="Ranked candidates" value={candidates.some(c => String(c.sourceRow) === number) ? number : ''}
          options={[{ value: '', label: 'Choose a candidate or enter a row below' },
            ...candidates.map(c => ({ value: String(c.sourceRow), label: 'Row ' + c.sourceRow + ' — ' + c.reason }))]}
          onChange={event => setNumber(event.target.value)} />
      </> : <p>No likely header detected. Enter a row manually or choose No header.</p>)}
      <Input type="number" min={1} label={kind === 'header' ? 'Header row' : 'First data row'}
        value={number} onChange={event => setNumber(event.target.value)}
        error={number ? issue : undefined}
        helperText={kind === 'header' ? 'Rows up to and including the header stay in the original file but not the mapped preview.' : 'Earlier rows stay in the original file but not the mapped preview.'} />
      <Button disabled={!!issue} onClick={() => slot.setState(configure(slot.state, config, data))}>
        {kind === 'header' ? 'Use header row' : 'Use first data row'}
      </Button>
    </div>
  )
}

function MappingPreview({ data, mapping }: { data: ImportedDataset; mapping: ColumnMapping }) {
  const values = assignments(mapping)
  const rows = preview(data, mapping)
  return (
    <div className="raw-preview">
      <h3 className="card-heading">Mapped preview</h3>
      <Table scrollLabel="Mapped preview">
        <caption>First {rows.length} source rows. Blank cells retain their original positions.</caption>
        <TableHeader><TableRow><TableHead>Row</TableHead>
          {activeFields(mapping.amount.kind).map(field => <TableHead key={field}>{label(field)}
            {!values[field] && <small>Not mapped</small>}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{rows.map(row => <TableRow key={row.sourceRow}>
          <TableHead scope="row">{row.sourceRow}</TableHead>
          {row.cells.map((cell, i) => <TableCell key={i}>{display(cell)}</TableCell>)}
        </TableRow>)}</TableBody>
      </Table>
    </div>
  )
}

function Editor({ data, slot }: PanelProps) {
  const { state, setState } = slot
  const { mapping } = state
  const [changing, setChanging] = useState(false)
  const [report, setReport] = useState('')
  if (!mapping.header) return <HeaderPicker data={data} slot={slot} />
  const columns = sourceColumns(data, mapping.header)
  const suggestions = suggest(columns, state)
  const values = assignments(mapping)
  const fields = activeFields(mapping.amount.kind)
  const result = validate(data, mapping)
  return (
    <>
      <div className="map-line">
        <p>{mapping.header.kind === 'header' ? 'Header row ' + mapping.header.sourceRow : 'No header'} · First data row {data.rows[firstIndex(data, mapping.header)]?.sourceRow}</p>
        <Button variant="ghost" onClick={() => setChanging(!changing)}>Change header</Button>
      </div>
      {changing && <Alert variant="warning">Changing the header clears this file’s column choices.
        <Button variant="outline" onClick={() => { setState(configure(state)); setChanging(false); setReport('') }}>Reset header and mappings</Button>
      </Alert>}
      <div className="map-line">
        <Select label="Amount representation" value={mapping.amount.kind}
          helperText="Switching clears amount-related choices only."
          options={[{ value: 'single', label: 'Single amount' }, { value: 'debit-credit', label: 'Separate debit and credit' }]}
          onChange={event => {
            setState(changeMode(state, event.target.value === 'single' ? 'single' : 'debit-credit'))
            setReport('')
          }} />
        <Button variant="outline" onClick={() => {
          const next = applySuggestions(state, columns)
          const count = Object.values(assignments(next.mapping)).filter(Boolean).length - Object.values(values).filter(Boolean).length
          setState(next)
          setReport(`${count} suggestions applied. ${suggestions.filter(item => item.conflict).length} conflicts skipped. Review choices below.`)
        }}>Apply Suggestions</Button>
      </div>
      <p role="status">{report}</p>
      <p className="small">Each field can be used once. To move a field, select Not mapped on its current column first.</p>
      <div className="column-list">
        {columns.map((column, i) => {
          const item = suggestions[i]
          const field = fields.find(key => values[key] === column.id)
          const letter = columnLabel(column.index)
          return (
            <div className="column-item" key={column.id}>
              <div><strong>{letter} · {column.name}</strong>
                <p className="sample">{column.samples.slice(0, 2).map(value => value.slice(0, 80)).join(' · ') || 'No sample values'}</p>
              </div>
              <Select label={'Standard field · ' + letter} value={field ?? ''}
                options={[{ value: '', label: 'Not mapped' }, ...fields.map(key => ({
                  value: key, label: label(key) + (values[key] && key !== field ? ' (assigned)' : ''),
                  disabled: !!values[key] && key !== field,
                }))]}
                onChange={event => {
                  setState(assign(state, column.id, (event.target.value || undefined) as Field | undefined))
                  setReport('')
                }} />
              <div>
                <Badge variant={field ? 'success' : item.conflict ? 'warning' : item.field ? 'information' : 'neutral'}>
                  {state.manual.includes(column.id) ? 'Manual' : item.accepted ? 'Accepted' : item.field ? label(item.field) : 'No suggestion'}
                </Badge>
                <p className="small">{item.field && item.confidence + '. '}{item.reason}</p>
                {item.conflict && <strong>{item.conflict}</strong>}
              </div>
            </div>
          )
        })}
      </div>
      {result.errors.length > 0 && <Alert variant="error">{result.errors.join(' ')}</Alert>}
      {result.warnings.length > 0 && <Alert variant="warning">{result.warnings.map(warning => warning.message).join(' ')}</Alert>}
      <MappingPreview data={data} mapping={mapping} />
    </>
  )
}

function Summary({ data, slot, open, selected, busy }: PanelProps & { open: () => void; selected: boolean; busy: boolean }) {
  const { mapping, confirmed, needsReview } = slot.state
  const result = validate(data, mapping)
  const candidates = useMemo(() => rankHeaders(data), [data])
  const status = confirmed && result.valid ? 'Confirmed' : needsReview ? 'Needs review'
    : !mapping.header ? (candidates.length ? 'Suggested' : 'Not configured') : result.valid ? 'Complete' : 'Incomplete'
  const values = assignments(mapping)
  return (
    <Card className={selected ? 'selected-map' : ''}>
      <CardContent>
        <div className="map-line">
          <h3 className="card-heading">{data.role === 'bank-statement' ? 'Bank Statement' : 'Accounting Ledger'}</h3>
          <Badge variant={result.valid && !needsReview ? 'success' : 'information'}>{status}</Badge>
        </div>
        <p>Imported · {data.name}</p>
        {mapping.header && <p className="small">
          {mapping.header.kind === 'header' ? 'Header row ' : 'No header · First data row '}{mapping.header.sourceRow}
          {mapping.amount.kind === 'single' ? ' · Single amount' : ' · Separate debit and credit'}
        </p>}
        {mapping.header && <dl>{activeFields(mapping.amount.kind).map(field => {
          const id = values[field]
          return <div key={field}><dt>{label(field)}</dt><dd>{id ? 'Column ' + columnLabel(Number(id.slice(7))) : 'Not mapped'}</dd></div>
        })}</dl>}
        <Button disabled={busy} variant={selected ? 'secondary' : 'outline'} aria-pressed={selected} onClick={open}>
          {busy ? 'Import in progress' : confirmed ? 'Edit mapping' : selected ? 'Close editor' : 'Map columns'}
        </Button>
      </CardContent>
    </Card>
  )
}

interface WorkspaceProps {
  bank: FileSlot
  ledger: FileSlot
  bankMapping: MappingSlot
  ledgerMapping: MappingSlot
}

export default function MappingWorkspace({ bank, ledger, bankMapping, ledgerMapping }: WorkspaceProps) {
  const [active, setActive] = useState('')
  const left = bank.dataset
  const right = ledger.dataset
  if (!left && !right) return null
  const ready = left && right && !bank.busy && !ledger.busy &&
    validate(left, bankMapping.state.mapping).valid && validate(right, ledgerMapping.state.mapping).valid
  const done = ready && bankMapping.state.confirmed && ledgerMapping.state.confirmed
  const slots = [{ data: left, slot: bankMapping, busy: bank.busy }, { data: right, slot: ledgerMapping, busy: ledger.busy }]
  return (
    <section className="mapping" aria-label="Column mapping">
      <h2 className="section-heading">Column mapping</h2>
      <p>Choose a header or first data row for each file. Review suggestions before confirming.</p>
      <div className="map-grid">
        {slots.map(({ data, slot, busy }) => data && <Summary key={data.id} data={data} slot={slot}
          busy={busy} selected={active === data.id} open={() => {
            if (busy) return
            if (slot.state.confirmed) slot.setState(edit(slot.state))
            setActive(active === data.id ? '' : data.id)
          }} />)}
      </div>
      {slots.map(({ data, slot, busy }) => data && active === data.id && !busy &&
        <Card key={data.id}><CardContent>
          <h3 className="card-heading">Map columns · {data.name}</h3>
          <Editor data={data} slot={slot} />
        </CardContent></Card>)}
      {done ? <Alert variant="success">Both mappings confirmed. Your data is ready for the next preparation stage.</Alert>
        : <div className="map-line">
          <p>{ready ? 'Review both mappings before confirming.' : 'Import both files and complete both mappings to confirm.'}</p>
          <Button disabled={!ready} onClick={() => {
            if (!left || !right) return
            const pair = confirm(left, right, bankMapping.state, ledgerMapping.state)
            if (!pair) return
            bankMapping.setState(pair[0])
            ledgerMapping.setState(pair[1])
            setActive('')
          }}>Confirm Mappings</Button>
        </div>}
    </section>
  )
}

