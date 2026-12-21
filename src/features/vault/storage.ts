import type { ColumnMapping } from '../reconciliation/mapping/model'
import { defaults as settingDefaults, type Settings } from '../reconciliation/normalization/values'
import type { FileRole } from '../reconciliation/import/model'

export type Revision = {
  id: string
  token: string
  name: string
  client: string
  revision: number
  saved: number
  status: string
  pairs: number
  outstanding: number
  chunks: number
  bytes: number
  version: 1
  session: string
}
type Base = { id: string; name: string; created: number; updated: number; version: 1 }
export type Client = Base & { description: string; note: string; archived: boolean }
export type Template = Base & {
  client: string
  role: FileRole
  format: string
  labels: string[]
  fingerprint: string
  mapping: Omit<ColumnMapping, 'datasetId'>
  settings?: Settings
}
export type Workspace = {
  version: 1
  clients: Client[]
  templates: Template[]
  archives?: Revision[]
  minutes: number
  size: number
  date: string
  landing: string
  report: 'Summary' | 'Detailed'
}
export const defaults: Workspace = {
  version: 1,
  clients: [],
  templates: [],
  minutes: 15,
  size: 25,
  date: 'Local',
  landing: 'Current page',
  report: 'Summary',
}
const algorithm = 'AES-GCM'
const kdf = { name: 'Argon2id', memorySize: 19456, iterations: 2, parallelism: 1, hashLength: 32 }
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const encode = (v: unknown) => new TextEncoder().encode(JSON.stringify(v))
export type Box = { iv: Uint8Array<ArrayBuffer>; ciphertext: ArrayBuffer }
type Meta = {
  id: string
  version: number
  created: number
  updated: number
  revision: number
  algorithm: string
  kdf: typeof kdf
  salt: Uint8Array<ArrayBuffer>
  wrapped: Box
}
export type Snapshot = { meta: Meta; record: Box & { version: number } }
export type Session = Snapshot & { key: CryptoKey; data: Workspace }
const stores = ['vaultMetadata', 'encryptedRecords']
const invalid = () =>
  new Error(
    'Unsupported or damaged vault. Keep browser data and retain any encrypted backup. Do not overwrite.',
  )

// Each entry upgrades one version inside the browser's versionchange transaction.
const upgrades = [
  (db: IDBDatabase) => {
    for (const name of stores) db.createObjectStore(name)
  },
  (db: IDBDatabase) => {
    db.createObjectStore('chunks')
  },
]
export function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('ReconDesk', upgrades.length)
    let blocked = false
    r.onblocked = () => {
      blocked = true
      reject(invalid())
    }
    r.onerror = () => reject(invalid())
    r.onupgradeneeded = (e) => {
      if (blocked || e.newVersion !== upgrades.length) {
        r.transaction?.abort()
        return
      }
      try {
        for (const step of upgrades.slice(e.oldVersion)) step(r.result)
        if (stores.some((name) => !r.result.objectStoreNames.contains(name))) throw invalid()
      } catch {
        r.transaction?.abort()
      }
    }
    r.onsuccess = () => {
      const db = r.result
      if (
        blocked ||
        db.objectStoreNames.length !== 3 ||
        !db.objectStoreNames.contains('chunks') ||
        stores.some((s) => !db.objectStoreNames.contains(s))
      ) {
        db.close()
        reject(invalid())
        return
      }
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}

// Read both stores together. Compare the complete previous envelope inside the write transaction.
export async function transact(
  previous?: Snapshot | null,
  next?: Snapshot | null,
  remove: string[] = [],
  activate: string[] = [],
) {
  // A temporary reconciliation must not create a database just to check for a vault.
  if (
    next === undefined &&
    typeof indexedDB.databases === 'function' &&
    !(await indexedDB.databases()).some((db) => db.name === 'ReconDesk')
  )
    return null
  const db = await open()
  try {
    return await new Promise<Snapshot | null>((resolve, reject) => {
      const tx =
        next === undefined
          ? db.transaction(stores)
          : db.transaction([...stores, 'chunks'], 'readwrite', { durability: 'strict' })
      const [a, b] = stores.map((s) => tx.objectStore(s))
      const m = a.get('current'),
        r = b.get('workspace'),
        count = a.count(),
        total = b.count()
      let result: Snapshot | null = null
      let error: unknown
      tx.onabort = () => reject(error || tx.error || invalid())
      tx.oncomplete = () => resolve(result)
      total.onsuccess = () => {
        try {
          if (count.result || total.result) {
            if (count.result !== 1 || total.result !== 1 || !m.result || !r.result) throw invalid()
            result = { meta: m.result, record: r.result }
            check(result)
          }
          if (next === undefined) return
          if (!same(previous ?? null, result)) throw Error('Vault changed. Lock and unlock again.')
          if (next) {
            check(next)
            const chunks = tx.objectStore('chunks')
            for (const token of remove) chunks.delete(range(token))
            for (const token of activate) chunks.delete([token, -1])
            a.put(next.meta, 'current')
            b.put(next.record, 'workspace')
          } else {
            tx.objectStore('chunks').clear()
            a.clear()
            b.clear()
          }
          result = next
        } catch (e) {
          error = e
          tx.abort()
        }
      }
    })
  } finally {
    db.close()
  }
}
export const range = (token: string) => IDBKeyRange.bound([token, -1], [token, Number.MAX_SAFE_INTEGER])
export function same(x: Snapshot | null, y: Snapshot | null) {
  if (!x || !y) return x === y
  const equal = (a: ArrayBuffer, b: ArrayBuffer) =>
    a.byteLength === b.byteLength && new Uint8Array(a).every((v, i) => v === new Uint8Array(b)[i])
  return (
    JSON.stringify([x.meta, x.record]) === JSON.stringify([y.meta, y.record]) &&
    equal(x.meta.wrapped.ciphertext, y.meta.wrapped.ciphertext) &&
    equal(x.record.ciphertext, y.record.ciphertext)
  )
}
export function check({ meta: m, record: r }: Snapshot) {
  if (
    m.version !== 1 ||
    r.version !== 1 ||
    m.algorithm !== algorithm ||
    JSON.stringify(m.kdf) !== JSON.stringify(kdf) ||
    typeof m.id !== 'string' ||
    !Number.isSafeInteger(m.created) ||
    !Number.isSafeInteger(m.updated) ||
    !Number.isSafeInteger(m.revision) ||
    m.revision < 1 ||
    !(m.salt instanceof Uint8Array) ||
    m.salt.length !== 16 ||
    m.wrapped?.ciphertext?.byteLength !== 48
  )
    throw invalid()
  for (const box of [m.wrapped, r])
    if (
      !(box.iv instanceof Uint8Array) ||
      box.iv.length !== 12 ||
      !(box.ciphertext instanceof ArrayBuffer) ||
      box.ciphertext.byteLength < 16
    )
      throw invalid()
}
function derive(pass: string, salt: Meta['salt']) {
  return new Promise<CryptoKey>((resolve, reject) => {
    const worker = new Worker(new URL('./kdf.worker.ts', import.meta.url), { type: 'module' })
    const fail = () => {
      worker.terminate()
      reject(Error('Argon2id unavailable. Check browser support.'))
    }
    worker.onerror = fail
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (data) resolve(data)
      else fail()
    }
    const password = new TextEncoder().encode(pass)
    worker.postMessage({ ...kdf, password, salt }, [password.buffer])
  })
}
function params(iv: Box['iv'], aad: unknown) {
  return { name: algorithm, iv, additionalData: encode(['ReconDesk', 1, aad]) }
}
export async function seal(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>, aad: unknown) {
  const iv = random(12)
  try {
    return { iv, ciphertext: await crypto.subtle.encrypt(params(iv, aad), key, bytes) }
  } finally {
    bytes.fill(0)
  }
}
export async function unseal(key: CryptoKey, box: Box, aad: unknown) {
  return new Uint8Array(await crypto.subtle.decrypt(params(box.iv, aad), key, box.ciphertext))
}
const identity = (m: Pick<Meta, 'id' | 'created'>) => [m.id, 'key', m.created, kdf]
const content = (m: Meta) => [m.id, 'workspace', 'configuration', m.revision, m.updated]
const importKey = (raw: Uint8Array<ArrayBuffer>) =>
  crypto.subtle.importKey('raw', raw, algorithm, false, ['encrypt', 'decrypt'])
async function wrap(
  pass: string,
  raw: Uint8Array<ArrayBuffer>,
  base = { id: crypto.randomUUID() as string, created: Date.now() },
) {
  try {
    if (
      Array.from(pass).length < 12 ||
      new TextDecoder('utf-8', { ignoreBOM: true }).decode(new TextEncoder().encode(pass)) !== pass
    )
      throw Error('Use at least 12 valid characters.')
    const salt = random(16)
    return {
      ...base,
      algorithm,
      kdf,
      salt,
      wrapped: await seal(await derive(pass, salt), raw, identity(base)),
    }
  } finally {
    raw.fill(0)
  }
}
// Reject accidental expansion of the storage boundary, even for structurally compatible TS values.
function validateWorkspace(data: Workspace) {
  function only(value: object, keys: string[]) {
    if (!value || Object.keys(value).some((key) => !keys.includes(key))) throw invalid()
  }
  only(data, [...Object.keys(defaults), 'archives'])
  const tokens = new Set<string>()
  const revisions = new Map<string, number>()
  if (data.archives !== undefined && !Array.isArray(data.archives)) throw invalid()
  for (const a of data.archives ?? []) {
    only(a, [
      'id',
      'token',
      'name',
      'client',
      'revision',
      'saved',
      'status',
      'pairs',
      'outstanding',
      'chunks',
      'bytes',
      'version',
      'session',
    ])
    if (
      a.version !== 1 ||
      ![a.id, a.token, a.name, a.client, a.session, a.status].every((x) => typeof x === 'string') ||
      !a.id ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(a.token) ||
      !['FINALIZED', 'REOPENED / NOT FINALIZED', 'DRAFT \u2014 NOT FINALIZED'].includes(a.status) ||
      !a.name ||
      tokens.has(a.token) ||
      a.revision !== (revisions.get(a.id) ?? 0) + 1 ||
      ![a.saved, a.pairs, a.outstanding, a.chunks, a.bytes].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      !a.chunks ||
      a.chunks > 50000 ||
      (a.client && !data.clients.some((c) => c.id === a.client))
    )
      throw invalid()
    tokens.add(a.token)
    revisions.set(a.id, a.revision)
  }
  if (
    data.version !== 1 ||
    ![1, 5, 15, 30, 60].includes(data.minutes) ||
    ![10, 25, 50].includes(data.size) ||
    !['Local', 'ISO'].includes(data.date) ||
    !['Summary', 'Detailed'].includes(data.report) ||
    !['Current page', 'Overview', 'New reconciliation'].includes(data.landing) ||
    !Array.isArray(data.clients) ||
    !Array.isArray(data.templates)
  )
    throw invalid()
  const base = ['id', 'name', 'created', 'updated', 'version']
  const ids = new Set<string>()
  for (const x of [...data.clients, ...data.templates]) {
    if (
      x.version !== 1 ||
      typeof x.id !== 'string' ||
      !x.id ||
      ids.has(x.id) ||
      typeof x.name !== 'string' ||
      !Number.isSafeInteger(x.created) ||
      !Number.isSafeInteger(x.updated)
    )
      throw invalid()
    ids.add(x.id)
  }
  for (const c of data.clients) {
    only(c, [...base, 'description', 'note', 'archived'])
    if (typeof c.note !== 'string' || typeof c.description !== 'string' || typeof c.archived !== 'boolean')
      throw invalid()
  }
  for (const t of data.templates) {
    only(t, [...base, 'client', 'role', 'format', 'labels', 'fingerprint', 'mapping', 'settings'])
    if (
      !data.clients.some((c) => c.id === t.client) ||
      !['csv', 'xlsx'].includes(t.format) ||
      !['bank-statement', 'accounting-ledger'].includes(t.role) ||
      typeof t.fingerprint !== 'string' ||
      !Array.isArray(t.labels) ||
      !t.labels.every((x) => typeof x === 'string')
    )
      throw invalid()
    const m = t.mapping
    only(m, ['version', 'header', 'core', 'amount'])
    if (
      m.version !== 1 ||
      !m.header ||
      !['header', 'none'].includes(m.header.kind) ||
      !Number.isSafeInteger(m.header.sourceRow)
    )
      throw invalid()
    only(m.header, ['kind', 'sourceRow'])
    only(m.core, ['transactionDate', 'valueDate', 'description', 'reference', 'balance', 'currency'])
    only(m.amount, m.amount.kind === 'single' ? ['kind', 'amount', 'direction'] : ['kind', 'debit', 'credit'])
    if (!['single', 'debit-credit'].includes(m.amount.kind)) throw invalid()
    for (const [field, value] of Object.entries({ ...m.core, ...m.amount })) {
      if (
        field !== 'kind' &&
        value !== undefined &&
        (typeof value !== 'string' || !/^column-\d+$/.test(value))
      )
        throw invalid()
    }
    if (t.settings) {
      only(t.settings, Object.keys(settingDefaults))
      for (const key of Object.keys(settingDefaults) as (keyof Settings)[]) {
        if (typeof t.settings[key] !== typeof settingDefaults[key]) throw invalid()
      }
    }
  }
}
async function snapshot(meta: Meta, key: CryptoKey, data: Workspace) {
  validateWorkspace(data)
  const record = { version: 1, ...(await seal(key, encode(data), content(meta))) }
  return { meta, key, data, record }
}
export async function create(pass: string) {
  const raw = random(32)
  try {
    const key = await importKey(raw)
    return await snapshot(
      { ...(await wrap(pass, raw)), version: 1, updated: Date.now(), revision: 1 },
      key,
      defaults,
    )
  } finally {
    raw.fill(0)
  }
}
async function authenticate(m: Meta, pass: string) {
  return unseal(await derive(pass, m.salt), m.wrapped, identity(m))
}
export async function unlock(s: Snapshot, pass: string) {
  check(s)
  const raw = await authenticate(s.meta, pass)
  try {
    const key = await importKey(raw)
    const bytes = await unseal(key, s.record, content(s.meta))
    try {
      const data: Workspace = JSON.parse(new TextDecoder().decode(bytes))
      validateWorkspace(data)
      return { ...s, key, data }
    } finally {
      bytes.fill(0)
    }
  } finally {
    raw.fill(0)
  }
}
export async function update(s: Session, data: Workspace, change?: { old: string; pass: string }) {
  const m = s.meta
  const replacement = change
    ? await wrap(change.pass, await authenticate(m, change.old), { id: m.id, created: m.created })
    : {}
  return snapshot({ ...m, ...replacement, updated: Date.now(), revision: m.revision + 1 }, s.key, data)
}
export async function verify(s: Session, pass: string) {
  ;(await authenticate(s.meta, pass)).fill(0)
}
