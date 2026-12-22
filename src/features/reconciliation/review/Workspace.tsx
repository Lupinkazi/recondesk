import { BalanceChecks } from './BalanceChecks'
import {useContext} from 'react'
import {Preferences} from '../../vault/useVault'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../../components/ui'
import type { Matching } from '../matching/useMatching'
import type { ImportedDataset } from '../import/model'
import { columnLabel, display } from '../import/cellDisplay'
import { equivalent, type MatchResult } from '../matching/engine'
import {
  blockers,
  counts,
  current,
  outcomes,
  proposal,
  reasons,
  sides,
  warning,
  type Review,
  type Single,
  type Group,
  type Side,
  type Command,
} from './service'
import './review.css'
import { ExportCenter } from '../reporting/ExportCenter'

type Props = {
  s: Review
  matching: Matching
  bank: ImportedDataset
  ledger: ImportedDataset
  back: () => void
}
type Item = Single | MatchResult | Group
const tabs = [
  'All',
  'Matched',
  'Needs Review',
  'Duplicate Candidates',
  'Bank Only',
  'Ledger Only',
  'Ineligible',
  'Exceptions',
  'Audit trail',
  'Finalization',
  'Export Center',
] as const
type Tab = (typeof tabs)[number]
function status(s: Review, x: Item) {
  if ('members' in x) return s.duplicates.get(x.id)?.status ?? 'Pending duplicate'
  if ('row' in x)
    return (
      (x.eligible ? x.side + ' only' : 'Ineligible') +
      ' · ' +
      (s.acks.get(x.row.id)?.status ?? 'Unacknowledged')
    )
  return x.reviewStatus === 'not-required'
    ? 'Exact'
    : x.reviewStatus === 'pending'
      ? x.confidenceCategory
      : x.reviewStatus
}
function reason(x: Item) {
  if ('members' in x)
    return 'Repeated date, amount, currency, direction and reference (or description when reference is missing). Decisions never remove records or change matches.'
  if ('b' in x) return x.matchingReasons
  return x.eligible
    ? 'No active match or pending candidate.'
    : x.row.direction === 'zero'
      ? 'Zero amount excluded from automation.'
      : x.row.issues.map((i) => i.message).join('; ') || 'Cannot verify date, amount, currency or direction.'
}
function positions(x: Item): [Side, number][] {
  if ('b' in x)
    return [
      ['bank', x.b],
      ['ledger', x.l],
    ]
  if ('members' in x) return x.members.map((i) => [x.side, i])
  return [[x.side, x.i]]
}
function views(s: Review) {
  const r = s.result,
    matched = [...r.exact, ...r.accepted],
    only = [...r.bankOnly, ...r.ledgerOnly, ...r.ineligible]
  return {
    All: [...matched, ...r.pending, ...only],
    Matched: matched,
    'Needs Review': r.pending,
    'Duplicate Candidates': s.groups,
    'Bank Only': r.bankOnly,
    'Ledger Only': r.ledgerOnly,
    Ineligible: r.ineligible,
    Exceptions: [
      ...r.pending,
      ...r.rejected,
      ...only,
      ...s.groups.filter((g) => !s.duplicates.has(g.id) || s.duplicates.get(g.id)?.status === outcomes[2]),
    ],
  }
}
const initial = {
  Search: '',
  Currency: '',
  Direction: '',
  Source: '',
  Rule: '',
  Status: '',
  From: '',
  Through: '',
  Sort: 'Result order',
}
function Grid({ s, items, select }: { s: Review; items: Item[]; select: (x: Item) => void }) {
  const [filters, set] = useState(initial),
    f = useDeferredValue(filters)
  const {size}=useContext(Preferences)
  const [page, move] = useState(0)
  const input = s.result.input
  const choices = useMemo(
    () => ({
      Direction: ['inflow', 'outflow', 'zero', 'unknown'],
      Source: sides,
      Rule: Array.from(new Set(s.result.pairs.map((p) => p.matchingRule))),
      Status: Array.from(new Set(items.map((x) => status(s, x)))),
      Sort: ['Result order', 'Source row', 'Date', 'Description', 'Reference', 'Status'],
    }),
    [s, items],
  )
  const rows = useMemo(() => {
    if (f === initial) return items
    const q = f.Search.toLowerCase()
    const filtered = items.filter(
      (x) =>
        (!f.Status || status(s, x) === f.Status) &&
        (!f.Rule || ('b' in x && x.matchingRule === f.Rule)) &&
        positions(x).some(([side, i]) => {
          const { row, date } = input[side].rows[i]
          return (
            (!f.Source || side === f.Source) &&
            (!f.Currency || row.currencyCode === f.Currency.toUpperCase()) &&
            (!f.Direction || row.direction === f.Direction) &&
            (!f.From || date >= f.From) &&
            (!f.Through || (!!date && date <= f.Through)) &&
            (!q ||
              [row.id, row.description, row.reference, String(row.sourceRowNumber)].some((v) =>
                v?.toLowerCase().includes(q),
              ))
          )
        }),
    )
    if (f.Sort === 'Result order') return filtered
    function value(x: Item) {
      const [side, i] = 'members' in x ? [x.side, x.members[0]] : positions(x)[0],
        { row, date } = input[side].rows[i]
      return f.Sort === 'Date'
        ? date
        : f.Sort === 'Description'
          ? (row.description ?? '')
          : f.Sort === 'Reference'
            ? (row.reference ?? '')
            : f.Sort === 'Status'
              ? status(s, x)
              : row.sourceRowNumber
    }
    return filtered.sort((a, b) => {
      const l = value(a),
        r = value(b)
      return l < r ? -1 : l > r ? 1 : 0
    })
  }, [f, items, input, s])
  const start = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1)) * size
  return (
    <>
      <div className="rv-filter">
        {(Object.keys(initial) as (keyof typeof initial)[]).map((k) => {
          const props = {
            'aria-label': k,
            value: filters[k],
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
              set({ ...filters, [k]: e.target.value })
              move(0)
            },
          }
          return (
            <label key={k}>
              {k}
              {k in choices ? (
                <select {...props}>
                  {k !== 'Sort' && <option value="">All</option>}
                  {choices[k as keyof typeof choices].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <input
                  {...props}
                  type={k === 'From' || k === 'Through' ? 'date' : 'search'}
                  placeholder={k === 'Search' ? 'Reference, description, row or ID' : 'Code'}
                />
              )}
            </label>
          )
        })}
        <Button
          variant="outline"
          onClick={() => {
            set(initial)
            move(0)
          }}
        >
          Reset
        </Button>
      </div>
      <div className="rv-line">
        <span role="status">
          {rows.length ? start + 1 : 0}–{Math.min(start + size, rows.length)} of {rows.length}
        </span>
        <Button variant="outline" disabled={!start} onClick={() => move(start / size - 1)}>
          Previous
        </Button>
        <Button variant="outline" disabled={start + size >= rows.length} onClick={() => move(start / size + 1)}>
          Next
        </Button>
      </div>
      {!rows.length ? (
        <p>No results in this view. Check filters or select another section.</p>
      ) : (
        <div className="rv-scroll" tabIndex={0}>
          <table aria-label="Review results">
            <thead>
              <tr>
                {[
                  'Status / rule',
                  'Source row',
                  'Date',
                  'Description',
                  'Reference',
                  'Amount',
                  'Direction',
                  'Action',
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(start, start + size).map((x) => {
                const pos = positions(x),
                  shown = pos.slice(0, 2)
                return (
                  <tr key={'b' in x ? x.matchId : 'members' in x ? 'group' + x.id : x.row.id}>
                    <td>
                      <strong
                        className={
                          /pending|suggested|ambiguous|unacknowledged/i.test(status(s, x)) ? 'rv-warn' : ''
                        }
                      >
                        {status(s, x)}
                      </strong>
                      <br />
                      {'b' in x ? x.matchingRule : 'members' in x ? pos.length + ' records' : ''}
                    </td>
                    {Array.from({ length: 6 }, (_, j) => (
                      <td key={j}>
                        {shown.map(([side, i]) => {
                          const { row, date } = input[side].rows[i]
                          return (
                            <div key={row.id}>
                              {[
                                side + ' ' + row.sourceRowNumber,
                                date,
                                row.description,
                                row.reference,
                                [row.currencyCode, row.amount?.canonical].join(' ').trim(),
                                row.direction,
                              ][j] || '—'}
                            </div>
                          )
                        })}
                      </td>
                    ))}
                    <td>
                      <Button variant="outline" onClick={() => select(x)}>
                        Inspect
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
function Detail({ props, item: x, close }: { props: Props; item: Item | 'final'; close: () => void }) {
  const { s, matching } = props,
    r = s.result,
    input = r.input
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const [note, setNote] = useState(''),
    [confirmed, confirm] = useState(false),
    [mode, setMode] = useState<Side>(),
    [target, setTarget] = useState(''),
    [offset, move] = useState(0)
  const [ack, setAck] = useState<(typeof reasons)[number]>(reasons[0])
  const locked = !!s.snapshot
  function commit(c: Command) {
    if (matching.review(c, note, confirmed)) close()
  }
  const field = (
    <label>
      Review note
      <textarea maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
    </label>
  )
  const box = (text: string) => (
    <label>
      <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} /> {text}
    </label>
  )
  const error = matching.decisionError && <p role="alert">{matching.decisionError}</p>
  function record(side: Side, i: number) {
    const src = input[side],
      { row, date, ref } = src.rows[i],
      file = props[side]
    return (
      <article key={row.id}>
        <h3>
          {side === 'bank' ? 'Bank statement' : 'Accounting ledger'} · Row {row.sourceRowNumber}
        </h3>
        <p>
          {file.name} · {row.id}
        </p>
        <strong>Normalized · {row.rowStatus}</strong>
        <p>
          {date || 'No date'} · {row.description || 'No description'}
        </p>
        <p>Reference: {row.reference || 'Missing'}</p>
        <p>
          {row.currencyCode} {row.amount?.canonical} · {row.direction}
        </p>
        <p>Comparison reference: {ref || 'Missing'}</p>
        <details>
          <summary>Original source values</summary>
          {file.rows[src.data.excluded + i].cells.map((v, j) => (
            <div key={j}>
              {columnLabel(j)}: {display(v)}
            </div>
          ))}
        </details>
      </article>
    )
  }
  const old = x !== 'final' && 'b' in x ? x : undefined
  const other = mode === 'bank' ? 'ledger' : 'bank'
  const [query, search] = useState('')
  const lookup = useDeferredValue(query.toLowerCase())
  const options = useMemo(() => {
    if (!mode) return []
    const reserved = new Set<number>()
    for (const list of [r.exact, r.accepted])
      for (const match of list) reserved.add(other === 'bank' ? match.b : match.l)
    const found = []
    for (const [i, v] of input[other].rows.entries()) {
      if (reserved.has(i) || (!v.amount && v.row.direction !== 'zero')) continue
      const label = [
        v.row.sourceRowNumber,
        v.date,
        v.row.reference,
        v.row.description,
        v.row.currencyCode,
        v.row.amount?.canonical,
        v.row.direction,
      ].join(' · ')
      if (label.toLowerCase().includes(lookup)) found.push({ label, row: v.row.sourceRowNumber })
      if (found.length === 25) break
    }
    return found
  }, [input, lookup, mode, other, r])
  const index = useMemo(
    () =>
      mode && /^[1-9]\d*$/.test(target)
        ? input[other].rows.findIndex((v) => v.row.sourceRowNumber === Number(target))
        : -1,
    [input, mode, other, target],
  )
  let proposed: MatchResult | undefined
  let problem = ''
  const fixed = x !== 'final' && 'row' in x ? x.i : mode === 'bank' ? old?.b : old?.l
  if (mode && fixed !== undefined && index >= 0) {
    try {
      proposed = proposal(r, mode === 'bank' ? fixed : index, mode === 'bank' ? index : fixed, old)
    } catch {
      const a = input[mode].rows[fixed],
        b = input[other].rows[index]
      const days = Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86400000
      problem = [
        !equivalent(a.row.amount, b.row.amount) && 'Amounts differ or are missing.',
        a.row.currencyCode !== b.row.currencyCode && 'Currencies differ.',
        a.row.direction !== b.row.direction && 'Directions differ.',
        !Number.isFinite(days)
          ? 'Invalid date.'
          : days > input.config.days &&
            'Dates differ by ' + days + ' days; tolerance is ' + input.config.days + '.',
        a.ref && b.ref && a.ref !== b.ref && 'References conflict.',
      ]
        .filter(Boolean)
        .join(' ')
    }
  }
  const p = mode ? proposed : old
  const warn = p ? warning(r, p) : ''
  function choose(side: Side) {
    setMode(side)
    setTarget('')
    confirm(false)
    setNote('')
  }
  function content() {
    if (x === 'final')
      return locked ? (
        <>
          <h2>Reopen reconciliation</h2>
          <p>
            Reopening removes read-only protection and invalidates this snapshot. Decisions and audit history
            remain.
          </p>
          {field}
          <Button disabled={!note.trim()} onClick={() => commit({ action: 'reopen' })}>
            Confirm reopening
          </Button>
        </>
      ) : (
        <>
          <h2>Finalize this session?</h2>
          <p>
            Source files stay unchanged. The audit trail includes manual decisions. Refreshing clears results
            and audit history permanently.
          </p>
          {box('I reviewed the summary and outstanding exceptions.')}
          <Button disabled={!confirmed} onClick={() => commit({ action: 'finalize' })}>
            Confirm finalization
          </Button>
        </>
      )
    const pos = positions(x)
    return (
      <>
        <h2>
          {status(s, x)} · {'b' in x ? x.matchingRule : 'members' in x ? 'Duplicate group' : 'Transaction'}
        </h2>
        <p>{reason(x)}</p>
        {mode && old && (
          <p className="rv-warn">
            Replace bank row {old.bankSourceRowNumber} and ledger row {old.ledgerSourceRowNumber}. The
            original pair stays active until confirmation.
          </p>
        )}
        {mode && (
          <>
            <label>
              Find an unreserved {other} record
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Search by reference, row or description"
              />
            </label>
            <label>
              Counterpart (first 25 results)
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value)
                  confirm(false)
                  setNote('')
                }}
              >
                <option value="">Select a row or enter its number</option>
                {options.map((v) => (
                  <option key={v.row} value={v.row}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {mode && (
          <label>
            New {other} source row number
            <input
              inputMode="numeric"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value)
                confirm(false)
                setNote('')
              }}
            />
          </label>
        )}
        <div className="rv-compare">
          {mode && fixed !== undefined ? (
            <>
              {record(mode, fixed)}
              {index >= 0 && record(other, index)}
            </>
          ) : (
            pos.slice(offset, offset + 20).map(([side, i]) => record(side, i))
          )}
        </div>
        {pos.length > 20 && (
          <div className="rv-line">
            <Button disabled={!offset} onClick={() => move(offset - 20)}>
              Previous members
            </Button>
            {offset + 1}–{Math.min(offset + 20, pos.length)} of {pos.length}
            <Button disabled={offset + 20 >= pos.length} onClick={() => move(offset + 20)}>
              Next members
            </Button>
          </div>
        )}
        {mode && target && !p && (
          <p role="alert">
            {index < 0
              ? 'Source row not found.'
              : 'Cannot pair. ' +
                (problem || 'Check the active match and normalization status of each record.')}
          </p>
        )}
        {p && (
          <p>
            Amount{' '}
            {equivalent(input.bank.rows[p.b].row.amount, input.ledger.rows[p.l].row.amount)
              ? 'equal'
              : 'different'}{' '}
            · Currency and direction equal · Dates {p.dateDifferenceDays}{' '}
            {p.dateDifferenceDays === 1 ? 'day' : 'days'} apart · References: {p.referenceComparison}
          </p>
        )}
        {warn && <strong className="rv-warn">{warn}</strong>}
        {locked ? null : mode ? (
          <>
            {p && (
              <>
                {field}
                {box('Confirm this pairing and any warnings above.')}
                <Button
                  disabled={!confirmed || (!!warn && !note.trim())}
                  onClick={() => commit({ action: 'pair', b: p.b, l: p.l, old })}
                >
                  {old ? 'Confirm reassignment' : 'Create manual match'}
                </Button>
              </>
            )}
          </>
        ) : 'members' in x ? (
          <>
            <p>{s.duplicates.get(x.id)?.note} Confirmation requires a note.</p>
            {field}
            {outcomes.map((status) => (
              <Button
                key={status}
                variant="outline"
                disabled={status === outcomes[0] && !note.trim()}
                onClick={() => commit({ action: 'duplicate', group: x, status })}
              >
                {status}
              </Button>
            ))}
          </>
        ) : 'row' in x ? (
          <>
            {(x.eligible || x.row.direction === 'zero') && (
              <Button onClick={() => choose(x.side)}>Pair manually</Button>
            )}
            <p>
              {s.acks.get(x.row.id)?.note} Acknowledgment leaves this record unmatched. Ineligible records and
              Other require a note.
            </p>
            <label>
              Exception reason
              <select value={ack} onChange={(e) => setAck(e.target.value as typeof ack)}>
                {reasons.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {field}
            <Button onClick={() => commit({ action: 'acknowledge', item: x, status: ack })}>
              Acknowledge exception
            </Button>
          </>
        ) : (
          <>
            {field}
            {x.reviewStatus === 'pending' ? (
              <>
                {warn && box('I confirm the discrepancy and have explained it above.')}
                <Button
                  disabled={!!warn && (!confirmed || !note.trim())}
                  onClick={() => commit({ action: 'accepted', pair: x })}
                >
                  Accept match
                </Button>
                <Button variant="outline" onClick={() => commit({ action: 'rejected', pair: x })}>
                  Reject candidate
                </Button>
              </>
            ) : (
              <>
                {x.reviewStatus !== 'rejected' && (
                  <>
                    {sides.map((side) => (
                      <Button key={side} variant="outline" onClick={() => choose(side)}>
                        Reassign · keep {side}
                      </Button>
                    ))}
                    {box('Release this pair without a replacement.')}
                    <Button disabled={!confirmed} onClick={() => commit({ action: 'unmatch', pair: x })}>
                      Unmatch
                    </Button>
                  </>
                )}
                {['accepted', 'rejected'].includes(x.reviewStatus) && (
                  <Button variant="outline" onClick={() => commit({ action: 'undo', pair: x })}>
                    Undo decision
                  </Button>
                )}
              </>
            )}
          </>
        )}
      </>
    )
  }
  return (
    <dialog ref={ref} aria-label="Review decision" onCancel={close}>
      <div className="rv-body">
        <Button variant="outline" onClick={close}>
          Close
        </Button>
        {content()}
        {error}
      </div>
    </dialog>
  )
}
export function Workspace(props: Props) {
  const { s } = props
  const [auditPage, pageAudit] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  const [tab, set] = useState<Tab>('All'),
    [item, select] = useState<Item | 'final'>()
  const lists = useMemo(() => views(s), [s]),
    summary = useMemo(() => counts(s), [s]),
    issues = useMemo(() => blockers(s), [s])
  if (!current(s) || s.revision.bank !== props.bank.id || s.revision.ledger !== props.ledger.id)
    return <p role="alert">Confirm both datasets and run matching again.</p>
  const state = s.snapshot
    ? 'Finalized · Read only'
    : s.events.some(e => e.action === 'reopen')
      ? 'Reopened'
      : !issues.length
        ? 'Ready to finalize'
        : s.events.some((e) => !e.action.endsWith('-confirmed'))
          ? 'Review in progress'
          : 'Matching complete'
  return (
    <section className="rv">
      <div className="rv-line">
        <h1 ref={heading} tabIndex={-1} className="page-title">
          Reconciliation review
        </h1>
        <strong>{state}</strong>
        {!s.snapshot && (
          <Button variant="outline" onClick={props.back}>
            Back to matching
          </Button>
        )}
      </div>
      <p>Session only. Refresh clears results and audit history. Source files stay unchanged.</p>
      <BalanceChecks key={s.session} s={s} />
      <div className="rv-stats">
        {Object.entries(summary)
          .filter(
            ([k]) =>
              tab === 'Finalization' ||
              !['Rejected pairs', 'Confirmed groups', 'Dismissed groups', 'Acknowledged records'].includes(k),
          )
          .map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v.toLocaleString()}</strong>
            </div>
          ))}
      </div>
      <p>
        Each pair links two records. Pending pairs may share records. Bank Only and Ledger Only exclude
        pending records. Duplicate groups overlap these categories.
      </p>
      <nav aria-label="Review sections">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              set(t)
              pageAudit(0)
            }}
          >
            {t} {t === 'Finalization' || t === 'Export Center' ? '' : t === 'Audit trail' ? s.events.length : lists[t].length}
          </button>
        ))}
      </nav>
      <div className="rv-panel">
        {tab === 'Export Center' ? (
          <ExportCenter key={s.session + ':' + s.revision.version} s={s} bank={props.bank} ledger={props.ledger} />
        ) : tab === 'Finalization' ? (
          <>
            <h2>Finalization summary</h2>
            {issues.map((v) => (
              <p key={String(v)} className="rv-warn">
                {v}
              </p>
            ))}
            {s.snapshot ? (
              <p>
                Finalized {s.snapshot.timestamp} · Audit boundary {s.snapshot.boundary}
              </p>
            ) : (
              <p>Review the counts above. Finalization checks all active matches and locks this session.</p>
            )}
            <Button disabled={!!issues.length} onClick={() => select('final')}>
              {s.snapshot ? 'Reopen reconciliation' : 'Finalize reconciliation'}
            </Button>
          </>
        ) : tab === 'Audit trail' ? (
          <>
            <h2>Audit trail</h2>
            {!s.events.length && <p>No review decisions yet.</p>}
            {s.events.length > 25 && (
              <div className="rv-line">
                <Button disabled={!auditPage} onClick={() => pageAudit(auditPage - 1)}>
                  Newer
                </Button>
                <Button
                  disabled={(auditPage + 1) * 25 >= s.events.length}
                  onClick={() => pageAudit(auditPage + 1)}
                >
                  Older
                </Button>
              </div>
            )}
            {s.events
              .slice(Math.max(0, s.events.length - (auditPage + 1) * 25), s.events.length - auditPage * 25)
              .reverse()
              .map((e) => (
                <details key={e.id}>
                  <summary>
                    {e.sequence} · {e.action} · {e.next} · {e.timestamp}
                  </summary>
                  <pre>{JSON.stringify(e, null, 2)}</pre>
                </details>
              ))}
          </>
        ) : (
          <Grid key={tab} items={lists[tab]} s={s} select={select} />
        )}
      </div>
      {item && <Detail props={props} item={item} close={() => select(undefined)} />}
    </section>
  )
}
