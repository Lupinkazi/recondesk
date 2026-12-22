import { SettlementReview } from './SettlementReview'
import { useEffect, useRef, useState } from 'react'
import {
  Button,
  Card,
  CardContent,
  Select,
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from '../../../components/ui'
import { display, columnLabel } from '../import/cellDisplay'
import type { ImportedDataset } from '../import/model'
import type { Matching } from './useMatching'
import type { Results } from './engine'
import './matching.css'

type Props = { matching: Matching; bank: ImportedDataset; ledger: ImportedDataset }
const labels = {
  exact: 'Exact Matches',
  pending: 'Needs Review',
  duplicates: 'Duplicate Candidates',
  bankOnly: 'Bank Only',
  ledgerOnly: 'Ledger Only',
  ineligible: 'Ineligible',
  accepted: 'Accepted',
  rejected: 'Rejected',
}
type View = keyof typeof labels
type Item = Results['exact'][number] | Results['duplicates'][number]
function Report({ matching, bank, ledger, result: r }: Props & { result: Results }) {
  const [confirmed, confirm] = useState(false)
  const [note, setNote] = useState('')
  const [view, select] = useState<View>('exact')
  const [page, move] = useState(0)
  const [selected, show] = useState<Item>()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected) panel.current?.focus()
  }, [selected])
  const items = r[view],
    start = 25 * Math.min(page, Math.max(0, Math.ceil(items.length / 25) - 1))
  function index(item: Item, side: 'bank' | 'ledger') {
    return 'b' in item ? (side === 'bank' ? item.b : item.l) : item.side === side ? item.i : undefined
  }
  function detail(item: Item, side: 'bank' | 'ledger') {
    const i = index(item, side)
    if (i === undefined) return null
    const source = r.input[side],
      row = source.rows[i].row,
      file = side === 'bank' ? bank : ledger
    const original = file.rows[source.data.excluded + i]
    return (
      <div>
        <strong>
          {side === 'bank' ? 'Bank' : 'Ledger'} · Row {row.sourceRowNumber}
        </strong>
        <p>{row.description || 'No description'}</p>
        <p>
          {row.transactionDate?.date} · {row.currencyCode} {row.amount?.canonical} · {row.direction}
        </p>
        <p>Reference: {row.reference || 'Missing'}</p>
        <details>
          <summary>Original row</summary>
          {original.cells.map((v, j) => (
            <div key={j}>
              {columnLabel(j)}: {display(v)}
            </div>
          ))}
        </details>
      </div>
    )
  }
  function cell(item: Item, side: 'bank' | 'ledger') {
    const i = index(item, side)
    if (i === undefined) return '—'
    const row = r.input[side].rows[i].row
    return (
      <>
        <strong>Row {row.sourceRowNumber}</strong> · {row.transactionDate?.date}
        <br />
        {row.currencyCode} {row.amount?.canonical} · {row.reference || 'No reference'}
      </>
    )
  }
  function reason(item: Item) {
    if ('b' in item) return item.matchingReasons
    if (view === 'duplicates')
      return 'Repeated date, amount, currency, direction and reference or description. Inspect source rows.'
    if (!item.eligible)
      return item.row.direction === 'zero'
        ? 'Zero amount. Inspect manually.'
        : item.row.issues.map((i) => i.message).join('. ') ||
            'Cannot verify date, amount, currency or direction.'
    return 'No remaining candidate within the selected rules.'
  }
  return (
    <>
      <div className="map-line">
        <h3 className="section-heading">Matching results</h3>
        <p>
          {r.input.bank.rows.length} bank records · {r.input.ledger.rows.length} ledger records
        </p>
      </div>
      <div className="match-views">
        {(Object.keys(labels) as View[]).map((k) => (
          <Button
            key={k}
            aria-pressed={view === k}
            variant={view === k ? 'primary' : 'outline'}
            onClick={() => {
              select(k)
              move(0)
              show(undefined)
            }}
          >
            {labels[k]} ({r[k].length})
          </Button>
        ))}
      </div>
      {items.length > 0 ? (
        <Table aria-label={labels[view]}>
          <TableHeader>
            <TableRow>
              {['Bank', 'Ledger', 'Status', 'Action'].map((s) => (
                <TableHead key={s}>{s}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.slice(start, start + 25).map((item) => (
              <TableRow key={'b' in item ? item.matchId : item.row.id}>
                <TableCell>{cell(item, 'bank')}</TableCell>
                <TableCell>{cell(item, 'ledger')}</TableCell>
                <TableCell>
                  {'b' in item ? (
                    <>
                      {view === 'pending' ? item.confidenceCategory : labels[view]}
                      <br />
                      {item.matchingRule}
                    </>
                  ) : (
                    labels[view]
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    aria-expanded={selected === item}
                    onClick={() => {
                      confirm(false)
                      setNote('')
                      show(selected === item ? undefined : item)
                    }}
                  >
                    View Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p>No records in this view.</p>
      )}
      {items.length > 25 && (
        <div className="map-line">
          <Button
            disabled={!start}
            onClick={() => {
              move(start / 25 - 1)
              show(undefined)
            }}
          >
            Previous
          </Button>
          {start + 1}–{Math.min(start + 25, items.length)} of {items.length}
          <Button
            disabled={start + 25 >= items.length}
            onClick={() => {
              move(start / 25 + 1)
              show(undefined)
            }}
          >
            Next
          </Button>
        </div>
      )}
      {selected && items.some((x) => x === selected) && (
        <div
          tabIndex={-1}
          ref={panel}
          className="match-detail"
          role="region"
          aria-label="Transaction details"
        >
          <h3 className="section-heading">{'b' in selected ? selected.matchingRule : labels[view]}</h3>
          <p>{reason(selected)}</p>
          {'b' in selected && (
            <p>
              Amount, currency and direction equal · Date difference: {selected.dateDifferenceDays}{' '}
              {selected.dateDifferenceDays === 1 ? 'day' : 'days'} · References:{' '}
              {selected.referenceComparison}
            </p>
          )}
          <div className="norm-grid">
            {detail(selected, 'bank')}
            {detail(selected, 'ledger')}
          </div>
          {'b' in selected && view === 'pending' && selected.referenceComparison === 'Conflict' && (
            <label>
              <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
              References conflict. Explain your confirmation before accepting.{' '}
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          {'b' in selected && !matching.session?.snapshot && (
            <div className="map-line">
              {(view === 'pending'
                ? (['accepted', 'rejected'] as const)
                : view === 'accepted' || view === 'rejected'
                  ? (['undo'] as const)
                  : []
              ).map((action) => (
                <Button
                  key={action}
                  disabled={
                    action === 'accepted' &&
                    selected.referenceComparison === 'Conflict' &&
                    (!note.trim() || !confirmed)
                  }
                  variant={action === 'accepted' ? 'primary' : 'outline'}
                  onClick={() => {
                    if (matching.review({ action, pair: selected }, note, confirmed)) {
                      setNote('')
                      show(undefined)
                    }
                  }}
                >
                  {action === 'accepted'
                    ? 'Accept Match'
                    : action === 'rejected'
                      ? 'Reject Candidate'
                      : 'Undo decision'}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
export function MatchingWorkspace(props: Props & { open: () => void }) {
  const m = props.matching,
    c = m.config
  return (
    <section className="matching" aria-label="Transaction matching">
      <Card>
        <CardContent>
          <div className="map-line">
            <h2 className="section-heading">Transaction matching</h2>
            <small>
              Local only · Rules v{c.algorithmVersion} · Revision {c.revision}
            </small>
          </div>
          <div className="norm-grid">
            {(['bank', 'ledger'] as const).map((side) => (
              <div key={side}>
                <strong>
                  {side === 'bank' ? 'Bank' : 'Ledger'} · {props[side].name}
                </strong>
                <p>
                  {m[side]
                    ? m[side].rows.length + ' records · Normalization confirmed'
                    : 'Confirm current normalized data'}
                </p>
              </div>
            ))}
          </div>
          <div className="norm-grid">
            <Select
              label="Date tolerance"
              value={String(c.days)}
              disabled={!!m.progress || !!m.session?.snapshot}
              onChange={(e) => m.update({ days: +e.target.value })}
              options={Array.from({ length: 8 }, (_, d) => ({
                value: String(d),
                label: d ? '±' + d + (d === 1 ? ' day' : ' days') : 'Same date',
              }))}
            />
            <label>
              <input
                type="checkbox"
                checked={c.reference}
                disabled={!!m.progress || !!m.session?.snapshot}
                onChange={(e) => m.update({ reference: e.target.checked })}
              />{' '}
              Exact reference matching
            </label>
            <label>
              <input
                type="checkbox"
                checked={c.automatic}
                disabled={!!m.progress || !!m.session?.snapshot}
                onChange={(e) => m.update({ automatic: e.target.checked })}
              />{' '}
              Automatically accept unique exact matches
            </label>
          </div>
          <p>
            Amount, currency and direction must match. Date differences and reference conflicts always require
            review.
          </p>
          {m.result && <small>Changing rules or running again clears results and review decisions.</small>}
          <div className="map-line">
            {m.progress ? (
              <>
                <span role="status">{m.progress}…</span>
                <Button variant="outline" onClick={m.cancel}>
                  Cancel matching
                </Button>
              </>
            ) : (
              <Button disabled={!!m.session?.snapshot || !m.bank || !m.ledger} onClick={m.run}>
                {m.error ? 'Retry matching' : 'Run Matching'}
              </Button>
            )}
          </div>
          {m.decisionError && <p role="alert">{m.decisionError}</p>}
          {m.error && <p role="alert">{m.error}</p>}
          {m.result && <Button onClick={props.open}>Open review workspace</Button>}
          {m.result && m.session && !m.session.snapshot && <SettlementReview key={m.session.session} result={m.result} />}
          {m.result && <Report {...props} result={m.result} />}
        </CardContent>
      </Card>
    </section>
  )
}
