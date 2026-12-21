import { assertCurrent, begin, discard, exclusive, getBox, putBox, readArchive } from './archive'
import { json, parse, requireValid as check } from './codec'
import {
  check as validateSnapshot,
  seal,
  unseal,
  transact,
  unlock,
  type Box,
  type Session,
  type Snapshot,
} from './storage'

const magic = 'ReconDesk/1\n'
const max = 1024 ** 3,
  limit = 32 * 1024 ** 2
const pack = (b: Box) => new Blob([b.iv, b.ciphertext])
async function unpack(blob: Blob) {
  check(blob.size >= 28 && blob.size <= limit)
  const buf = await blob.arrayBuffer()
  return { iv: new Uint8Array(buf.slice(0, 12)), ciphertext: buf.slice(12) }
}
function frame(b: Blob) {
  check(b.size <= limit)
  const prefix = new DataView(new ArrayBuffer(4))
  prefix.setUint32(0, b.size)
  return new Blob([prefix, b])
}
async function digest(blob: Blob) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
function header(meta: Session['meta'], id: string, created: number) {
  const { wrapped, salt, ...fields } = meta
  return {
    product: 'ReconDesk',
    version: 1,
    id,
    created,
    meta: {
      ...fields,
      salt: [...salt],
      wrapped: { iv: [...wrapped.iv], ciphertext: [...new Uint8Array(wrapped.ciphertext)] },
    },
  }
}
function inventory(s: Session) {
  const records = [
    { token: 'workspace', index: 0, category: 'configuration', version: 1, revision: s.meta.revision },
  ]
  for (const a of s.data.archives ?? []) {
    check(records.length + a.chunks < 50000)
    for (let index = 0; index <= a.chunks; index++)
      records.push({
        token: a.token,
        index,
        category: index ? 'graph' : 'manifest',
        version: 1,
        revision: a.revision,
      })
  }
  return records
}
type Progress = (text: string) => void
export async function backup(s: Session, progress: Progress) {
  return exclusive(async () => {
    progress('Preparing vault inventory')
    await assertCurrent(s)
    const h = new Blob([json(header(s.meta, crypto.randomUUID(), Date.now()))])
    const records = inventory(s),
      parts: Blob[] = [],
      entries = []
    let total = 0
    progress('Reading encrypted records')
    const captured = new Map<string, Blob[]>()
    for (const record of records) {
      const { token, index } = record
      const part = pack(token === 'workspace' ? s.record : await getBox(token, index))
      total += part.size
      check(total < max)
      if (!captured.has(token)) captured.set(token, [])
      captured.get(token)!.push(part)
      entries.push({ ...record, size: part.size, hash: await digest(part) })
      parts.push(frame(part))
    }
    progress('Verifying integrity')
    for (const a of s.data.archives ?? []) await readArchive(s, a, (t, i) => unpack(captured.get(t)![i]))
    progress('Generating backup')
    const raw = json({ entries, total, count: entries.length })
    check(raw.length < limit - 28)
    const manifest = await seal(s.key, raw, ['backup', await digest(h)])
    const file = new Blob([magic, frame(h), frame(pack(manifest)), ...parts], {
      type: 'application/vnd.recondesk.backup',
    })
    check(file.size <= max)
    await assertCurrent(s)
    return file
  })
}
export async function inspect(file: Blob) {
  check(file.size <= max && (await file.slice(0, magic.length).text()) === magic)
  let offset = magic.length
  async function take(cap = limit) {
    const n = new DataView(await file.slice(offset, offset + 4).arrayBuffer()).getUint32(0)
    offset += 4
    check(n > 0 && n <= cap && offset + n <= file.size)
    offset += n
    return file.slice(offset - n, offset)
  }
  const h = await take(4096),
    info: ReturnType<typeof header> = parse(new Uint8Array(await h.arrayBuffer()))
  const { meta: m, id, created } = info
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
  check(
    uuid.test(id) &&
      uuid.test(m.id) &&
      Number.isSafeInteger(created) &&
      Object.keys(m).sort().join() === 'algorithm,created,id,kdf,revision,salt,updated,version,wrapped',
  )
  check(Array.isArray(m.salt) && Array.isArray(m.wrapped.iv) && Array.isArray(m.wrapped.ciphertext))
  const meta = {
    ...m,
    salt: new Uint8Array(m.salt),
    wrapped: { iv: new Uint8Array(m.wrapped.iv), ciphertext: new Uint8Array(m.wrapped.ciphertext).buffer },
  }
  check(JSON.stringify(header(meta, id, created)) === (await h.text()))
  const manifest = await take(),
    workspace = await take()
  const snapshot: Snapshot = { meta, record: { version: 1, ...(await unpack(workspace)) } }
  validateSnapshot(snapshot)
  return {
    created,
    async verify(pass: string, progress: Progress) {
      check(!(await transact()))
      progress('Authenticating vault and manifest')
      const s = await unlock(snapshot, pass)
      const raw = await unseal(s.key, await unpack(manifest), ['backup', await digest(h)])
      const { entries, count, total } = parse(raw)
      const expected = inventory(s)
      check(Array.isArray(entries) && entries.length === count && count === expected.length)
      progress('Verifying encrypted records')
      let size = 0
      const parts = new Map<string, Blob[]>()
      for (const [i, record] of expected.entries()) {
        const part = i ? await take() : workspace
        size += part.size
        check(
          JSON.stringify(entries[i]) ===
            JSON.stringify({ ...record, size: part.size, hash: await digest(part) }),
        )
        if (!parts.has(record.token)) parts.set(record.token, [])
        parts.get(record.token)!.push(part)
      }
      check(size === total && offset === file.size)
      const { clients, templates, archives = [] } = s.data
      for (const a of archives) await readArchive(s, a, (t, i) => unpack(parts.get(t)![i]))
      return {
        created,
        id: meta.id,
        size: file.size,
        clients: clients.length,
        mappings: templates.length,
        normalizations: templates.filter((t) => t.settings).length,
        archives: new Set(archives.map((a) => a.id)).size,
        revisions: archives.length,
        install: () =>
          exclusive(async () => {
            check(!(await transact()))
            const staged: string[] = []
            try {
              for (const a of archives) {
                await begin(a.token)
                staged.push(a.token)
                for (const [i, blob] of parts.get(a.token)!.entries())
                  await putBox(a.token, i, await unpack(blob))
                await readArchive(s, a)
              }
              await transact(null, snapshot, [], staged)
            } catch (e) {
              for (const t of staged) await discard(t)
              throw e
            }
          }),
      }
    },
  }
}
