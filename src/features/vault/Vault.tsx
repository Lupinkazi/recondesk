import {useAccess} from '../../licensing/client'
import { useEffect, useState } from 'react'
import type { Vault } from './useVault'
import type { Client, Workspace } from './storage'
import './vault.css'

function Credentials({ v, mode }: { v: Vault; mode: string }) {
  const [show, toggle] = useState(false)
  const [issue, warn] = useState('')
  const setup = mode === 'Create Local Vault' || mode === 'Change Passphrase'
  const erase = mode === 'Delete Local Vault'
  const type = show ? 'text' : 'password'
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        const fields = new FormData(f)
        const pass = String(fields.get('pass'))
        const current = String(fields.get('current'))
        warn('')
        if (setup && (pass !== fields.get('repeat') || Array.from(pass).length < 12)) {
          warn('Passphrases must match and have at least 12 characters.')
          return
        }
        if (
          erase &&
          !confirm(
            'Permanently delete all local clients, notes, templates, saved reconciliations, revisions and preferences? This cannot be undone.',
          )
        )
          return
        f.reset()
        toggle(false)
        if (erase) v.remove(current)
        else if (mode === 'Change Passphrase') v.change(current, pass)
        else v.enter(setup ? pass : current)
      }}
    >
      {setup && (
        <p>
          Use at least 12 characters. Several unrelated words make a stronger, memorable passphrase. ReconDesk
          cannot recover it. Losing it can permanently lock you out. Encrypted backups also require their original passphrase.
        </p>
      )}
      {mode !== 'Create Local Vault' && (
        <label>
          Current passphrase
          <input name="current" required type={type} autoComplete="off" />
        </label>
      )}
      {setup && (
        <>
          <label>
            New passphrase
            <input required name="pass" type={type} autoComplete="new-password" />
          </label>
          <label>
            Confirm passphrase
            <input required name="repeat" type={type} autoComplete="new-password" />
          </label>
        </>
      )}
      <label>
        <input type="checkbox" checked={show} onChange={() => toggle(!show)} /> Show passphrase
      </label>
      {erase && (
        <label>
          Type DELETE to erase saved data
          <input required pattern="DELETE" />
        </label>
      )}
      <button className={erase ? 'danger' : 'primary'}>{mode}</button>
      {issue && <p role="alert">{issue}</p>}
    </form>
  )
}
function StorageUsage({ data }: { data: Workspace }) {
  const [usage, set] = useState('Estimate unavailable')
  const [status, message] = useState('')
  useEffect(() => {
    let live = true
    navigator.storage
      ?.estimate?.()
      .then(({ usage, quota }) => {
        if (live && usage !== undefined)
          set(
            'Origin usage ≈ ' +
              Math.ceil(usage / 1024) +
              ' KiB' +
              (quota ? ' · Available ≈ ' + Math.floor((quota - usage) / 1048576) + ' MiB' : ''),
          )
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [data])
  return (
    <div>
      <p>IndexedDB available · Encrypted workspace · {usage}</p>
      <p>Browsers may deny persistent storage. Clearing site data still deletes the vault.</p>
      <button
        disabled={!navigator.storage?.persist}
        onClick={async () => {
          try {
            message((await navigator.storage.persist()) ? 'Persistence granted.' : 'Persistence denied.')
          } catch {
            message('Persistence unavailable.')
          }
        }}
      >
        {typeof navigator.storage?.persist === 'function'
          ? 'Request persistent storage'
          : 'Persistence unavailable'}
      </button>{' '}
      {status}
    </div>
  )
}
function Profiles({ v, data }: { v: Vault; data: Workspace }) {
  const access=useAccess()
  const [query, search] = useState('')
  const [archived, filter] = useState(false)
  const [edit, choose] = useState<Client | null>()
  const [index, move] = useState(0)
  const list = data.clients.filter(
    (c) => c.archived === archived && c.name.toLowerCase().includes(query.toLowerCase()),
  )
  const start = Math.min(index, Math.max(0, Math.ceil(list.length / data.size) - 1)) * data.size
  const replace = (c: Client) => v.save({ clients: data.clients.map((x) => (x.id === c.id ? c : x)) })
  return (
    <>
      <div className="rail">
        <input
          aria-label="Search clients"
          placeholder="Search clients"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            move(0)
          }}
        />
        <select
          aria-label="Client filter"
          value={archived ? 'Archived' : 'Active'}
          onChange={(e) => {
            filter(e.target.value === 'Archived')
            move(0)
          }}
        >
          <option>Active</option>
          <option>Archived</option>
        </select>
        <button className="primary" disabled={data.clients.length>=access.clients} title={data.clients.length>=access.clients?"Client limit reached. See Licensing & Activation.":undefined} onClick={() => choose(null)}>
          Create client
        </button>
      </div>
      {edit !== undefined && (
        <form
          key={edit?.id ?? 'new'}
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const now = Date.now()
            const c: Client = {
              version: 1,
              id: edit?.id ?? crypto.randomUUID(),
              created: edit?.created ?? now,
              updated: now,
              archived: !!edit?.archived,
              name: String(f.get('name')).trim(),
              description: String(f.get('description')),
              note: String(f.get('note')),
            }
            if (edit) replace(c)
            else if(data.clients.length<access.clients) v.save({ clients: [c, ...data.clients] })
            choose(undefined)
            search('')
            filter(c.archived)
            move(0)
          }}
        >
          <p>
            Use a business alias. Omit personal details, credentials, account numbers and transaction data.
          </p>
          <label>
            Display name
            <input required pattern=".*\S.*" name="name" maxLength={80} defaultValue={edit?.name} />
          </label>
          <label>
            Description
            <input name="description" maxLength={160} defaultValue={edit?.description} />
          </label>
          <label>
            Internal note
            <input name="note" maxLength={500} defaultValue={edit?.note} />
          </label>
          <button className="primary">Save client</button>
          <button type="button" onClick={() => choose(undefined)}>
            Cancel
          </button>
        </form>
      )}
      {!list.length && <p>No {archived ? 'archived' : 'active'} clients found.</p>}
      {list.slice(start, start + data.size).map((c) => (
        <div className="rail item" key={c.id}>
          <div>
            <strong>{c.name}</strong> {c.description}
            <p>{c.note}</p>
          </div>
          {!archived && (
            <button disabled={v.active || v.client === c.id} onClick={() => v.select(c.id)}>
              {v.client === c.id ? 'Selected' : 'Select client'}
            </button>
          )}
          <button onClick={() => choose(c)}>Edit</button>
          <button
            disabled={v.client === c.id}
            onClick={() => replace({ ...c, updated: Date.now(), archived: !archived })}
          >
            {archived ? 'Restore' : 'Archive'}
          </button>
          <button
            className="danger"
            disabled={v.client === c.id || data.archives?.some(a=>a.client===c.id)}
            title={data.archives?.some(a=>a.client===c.id)?'Remove saved reconciliations first':undefined}
            onClick={() => {
              if (confirm('Delete this profile and all its templates permanently?'))
                v.save({
                  clients: data.clients.filter((x) => x !== c),
                  templates: data.templates.filter((t) => t.client !== c.id),
                })
            }}
          >
            Delete client
          </button>
        </div>
      ))}
      {list.length > data.size && (
        <>
          <button disabled={!start} onClick={() => move(start / data.size - 1)}>
            Previous
          </button>
          <button disabled={start + data.size >= list.length} onClick={() => move(start / data.size + 1)}>
            Next
          </button>
        </>
      )}
    </>
  )
}
function Settings({ v, data }: { v: Vault; data: Workspace }) {
  const date = (n: number) => (data.date === 'ISO' ? new Date(n).toISOString() : new Date(n).toLocaleString())
  return (
    <>
      <p>
        Created {date(v.times.created)} · Last unlocked {date(v.times.opened)}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          v.save({
            minutes: Number(f.get('minutes')),
            size: Number(f.get('size')),
            report: f.get('report') === 'Detailed' ? 'Detailed' : 'Summary',
            landing: String(f.get('landing')),
            date: String(f.get('date')),
          })
        }}
      >
        {(
          [
            ['minutes', 'Lock after (minutes)', [1, 5, 15, 30, 60]],
            ['size', 'Table page size', [10, 25, 50]],
            ['date', 'Vault dates', ['Local', 'ISO']],
            ['landing', 'After unlock', ['Current page', 'Overview', 'New reconciliation']],
            ['report', 'Preferred export', ['Summary', 'Detailed']],
          ] as const
        ).map(([key, label, options]) => (
          <label key={key}>
            {label}
            <select name={key} defaultValue={data[key]}>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
        <button className="primary">Save preferences</button>
      </form>
      <StorageUsage data={data} />
      {['Change Passphrase', 'Delete Local Vault'].map((mode) => (
        <details key={mode}>
          <summary>{mode}</summary>
          <Credentials mode={mode} v={v} />
        </details>
      ))}
    </>
  )
}
export function VaultBar({ v, initial = '' }: { v: Vault; initial?: string }) {
  const [tab, open] = useState(initial)
  const { data, client, active } = v
  const mode = v.exists ? 'Unlock Local Vault' : 'Create Local Vault'
  const templates = data?.templates.filter((t) => t.client === client) ?? []
  const toggle = (name: string) => open(tab === name ? '' : name)
  return (
    <section className="vault" aria-label="Local vault">
      {data && (
        <button
          className="lock"
          onClick={() => {
            open('')
            v.lock()
          }}
        >
          Lock Now
        </button>
      )}
      <fieldset disabled={v.busy}>
        {!data ? (
          <>
            <div className="rail">
              <strong>{v.hidden ? 'Session only' : v.exists ? 'Vault locked' : 'Local workspace'}</strong>
              <button disabled={v.exists === undefined} onClick={() => toggle(mode)}>
                {mode}
              </button>
              {!v.hidden && (
                <button
                  onClick={() => {
                    open('')
                    v.hide(true)
                  }}
                >
                  Continue Without Saving
                </button>
              )}
            </div>
            {tab === mode && <Credentials v={v} mode={mode} />}
          </>
        ) : (
          <>
            <div className="rail">
              <strong>Vault unlocked</strong>
              <label>
                Active client{' '}
                <select disabled={active} value={client} onChange={(e) => v.select(e.target.value)}>
                  <option value="">Without saving</option>
                  {data.clients
                    .filter((c) => !c.archived)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              {['Clients', 'Templates', 'Vault Settings'].map((name) => (
                <button key={name} aria-expanded={tab === name} onClick={() => toggle(name)}>
                  {name}
                  {name === 'Templates' ? ' (' + data.templates.length + ')' : ''}
                </button>
              ))}
            </div>
            <p>
              Saved data is encrypted in this browser. Locking does not hide an open reconciliation.{' '}
              {active && 'Remove both files to switch clients.'}
            </p>
            {tab === 'Clients' && <Profiles v={v} data={data} />}
            {tab === 'Vault Settings' && <Settings v={v} data={data} />}
            {tab === 'Templates' && (
              <>
                <p>
                  {client
                    ? 'Save confirmed configurations in New Reconciliation.'
                    : 'Select a client to manage templates.'}
                </p>
                {templates.map((t) => (
                  <div key={t.id} className="rail item">
                    <div>
                      <strong>{t.name}</strong>
                      <p>
                        {t.role} · {t.format} · {t.settings ? 'Normalization' : 'Mapping'}
                      </p>
                    </div>
                    {['Rename', 'Duplicate', 'Delete'].map((action) => (
                      <button
                        key={action}
                        onClick={() => {
                          if (action === 'Delete') {
                            if (confirm('Delete this template permanently?'))
                              v.save({ templates: data.templates.filter((x) => x !== t) })
                            return
                          }
                          const name = prompt(
                            'Template name',
                            t.name + (action === 'Duplicate' ? ' copy' : ''),
                          )?.trim()
                          if (!name) return
                          const updated = Date.now()
                          v.save({
                            templates:
                              action === 'Rename'
                                ? data.templates.map((x) => (x === t ? { ...t, name, updated } : x))
                                : [
                                    ...data.templates,
                                    { ...t, name, updated, created: updated, id: crypto.randomUUID() },
                                  ],
                          })
                        }}
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </fieldset>
      {v.notice && <p role="status">{v.notice}</p>}
      {v.busy && <p role="status">Working locally…</p>}
      {v.error && <p role="alert">{v.error}</p>}
    </section>
  )
}
