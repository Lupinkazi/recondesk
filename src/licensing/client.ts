import { useSyncExternalStore } from 'react'
import {
  calculateJwkThumbprint,
  CompactSign,
  compactVerify,
  exportJWK,
} from 'jose'
import {
  certificate,
  licence,
  plans,
  policy,
  status,
  type Device,
  type Keys,
  type Edition,
} from './policy.ts'
export const api = import.meta.env.VITE_LICENSE_API || ''
function trustedKeys(): Keys {
  try {
    const parsed = JSON.parse(import.meta.env.VITE_LICENSE_KEYS || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}
const keys = trustedKeys()
export const checkout =
  api &&
  import.meta.env.VITE_CHECKOUT === 'PADDLE_SANDBOX' &&
  Object.keys(keys).length > 0
export const inspect = (token: string) => licence(token, keys)
type Installation = { pair: CryptoKeyPair; installation: string }
type RecordData = Installation & { token?: string; cert?: string }
function storage(write?: RecordData) {
  return new Promise<RecordData | undefined>((resolve, reject) => {
    const open = indexedDB.open('ReconDeskLicensing', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('local')
    open.onerror = () => reject(Error('Device storage unavailable'))
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction('local', write ? 'readwrite' : 'readonly'),
        store = tx.objectStore('local')
      const req = write ? store.put(write, 'device') : store.get('device')
      tx.oncomplete = () => resolve(write || req.result)
      tx.onabort = () => reject(Error('Device storage unavailable'))
      db.close()
    }
  })
}
export async function post(path: string, body: object) {
  if (!api) throw Error('Licensing service not configured.')
  const res = await fetch(api + '/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  }).catch(() => {
    throw Error('Failed to reach licensing service. Check your connection and retry.')
  })
  const data = await res.json()
  if (!res.ok || data.error) throw Error(data.error || 'Verification failed')
  return data as {
    session: string
    id: string
    devices: Device[]
    cert: string
    url: string
  }
}
async function validate(record: RecordData, nonce?: string) {
  const { pair, token, cert } = record
  if (!token || !cert) return
  const p = await inspect(token)
  const thumb = await calculateJwkThumbprint(await exportJWK(pair.publicKey))
  const c = await certificate(cert, keys, p.jti, thumb)
  if (nonce && nonce !== c.nonce) throw Error('Stale response')
  const proof = await new CompactSign(
    crypto.getRandomValues(new Uint8Array(32)),
  )
    .setProtectedHeader({ alg: 'ES256' })
    .sign(pair.privateKey)
  await compactVerify(proof, pair.publicKey, { algorithms: ['ES256'] })
  return { p, c, state: status(p, c) }
}
type Current = Awaited<ReturnType<typeof validate>>
let snapshot: { current?: Current; error?: string } = {}
const listeners = new Set<() => void>()
function publish(value: typeof snapshot) {
  snapshot = value
  listeners.forEach((f) => f())
}
async function restore() {
  try {
    if (
      indexedDB.databases &&
      !(await indexedDB.databases()).some(
        (db) => db.name === 'ReconDeskLicensing',
      )
    ) {
      publish({})
      return
    }
    const record = await storage()
    publish({ current: record && (await validate(record)) })
  } catch {
    publish({
      error:
        'Verification error. Check device storage or recover your licence.',
    })
  }
}
const channel =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('rd-license')
    : null
channel?.addEventListener('message', restore)
void restore()
function subscribe(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export function useLicence() {
  return useSyncExternalStore(subscribe, () => snapshot)
}
export function useAccess() {
  const { current } = useLicence()
  const dev = import.meta.env.DEV
    ? import.meta.env.VITE_TEST_EDITION
    : undefined
  const edition: Edition | undefined =
    dev && Object.hasOwn(plans, dev)
      ? dev
      : current && ['active', 'update-period-ended'].includes(current.state)
        ? current.p.edition
        : undefined
  const trial = !api && !dev && !current
  return {
    clients: trial
      ? Infinity
      : edition
        ? plans[edition].clients
        : policy.freeClients,
    templates:
      trial ||
      Boolean(edition && plans[edition].features.includes('templates')),
  }
}
export async function change(action: string, label: string, entry?: string) {
  let record = await storage()
  const token = entry || record?.token
  if (!token) throw Error('Inspect a licence first.')
  await inspect(token)
  if (!record?.pair?.privateKey || !record.pair.publicKey) {
    if (action !== 'activate') throw Error('Device key unavailable')
    record = {
      installation: crypto.randomUUID(),
      pair: await crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign', 'verify'],
      ),
    }
    await storage(record)
  }
  const nonce = crypto.randomUUID()
  const proof = await new CompactSign(
    new TextEncoder().encode(
      JSON.stringify({
        action,
        label,
        token,
        nonce,
        installation: record.installation,
        time: Date.now(),
      }),
    ),
  )
    .setProtectedHeader({ alg: 'ES256' })
    .sign(record.pair.privateKey)
  const { cert } = await post('device', {
    proof,
    publicKey: await exportJWK(record.pair.publicKey),
  })
  if (!cert) throw Error('Missing activation certificate')
  const next = { ...record, cert, token }
  const current = await validate(next, nonce)
  await storage(next)
  publish({ current })
  channel?.postMessage('changed')
  return current?.state
}
