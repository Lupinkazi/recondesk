import { createContext, useEffect, useRef, useState } from 'react'
import { create, unlock, transact, update, verify, defaults, type Session, type Workspace } from './storage'

import { recover } from './archive'
export const Preferences = createContext(defaults)
export function useVault(active: boolean, go: (destination: 'overview' | 'new') => void) {
  const channel = useRef<BroadcastChannel | null>(null)
  const session = useRef<Session | null>(null)
  const epoch = useRef(0)
  const [data, set] = useState<Workspace | null>(null)
  const [exists, mark] = useState<boolean>()
  const [client, select] = useState('')
  const [error, report] = useState('')
  const [notice, notify] = useState('')
  const [busy, wait] = useState(false)
  const [times, stamp] = useState({ created: 0, opened: 0 })
  const [download, recordDownload] = useState('')
  const [hidden, hide] = useState(false)
  useEffect(() => {
    let live = true
    recover()
      .then((cleaned) => {
        if (live && cleaned)
          notify('Removed incomplete staging data. Previously saved revisions are unchanged.')
      })
      .catch(() => {
        if (live) report('Recovery unavailable. Check local storage.')
      })
    transact().then(
      (s) => {
        if (live) mark(!!s)
      },
      () => {
        if (live)
          report(
            'Storage unavailable or incompatible. Keep browser data and any encrypted backup. Try a supported secure browser.',
          )
      },
    )
    return () => {
      live = false
    }
  }, [])
  function lock() {
    epoch.current++
    session.current = null
    recordDownload('')
    notify('')
    set(null)
    wait(false)
    report('')
    hide(false)
  }
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const bus = new BroadcastChannel('ReconDesk:vault')
    channel.current = bus
    bus.onmessage = () => {
      lock()
      transact().then(
        (s) => mark(!!s),
        () => report('Storage unavailable. Keep existing data.'),
      )
    }
    return () => bus.close()
  }, [])
  useEffect(() => {
    if (!data) return
    let timer: number
    const delay = data.minutes * 60000
    let until = Date.now() + delay
    function schedule(e?: Event) {
      clearTimeout(timer)
      const now = Date.now()
      if (now >= until) {
        lock()
        return
      }
      if (e?.isTrusted && e.type !== 'visibilitychange' && !document.hidden) until = now + delay
      timer = window.setTimeout(() => schedule(), until - now)
    }
    const events = ['keydown', 'pointerdown', 'wheel', 'input', 'visibilitychange']
    schedule()
    for (const type of events) document.addEventListener(type, schedule, true)
    window.addEventListener('pagehide', lock)
    return () => {
      clearTimeout(timer)
      for (const type of events) document.removeEventListener(type, schedule, true)
      window.removeEventListener('pagehide', lock)
    }
  }, [data])
  async function run(job: () => Promise<Session | null>) {
    if (busy || (!!data && session.current?.data !== data)) return
    const token = epoch.current
    notify('')
    wait(true)
    report('')
    try {
      const old = session.current
      const next = await job()
      if (token !== epoch.current) return
      if (old || !exists) {
        await transact(old, next)
        channel.current?.postMessage('changed')
      }
      if (token !== epoch.current) return
      if (old && next) notify(old.meta.salt === next.meta.salt ? 'Saved locally.' : 'Passphrase changed.')
      session.current = next
      set(next?.data ?? null)
      mark(!!next)
      if (!next || !old) recordDownload('')
      if (!next) {
        select('')
        hide(true)
      } else if (!old) {
        stamp({ created: next.meta.created, opened: Date.now() })
        if (!active || !next.data.clients.some((c) => c.id === client && !c.archived)) select('')
        if (next.data.landing !== 'Current page' && !active)
          go(next.data.landing === 'Overview' ? 'overview' : 'new')
      }
    } catch (e) {
      if (token === epoch.current)
        report(
          e instanceof DOMException && e.name === 'QuotaExceededError'
            ? 'Storage quota exceeded. Free space and retry.'
            : e instanceof DOMException && e.name === 'OperationError'
              ? 'Incorrect passphrase or damaged vault.'
              : 'Vault operation failed. Check browser storage, reload before retrying, and keep existing data and any encrypted backup.',
        )
    } finally {
      if (token === epoch.current) wait(false)
    }
  }
  async function operation(
    job: (
      s: Session,
      live: () => boolean,
      progress: (text: string) => void,
    ) => Promise<{ next?: Session; done?: () => void; text: string }>,
  ) {
    const old = session.current
    if (!old || busy) return
    const live = () => session.current === old
    wait(true)
    report('')
    notify('')
    try {
      const result = await job(old, live, (text) => {
        if (live()) notify(text)
      })
      if (!live()) return
      if (result.next) {
        session.current = result.next
        set(result.next.data)
        channel.current?.postMessage('changed')
      }
      result.done?.()
      notify(result.text)
    } catch (e) {
      if (live()) {
        notify('')
        report(
          e instanceof DOMException && e.name === 'QuotaExceededError'
            ? 'Storage quota exceeded. Free space and retry.'
            : 'Operation failed. Check vault integrity, storage space and version. Unlock again and retry.',
        )
      }
    } finally {
      if (session.current) wait(false)
    }
  }
  return {
    operation,
    download: download || 'No download since unlock',
    recordDownload,
    restored: () => {
      lock()
      mark(true)
      channel.current?.postMessage('changed')
      notify('Restored. Unlock with the original vault passphrase.')
    },
    notice,
    data,
    exists,
    error,
    busy,
    client,
    select,
    active,
    hidden,
    hide,
    times,
    lock,
    enter: (pass: string) =>
      run(async () => {
        if (!exists) return create(pass)
        const s = await transact()
        if (!s) throw Error()
        const unlocked = await unlock(s, pass)
        if (await recover(unlocked))
          notify('Removed incomplete staging data. Previously saved revisions are unchanged.')
        return unlocked
      }),
    save: (patch: Partial<Workspace>) =>
      run(() => update(session.current!, { ...session.current!.data, ...patch })),
    change: (old: string, pass: string) => run(() => update(session.current!, data!, { old, pass })),
    remove: (pass: string) =>
      run(async () => {
        await verify(session.current!, pass)
        return null
      }),
  }
}
export type Vault = ReturnType<typeof useVault>
