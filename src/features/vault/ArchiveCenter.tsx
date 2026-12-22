import { histories, emptyFilters } from './history'
import type { Page } from '../../app/navigation'
import { useState } from 'react'
import type { Vault } from './useVault'
import { saveArchive, manage, readArchive, assertCurrent, type Capture } from './archive'
import { backup, inspect } from './backup'
import { json } from './codec'
import type { Revision } from './storage'

const size = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KiB' : (n / 1048576).toFixed(2) + ' MiB'
const date = (n: number) => new Date(n).toLocaleString()
type Preview = Awaited<ReturnType<Awaited<ReturnType<typeof inspect>>['verify']>>
function Restore({ v }: { v: Vault }) {
  const [file, set] = useState<File>(),
    [preview, show] = useState<Preview>(),
    [message, say] = useState(''),
    [busy, wait] = useState(false)
  const [ready, accept] = useState(false)
  const [expanded, toggle] = useState(false)
  return (
    <details
      onToggle={(e) => {
        toggle(e.currentTarget.open)
        if (!e.currentTarget.open) {
          show(undefined)
          set(undefined)
          say('')
          accept(false)
        }
      }}
    >
      <summary>Restore Center</summary>
      {expanded && (
        <>
          {v.exists ? (
            <p>
              A vault already exists. Back it up, then explicitly remove it in Vault Settings before
              restoring. No merge or overwrite.
            </p>
          ) : (
            <fieldset disabled={busy}>
              <p>Restore into an empty browser only. Use the passphrase from backup creation.</p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!file || !ready) return
                  const pass = e.currentTarget.elements.namedItem('password') as HTMLInputElement
                  const value = pass.value
                  pass.value = ''
                  wait(true)
                  show(undefined)
                  try {
                    const result = await (await inspect(file)).verify(value, say)
                    show(result)
                    say('Verified')
                  } catch {
                    say('Verification failed. Check passphrase, format, integrity and empty vault status.')
                  } finally {
                    wait(false)
                  }
                }}
              >
                <label>
                  Encrypted backup
                  <input
                    type="file"
                    accept=".recondesk-backup"
                    required
                    onChange={async (e) => {
                      show(undefined)
                      const selected = e.target.files?.[0]
                      set(selected)
                      accept(false)
                      say('')
                      if (!selected) return
                      wait(true)
                      try {
                        await inspect(selected)
                        accept(true)
                      } catch {
                        say('Invalid backup header, encryption parameters, size or format version.')
                      } finally {
                        wait(false)
                      }
                    }}
                  />
                </label>
                <label>
                  Backup passphrase
                  <input disabled={!ready} type="password" name="password" autoComplete="off" required />
                </label>
                <button disabled={!ready}>Verify backup</button>
              </form>
              <p role="status">{message}</p>
              {preview && (
                <div className="item">
                  <strong>Restore preview · Format 1 · {size(preview.size)}</strong>
                  <p>
                    {date(preview.created)} · Vault {preview.id}
                  </p>
                  <p>
                    Clients: {preview.clients} · Mapping templates: {preview.mappings} · Normalization
                    templates: {preview.normalizations} · Archives: {preview.archives} · Revisions:{' '}
                    {preview.revisions}
                  </p>
                  <button
                    className="primary"
                    onClick={async () => {
                      wait(true)
                      say('Installing encrypted records')
                      try {
                        await preview.install()
                        v.restored()
                        show(undefined)
                        set(undefined)
                      } catch {
                        say(
                          'Restore failed. Check free space and existing vault. Retry with a verified backup.',
                        )
                      } finally {
                        wait(false)
                      }
                    }}
                  >
                    Install verified backup
                  </button>
                  <button
                    onClick={() => {
                      show(undefined)
                      say('')
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </fieldset>
          )}
        </>
      )}{' '}
    </details>
  )
}
export function ArchiveCenter({
  v,
  capture,
  page,
  load,
}: {
  v: Vault
  page: Page
  capture?: Capture
  load: (c: Capture) => void
}) {
  const [month, setMonth] = useState('')
  const [period, setPeriod] = useState<{ month: string; tokens: Set<string> }>()
  const [history, setHistory] = useState<{ token: string; reports: Capture['s']['reports'] }>()
  const [filters, setFilters] = useState(emptyFilters)
  const [tab, open] = useState(page === 'backup' ? 'Backup Center' :
    ['history', 'queue', 'reports'].includes(page) ? 'Saved Reconciliations' : ''),
    [name, rename] = useState(''),
    [unassigned, allow] = useState(false)
  const [quota, estimate] = useState('')
  const { download, recordDownload: stamp } = v
  const data = v.data
  if (!data) return <div className="vault archive">{v.exists !== undefined && <Restore v={v} />}</div>
  const list = data.archives ?? [],
    ids = [...new Set(list.map((a) => a.id))]
  const visible = tab === 'Saved Reconciliations' ? histories(list, filters, page === 'queue')
    .filter(rows => !period || period.tokens.has(rows.at(-1)!.token)) : []
  function scanPeriod() {
    v.operation(async (session, live, progress) => {
      const tokens = new Set<string>()
      const groups = histories(list)
      for (const [index, rows] of groups.entries()) {
        if (!live()) throw Error('Vault locked')
        progress('Checking transaction dates ' + (index + 1) + ' of ' + groups.length)
        const latest = rows.at(-1)!
        const { s } = await readArchive(session, latest)
        const { bank, ledger } = s.result.input
        if ([bank, ledger].some(side => side.data.rows.some(row =>
          row.transactionDate?.calendar === 'AD' && row.transactionDate.date.startsWith(month + '-')
        ))) tokens.add(latest.token)
      }
      await assertCurrent(session)
      return { text: 'Latest revisions checked.', done: () => setPeriod({ month, tokens }) }
    })
  }
  const current = list.findLast((a) => a.session === capture?.s.session && a.client === v.client)
  const client = (id: string) => data.clients.find((c) => c.id === id)?.name ?? 'Unassigned'
  const total = list.reduce((n, a) => n + a.bytes, 0)
  function show(a: Revision, reportsOnly = false) {
    v.operation(async (s) => {
      const c = await readArchive(s, a)
      await assertCurrent(s)
      return {
        text: 'Verified revision ' + a.revision,
        done: () => {
          if (reportsOnly) {
            setHistory({ token: a.token, reports: c.s.reports })
            return
          }
          if (!confirm('Replace the current workspace? Unsaved changes will be lost.')) return
          v.select(a.client)
          load(c)
          open('')
          rename('')
          allow(!a.client)
        },
      }
    })
  }
  return (
    <div className="vault archive">
      <fieldset disabled={v.busy}>
        <div className="rail">
          {['Saved Reconciliations', 'Backup Center', 'Storage Management'].map((t) => (
            <button
              key={t}
              aria-expanded={tab === t}
              onClick={async () => {
                open(tab === t ? '' : t)
                if (t === 'Storage Management')
                  try {
                    const { quota, usage } = await navigator.storage.estimate()
                    estimate(
                      'Browser quota: ' +
                        (quota ? size(quota) : 'unknown') +
                        ' · Persistence: ' +
                        ((await navigator.storage.persisted()) ? 'granted' : 'not granted') +
                        (quota && usage && usage > quota * 0.85
                          ? ' · Low space. Back up and free space.'
                          : ''),
                    )
                  } catch {
                    estimate('Browser estimate or persistence status unavailable.')
                  }
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 'Saved Reconciliations' && (
          <>
            {capture ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!v.client && !unassigned) return
                  v.operation(async (s, live, progress) => ({
                    next: await saveArchive(
                      s,
                      capture,
                      current?.name ?? name,
                      v.client,
                      current?.id ?? '',
                      live,
                      progress,
                    ),
                    text: 'Reconciliation saved locally.',
                    done: () => rename(''),
                  }))
                }}
              >
                {current ? (
                  <strong>{current.name}</strong>
                ) : (
                  <label>
                    Archive name
                    <input required maxLength={120} value={name} onChange={(e) => rename(e.target.value)} />
                  </label>
                )}
                {v.client ? (
                  <span>{client(v.client)}</span>
                ) : (
                  <label>
                    <input
                      type="checkbox"
                      required
                      checked={unassigned}
                      onChange={(e) => allow(e.target.checked)}
                    />{' '}
                    Save unassigned
                  </label>
                )}
                <button className="primary" disabled={!current && !name.trim()}>
                  {current ? 'Save New Revision' : 'Save reconciliation'}
                </button>
                <p>Includes complete parsed datasets. Original binary attachments unavailable.</p>
              </form>
            ) : (
              <p>Complete matching to save a reconciliation.</p>
            )}
            {!ids.length && <p>No saved reconciliations yet.</p>}
            {!!ids.length && <div className="rail">
              <label>Search archives<input type="search" value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})}/></label>
              <label>Filter by client<select value={filters.client} onChange={e=>setFilters({...filters,client:e.target.value})}>
                <option value="">All clients</option>{data.clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
              <label>Latest status<select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}>
                <option value="">All statuses</option>{[...new Set(list.map(a=>a.status))].map(status=><option key={status}>{status}</option>)}
              </select></label>
              {(['from','to'] as const).map(key=><label key={key}>Saved {key} (UTC)<input type="date" value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}/></label>)}
              {page === 'history' && <>
                <label>Transaction month (AD)<input type="month" value={month} onChange={e=>{
                  setMonth(e.target.value)
                  setPeriod(undefined)
                }}/></label>
                <button disabled={!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)} onClick={scanPeriod}>Check transaction month</button>
                <p>{period ? 'Showing ' + period.month + ' on either source.' : 'Checks dated rows in each latest revision. Large archives may take time.'}</p>
              </>}
              <button onClick={()=>{setFilters(emptyFilters);setMonth('');setPeriod(undefined)}}>Clear filters</button>
            </div>}
            {!!ids.length && !visible.length && <p role="status">No archives match this view.</p>}
            {visible.map(rows => {
              const a = rows.at(-1)!, id = a.id
              return (
                <article key={id} className="item">
                  <strong>
                    {a.name} · {client(a.client)}
                  </strong>
                  <p>
                    Created {date(rows[0].saved)} · Saved {date(a.saved)} · Revision {a.revision} · {a.status}
                  </p>
                  <p>
                    {a.pairs} matched pairs · {a.outstanding} outstanding ·{' '}
                    {size(rows.reduce((n, x) => n + x.bytes, 0))}
                  </p>
                  <div className="rail">
                    <button onClick={() => show(a)}>Open Archive</button>
                    <button
                      onClick={() => {
                        const n = prompt('Archive name', a.name)?.trim()
                        if (n)
                          v.operation(async (s) => ({
                            next: await manage(s, id, n),
                            text: 'Archive renamed.',
                          }))
                      }}
                    >
                      Rename
                    </button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            'Delete ' +
                              a.name +
                              ' for ' +
                              client(a.client) +
                              '? This removes all saved revisions (' +
                              rows.map((x) => x.revision).join(', ') +
                              ') and related encrypted chunks. Cannot undo.',
                          )
                        )
                          v.operation(async (s) => ({
                            next: await manage(s, id, null),
                            text: 'Archive deleted.',
                          }))
                      }}
                    >
                      Delete Archive
                    </button>
                  </div>
                  <details>
                    <summary>Revision history</summary>
                    {rows.map((x) => (
                      <p key={x.token}>
                        <button onClick={() => show(x)}>Open revision {x.revision}</button> {date(x.saved)} ·{' '}
                        {x.status}
                        {page === 'reports' && <>
                          <button onClick={() => show(x, true)}>Report history for revision {x.revision}</button>
                          {history?.token === x.token && <span role="status">
                            {history.reports?.length ? history.reports.map(r =>
                              <span key={r.reportId}><br />{r.reportId} · {r.reportCategories.join(', ')} · {r.exportFormat} · {r.reportStatus} · {new Date(r.generatedAt).toLocaleString()}</span>
                            ) : 'No reports recorded in this revision.'}
                          </span>}
                        </>}
                      </p>
                    ))}
                  </details>
                </article>
              )
            })}
          </>
        )}
        {tab === 'Backup Center' && (
          <>
            <p>
              Only data already saved to your local vault will be included. Save your active reconciliation
              before creating a backup.
            </p>
            <p>
              Use the passphrase active at export, even after later changes. No password recovery. A
              same-device copy cannot protect against device failure. Keep a secure copy on separate trusted
              storage.
            </p>
            <button
              className="primary"
              onClick={() =>
                v.operation(async (s, live, progress) => {
                  const file = await backup(s, progress)
                  progress('Preparing download')
                  if (!live()) throw Error()
                  const link = document.createElement('a')
                  link.href = URL.createObjectURL(file)
                  link.download = 'ReconDesk-' + Date.now() + '.recondesk-backup'
                  try {
                    link.click()
                  } finally {
                    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
                  }
                  return {
                    text: 'Download initiated.',
                    done: () => stamp('Download initiated ' + date(Date.now()) + ' · ' + size(file.size)),
                  }
                })
              }
            >
              Download encrypted backup
            </button>
            <p>{download}</p>
            <Restore v={v} />
          </>
        )}
        {tab === 'Storage Management' && (
          <>
            <p>
              Estimated vault payload: {size(json(data).length + 28 + total)} · Clients:{' '}
              {size(json(data.clients).length)} · Templates: {size(json(data.templates).length)} · Archive
              chunks: {size(total)}
            </p>
            <p>
              {ids.length} archives · {list.length} revisions · Backup: {download}
            </p>
            <p>{quota}</p>
            <p>
              Request persistence in Vault Settings. Browsers can deny it or lose data. Keep an independent
              backup.
            </p>
          </>
        )}
      </fieldset>
    </div>
  )
}
