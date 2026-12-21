// Postorder graph stream. References preserve identity used by review and matching.
export function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid archive or backup')
}
const encoder = new TextEncoder()
export const json = (x: unknown) => encoder.encode(JSON.stringify(x))
export const parse = (bytes: Uint8Array) => JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(bytes))
export function* serialize(root: object) {
  const seen = new WeakMap<object, number>()
  let id = 0
  function* visit(x: unknown): Generator<string, unknown> {
    if (x === undefined) return ['u']
    if (typeof x === 'bigint') return ['b', String(x)]
    if (Number.isNaN(x)) return ['nan'] // Ineligible matching rows have no calendar day.
    if (Object.is(x, -0)) return ['z']
    if (!x || typeof x !== 'object') {
      requireValid(x === null || typeof x === 'boolean' || typeof x === 'string' || Number.isFinite(x))
      return x
    }
    if (x instanceof Date) {
      requireValid(Number.isFinite(+x))
      return ['d', +x]
    }
    if (x instanceof Uint8Array || x instanceof ArrayBuffer) {
      const bytes = x instanceof ArrayBuffer ? new Uint8Array(x) : x
      const blocks: string[] = []
      for (let i = 0; i < bytes.length; i += 16384)
        blocks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 16384))))
      return [x instanceof ArrayBuffer ? 'buffer' : 'bytes', yield* visit(blocks)]
    }
    if (seen.has(x)) return ['r', seen.get(x)]
    const kind = Array.isArray(x) ? 'a' : x instanceof Map ? 'm' : x instanceof Set ? 's' : 'o'
    requireValid(kind !== 'o' || Object.getPrototypeOf(x) === Object.prototype)
    const items = kind === 'o' ? Object.entries(x) : (x as Iterable<unknown>)
    const n = id++
    let page: unknown[] = []
    for (const item of items) {
      if (kind === 'o' || kind === 'm') {
        const [k, v] = item as [unknown, unknown]
        page.push([yield* visit(k), yield* visit(v)])
      } else page.push(yield* visit(item))
      if (page.length === 750) {
        yield JSON.stringify([n, kind, page])
        page = []
      }
    }
    yield JSON.stringify([n, kind, page])
    seen.set(x, n)
    return ['r', n]
  }
  let lines: string[] = [],
    size = 0
  for (const line of visit(root)) {
    requireValid(line.length <= 2000000)
    if (size + line.length > 500000 && lines.length) {
      yield encoder.encode(lines.join('\n'))
      lines = []
      size = 0
    }
    lines.push(line)
    size += line.length + 1
  }
  if (lines.length) yield encoder.encode(lines.join('\n'))
}
export function reader() {
  const nodes: unknown[] = []
  function value(x: unknown): unknown {
    if (!Array.isArray(x)) {
      requireValid(typeof x !== 'object' || x === null)
      return x
    }
    const [tag, v] = x
    if (tag === 'r' && Number.isSafeInteger(v) && nodes[v]) return nodes[v]
    if (tag === 'bytes' || tag === 'buffer') {
      const blocks = value(v)
      requireValid(Array.isArray(blocks) && blocks.every((b) => typeof b === 'string' && b.length <= 21848))
      const parts = blocks.map((b) => atob(b))
      const bytes = new Uint8Array(parts.reduce((n, b) => n + b.length, 0))
      let offset = 0
      for (const part of parts) for (let i = 0; i < part.length; i++) bytes[offset++] = part.charCodeAt(i)
      return tag === 'bytes' ? bytes : bytes.buffer
    }
    if (tag === 'd' && Number.isFinite(v)) return new Date(v)
    if (tag === 'b' && typeof v === 'string') return BigInt(v)
    if (tag === 'u') return undefined
    if (tag === 'nan') return NaN
    if (tag === 'z') return -0
    throw Error('Unexpected archive tag')
  }
  return {
    push(bytes: Uint8Array) {
      for (const line of new TextDecoder('utf8', { fatal: true }).decode(bytes).split('\n')) {
        const [i, k, page] = JSON.parse(line)
        requireValid(
          Number.isInteger(i) && i >= 0 && i < 20000000 && Array.isArray(page) && page.length <= 750,
        )
        requireValid(['a', 'm', 's', 'o'].includes(k))
        const obj = (nodes[i] ??= k === 'a' ? [] : k === 'm' ? new Map() : k === 's' ? new Set() : {})
        for (const item of page) {
          if (k === 'a' && Array.isArray(obj)) obj.push(value(item))
          else if (k === 's' && obj instanceof Set) obj.add(value(item))
          else if (k === 'm' && obj instanceof Map) obj.set(value(item[0]), value(item[1]))
          else {
            const key = value(item[0])
            requireValid(k === 'o' && typeof key === 'string' && !Object.hasOwn(obj, key))
            Object.defineProperty(obj, key, {
              value: value(item[1]),
              enumerable: true,
              writable: true,
              configurable: true,
            })
          }
        }
      }
    },
    finish: () => nodes[0],
  }
}
