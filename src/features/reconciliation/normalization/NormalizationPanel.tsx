import { messages } from '../../../app/messages'
import { regions, regionalSettings } from './regions'
import { useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui'
import type { ImportedDataset } from '../import/model'
import { columnLabel, display } from '../import/cellDisplay'
import type { MappingSlot } from '../mapping/useColumnMapping'
import type { NormalizedDataset } from './engine'
import { dates, profiles, currencies, type Settings } from './values'
import './normalization.css'

function NormalizedPreview({ data, result: r }: { data: ImportedDataset; result: NormalizedDataset }) {
  const [page, setPage] = useState(0)
  const [filter, setFilter] = useState('')
  const rows = filter ? r.rows.filter((row) => row.rowStatus === filter) : r.rows
  const split = r.mapping.amount.kind === 'debit-credit'
  const headings = [
    'Source row',
    'Transaction date',
    'Description',
    'Reference',
    ...(split ? ['Debit', 'Credit'] : []),
    'Amount',
    'Direction',
    'Currency',
    'Status',
    'Issues',
    ...(r.mapping.core.valueDate ? ['Value date'] : []),
    ...(r.mapping.core.balance ? ['Balance'] : []),
  ]
  return (
    <>
      <div className="map-line">
        <p>
          {r.excluded} header / metadata · {r.rows.length} data rows ·{' '}
          {Object.entries(r.counts)
            .map(([key, n]) => n + ' ' + key)
            .join(' · ')}
        </p>
        <Select
          label="Show rows"
          value={filter}
          options={['', ...Object.keys(r.counts)].map((value) => ({ value, label: value || 'All rows' }))}
          onChange={(e) => {
            setFilter(e.target.value)
            setPage(0)
          }}
        />
      </div>
      <Table aria-label="Normalized transactions">
        <TableHeader>
          <TableRow>
            {headings.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(page * 25, page * 25 + 25).map((row) => {
            const source = data.rows[r.excluded + r.rows.indexOf(row)]
            return (
              <TableRow key={row.id}>
                <TableHead scope="row">
                  <details>
                    <summary>{row.sourceRowNumber}</summary>
                    {Array.from({ length: data.columnCount }, (_, i) => (
                      <div key={i}>
                        {columnLabel(i)}: {display(source.cells[i])}
                      </div>
                    ))}
                  </details>
                </TableHead>
                {[
                  row.transactionDate?.date,
                  row.description,
                  row.reference,
                  ...(split ? [display(row.sourceDebit), display(row.sourceCredit)] : []),
                  row.amount?.canonical,
                  row.direction,
                  row.currencyCode,
                ].map((v, i) => (
                  <TableCell key={i}>{v || '—'}</TableCell>
                ))}
                <TableCell>
                  <Badge
                    variant={
                      row.rowStatus === 'invalid'
                        ? 'danger'
                        : row.rowStatus === 'ready'
                          ? 'success'
                          : 'warning'
                    }
                  >
                    {row.rowStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  {row.issues.map((i, k) => (
                    <div key={k}>
                      {i.severity} · {i.field}: {i.message}
                    </div>
                  ))}
                </TableCell>
                {r.mapping.core.valueDate && <TableCell>{row.valueDate?.date}</TableCell>}
                {r.mapping.core.balance && <TableCell>{row.balance?.canonical}</TableCell>}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <div className="map-line">
        <small>Expand a row number for original cells. Amount signs stay as imported.</small>
        {rows.length > 25 && (
          <>
            <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            Page {page + 1} of {Math.ceil(rows.length / 25)}
            <Button
              variant="outline"
              disabled={(page + 1) * 25 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </>
        )}
      </div>
    </>
  )
}

import { proposal, type Profile } from './importProfiles'

export function NormalizationPanel({ data, mapping, profile }: { profile?: Profile; data: ImportedDataset; mapping: MappingSlot }) {
  const { settings: s, result: r, update, run, pending, confirm, revision } = mapping.normalization
  const { amount, core } = mapping.state.mapping
  const bank = data.role === 'bank-statement'
  const title = (bank ? 'Bank Statement' : 'Accounting Ledger') + ' normalization'
  const split = amount.kind === 'debit-credit'
  const suggested = profile && proposal(profile, split, !!core.currency)
  const labels = !split && amount.direction
  const text = messages()
  const custom = s.profile === 'Custom'
  const ready =
    s.negative &&
    s.markers &&
    s.calendar &&
    s.format &&
    s.profile &&
    s.convention &&
    (!custom || (s.decimal && s.decimal !== s.group)) &&
    (core.currency || s.accepted) &&
    (!s.fallback || s.accepted)
  const status = pending
    ? 'Processing'
    : !r
      ? revision
        ? 'Configuration required'
        : 'Not started'
      : r.confirmed
        ? 'Confirmed'
        : r.counts.invalid
          ? 'Invalid records present'
          : r.counts['needs-review'] || !r.counts.ready
            ? 'Needs review'
            : 'Ready'
  function select(key: keyof Settings, label: string, values: string[], helperText?: string) {
    return (
      <Select
        label={label}
        value={String(s[key])}
        helperText={helperText}
        options={['', ...values].map((value) => ({ value, label: value || 'Choose…' }))}
        onChange={(e) =>
          update({ [key]: e.target.value, ...(key === 'fallback' ? { accepted: false } : {}) })
        }
      />
    )
  }
  return (
    <section className="normalization" aria-label={title}>
      <Card>
        <CardContent>
          <div className="map-line">
            <h2 className="section-heading">{title}</h2>
            <span role="status">
              <Badge variant={status === 'Confirmed' ? 'success' : 'information'}>{status}</Badge>
            </span>
          </div>
          <p>
            {data.name} · Local processing only · Auto-detection off. Choose how to read 03/04/2026 and 1,234.
          </p>
          {data.extension === 'xlsx' && (
            <Alert>
              Typed Excel dates use UTC components. Numeric cells use imported digits, not display formatting.
              Use text for exact trailing zeros or long identifiers.
            </Alert>
          )}
          {profile && (suggested ?
            <Button variant="outline" onClick={() => update(suggested)}>Apply {profile.name} and review settings</Button>
            : <p role="alert">Profile amount rule conflicts with the confirmed columns. Check the mapping or edit the profile.</p>)}
          <div className="norm-grid">
            <Select label={text.preset} helperText={text.confirm} value=""
              options={[{ value: '', label: text.manual }, ...Object.entries(regions).map(([value, [name, currency, format, profile]]) =>
                ({ value, label: name + ' / ' + currency + ' / ' + format + ' / ' + profile }))]}
              onChange={event => {
                const key = event.target.value as keyof typeof regions
                if (Object.hasOwn(regions,key)) update(regionalSettings(key, !!core.currency))
              }}
            />
            {select('calendar', 'Calendar', ['AD', 'BS'], 'Gregorian (AD) or Bikram Sambat (BS)')}
            {select('format', text.date, dates)}
            {select(
              'profile',
              text.profile,
              [...Object.keys(profiles), 'Custom'],
              'International 1,234.56 · European 1.234,56 · South Asian 1,23,456.78 · Plain 1234.56',
            )}
            {select(
              'convention',
              text.direction,
              split
                ? ['Debit outflow', 'Debit inflow']
                : ['Positive inflow', 'Positive outflow', ...(labels ? ['Direction column'] : [])],
              split
                ? bank
                  ? 'Suggested: Debit outflow / Credit inflow'
                  : 'Check a known payment. If it appears under Debit, choose Debit outflow. If under Credit, choose Debit inflow.'
                : 'Negative uses the opposite flow. Column mode treats unsigned values as magnitudes.',
            )}
            {labels &&
              (['inflow', 'outflow'] as const).map((key) => (
                <Input
                  key={key}
                  label={key + ' labels'}
                  helperText="Comma-separated source labels"
                  value={s[key]}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              ))}
            {select(
              'fallback',
              text.currency,
              currencies,
              core.currency
                ? 'Mapped column ' +
                    columnLabel(Number(core.currency.slice(7))) +
                    ' takes priority. Default fills blanks only.'
                : 'No mapped currency. Select and confirm a default.',
            )}
            {s.fallback && (
              <Checkbox
                label={'Use ' + s.fallback + ' for missing currency'}
                checked={s.accepted}
                onChange={(e) => update({ accepted: e.target.checked })}
              />
            )}
          </div>
          {custom && (
            <div className="norm-grid">
              {select('decimal', 'Decimal separator', ['.', ','])}
              <Select
                label="Grouping separator"
                value={s.group}
                options={['', ',', '.', ' ', "'"].map((value) => ({
                  value,
                  label: value === ' ' ? 'Space' : value || 'None',
                }))}
                onChange={(e) => update({ group: e.target.value })}
                error={s.group === s.decimal ? 'Choose different separators' : undefined}
              />
            </div>
          )}
          <details>
            <summary>Amount options</summary>
            <div className="norm-grid">
              {select('negative', 'Negative notation', ['Both', 'Minus', 'Parentheses'])}
              {select('markers', 'Currency markers', ['Validate', 'Reject'])}
            </div>
          </details>
          {s.calendar === 'BS' && (
            <Alert variant="warning">
              BS month lengths are unverified. BS normalization and cross-calendar comparison unavailable.
            </Alert>
          )}
          <div className="map-line">
            <Button variant="outline" disabled={!ready || !!pending} onClick={() => run(data)}>
              {r ? 'Recalculate' : 'Normalize'}
            </Button>
            {r && (
              <Button disabled={status !== 'Ready'} onClick={confirm}>
                Confirm normalized data
              </Button>
            )}
          </div>
          {r && <NormalizedPreview data={data} result={r} />}
        </CardContent>
      </Card>
    </section>
  )
}
