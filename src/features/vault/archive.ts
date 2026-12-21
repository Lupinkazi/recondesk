import {
  open,
  range,
  seal,
  unseal,
  update,
  transact,
  same,
  type Box,
  type Revision,
  type Session,
} from './storage'
import { json, parse, reader, serialize, requireValid as check } from './codec'
import { counts, restoreWorkerMappings, sides, type Review } from '../reconciliation/review/service'
import { manifest, status, validateReport, type Sources } from '../reconciliation/reporting/report'
import type { DatasetMappingState } from '../reconciliation/mapping/model'

export type Capture = {
  s: Review
  sources: Sources
  mappings: Record<'bank' | 'ledger', DatasetMappingState>
}
export async function chunks<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('chunks', mode, { durability: 'strict' })
      tx.onabort = () => reject(tx.error ?? Error())
      try {
        const req = action(tx.objectStore('chunks'))
        tx.oncomplete = () => resolve(req.result)
      } catch (e) {
        tx.abort()
        reject(e)
      }
    })
  } finally {
    db.close()
  }
}
export const exclusive = <T>(job: () => Promise<T>) => navigator.locks.request('ReconDesk:archive', job)
export const getBox = (token: string, i: number): Promise<Box> =>
  chunks('readonly', (store) => store.get([token, i]))
export const putBox = (token: string, i: number, box: Box) =>
  chunks('readwrite', (store) => store.add(box, [token, i]))
export const begin = (token: string) => chunks('readwrite', (store) => store.add(1, [token, -1]))
export const discard = (token: string) => chunks('readwrite', (store) => store.delete(range(token)))
export async function recover(session?: Session) {
  if (
    !navigator.locks ||
    !indexedDB.databases ||
    !(await indexedDB.databases()).some((x) => x.name === 'ReconDesk')
  )
    return false
  return exclusive(async () => {
    // Never use a staging marker alone as authority to delete committed data.
    const stored = await transact()
    if (stored && (!session || !same(session, stored))) return false
    const committed = new Set(session?.data.archives?.map((a) => a.token))
    const keys = await chunks('readonly', (store) => store.getAllKeys())
    const pending = keys.filter(
      (k) => Array.isArray(k) && typeof k[0] === 'string' && !committed.has(k[0]) && k[1] === -1,
    )
    for (const key of pending) await discard((key as string[])[0])
    return !!pending.length
  })
}
function validate({ s, sources, mappings }: Capture) {
  restoreWorkerMappings(s)
  validateReport({ s, sources, choice: 'Detailed' })
  for (const side of sides) {
    const m = mappings[side],
      d = s.result.input[side].data,
      src = sources[side]
    const positions = new Set<number>()
    for (const row of src.rows) {
      check(
        Number.isSafeInteger(row.sourceRow) &&
          row.sourceRow > 0 &&
          !positions.has(row.sourceRow) &&
          Array.isArray(row.cells),
      )
      positions.add(row.sourceRow)
    }
    check(d.rows.every((row) => positions.has(row.sourceRowNumber)))
    check(
      src.role === (side === 'bank' ? 'bank-statement' : 'accounting-ledger') &&
        src.rowCount === src.rows.length &&
        m.confirmed &&
        !m.needsReview &&
        m.mapping === d.mapping &&
        m.mapping.version === 1 &&
        d.version === 1 &&
        d.sourceDatasetId === src.id,
    )
  }
  const history = [...(s.history ?? []), ...(s.snapshot ? [s.snapshot] : [])]
  const events = s.events.filter((e) => e.action === 'finalize')
  check(
    history.length === events.length &&
      history.every(
        (h, i) => h.id === events[i].id && h.boundary === events[i].sequence && h.session === s.session,
      ),
  )
}
const aad = (session: Session, a: Revision, i: number) => [
  session.meta.id,
  a.id,
  a.revision,
  a.token,
  i,
  i ? 'graph' : 'manifest',
  a.version,
]
export async function readArchive(session: Session, a: Revision, read = getBox) {
  check(
    a.version === 1 &&
      session.data.archives?.some((x) => x.token === a.token && x.id === a.id && x.revision === a.revision),
  )
  const graph = reader()
  let bytes = 0
  for (let i = 0; i <= a.chunks; i++) {
    const box = await read(a.token, i)
    check(box.iv.length === 12 && box.ciphertext.byteLength >= 16)
    bytes += box.ciphertext.byteLength + 12
    const raw = await unseal(session.key, box, aad(session, a, i))
    if (i) graph.push(raw)
    else {
      const m = parse(raw)
      check(
        m.version === 1 &&
          m.chunks === a.chunks &&
          m.session === a.session &&
          m.saved === a.saved &&
          m.client === a.client,
      )
    }
  }
  check(bytes === a.bytes)
  const capture = graph.finish() as Capture
  check(capture.s.session === a.session && status(capture.s) === a.status)
  validate(capture)
  return capture
}
export async function saveArchive(
  session: Session,
  c: Capture,
  name: string,
  client: string,
  id: string,
  live: () => boolean,
  progress: (s: string) => void,
) {
  return exclusive(async () => {
    validate(c)
    const { s, sources } = c,
      r = s.result,
      stats = counts(s)
    const list = session.data.archives ?? []
    const prior = list.filter((a) => a.id === id)
    check(
      name.trim() &&
        (!id || (prior.length && prior.at(-1)?.session === s.session && prior[0].client === client)),
    )
    const a: Revision = {
      id: id || crypto.randomUUID(),
      token: crypto.randomUUID(),
      version: 1,
      name: name.trim(),
      client,
      session: s.session,
      saved: Date.now(),
      revision: prior.length + 1,
      status: status(s),
      pairs: stats['Matched pairs'],
      outstanding:
        r.pending.length +
        stats['Open duplicate groups'] +
        r.bankOnly.length +
        r.ledgerOnly.length +
        r.ineligible.length -
        s.acks.size,
      chunks: 0,
      bytes: 0,
    }
    await begin(a.token)
    try {
      async function write(i: number, raw: Uint8Array<ArrayBuffer>) {
        check(live())
        const box = await seal(session.key, raw, aad(session, a, i))
        a.bytes += box.ciphertext.byteLength + 12
        await putBox(a.token, i, box)
      }
      for (const raw of serialize({
        ...c,
        s: { ...s, reports: s.reports?.slice() },
        report: manifest({ s, sources, choice: 'Detailed' }),
      })) {
        progress('Saving encrypted chunk ' + ++a.chunks)
        await write(a.chunks, raw)
      }
      await write(0, json(a))
      const next = await update(session, { ...session.data, archives: [...list, a] })
      progress('Verifying saved reconciliation')
      await readArchive(next, a)
      check(live())
      await transact(session, next, [], [a.token])
      return next
    } catch (e) {
      await discard(a.token)
      throw e
    }
  })
}
export async function manage(session: Session, id: string, name: string | null) {
  return exclusive(async () => {
    const list = session.data.archives ?? []
    const removed = name === null ? list.filter((a) => a.id === id).map((a) => a.token) : []
    const archives =
      name === null ? list.filter((a) => a.id !== id) : list.map((a) => (a.id === id ? { ...a, name } : a))
    const next = await update(session, { ...session.data, archives })
    await transact(session, next, removed)
    for (const token of removed) check(!(await chunks('readonly', (s) => s.count(range(token)))))
    return next
  })
}
export async function assertCurrent(s: Session) {
  if (!same(s, await transact())) throw Error('Vault changed. Unlock again and retry.')
}
