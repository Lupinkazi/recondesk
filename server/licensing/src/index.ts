import {
  jwtVerify,
  calculateJwkThumbprint,
  compactVerify,
  importJWK,
  type JWK,
} from 'jose'
import { licence, type Device } from '../../../src/licensing/policy.ts'
import { paddle, requireValid, type Env } from './provider.ts'
import {
  configured,
  deliver,
  digest,
  mail,
  now,
  processEvent,
  sign,
  type Row,
} from './service.ts'

async function rate(e: Env, scope: string, max: number) {
  const expiry = Math.floor(Date.now() / 600000) + 1
  const row = await e.DB.prepare(
    'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n',
  )
    .bind(await digest(e, scope + ':' + expiry), expiry * 600000)
    .first<{ n: number }>()
  requireValid(row && row.n <= max)
}
async function device(e: Env, proof: string, key: JWK) {
  requireValid(key.kty === 'EC' && key.crv === 'P-256' && !key.d)
  const thumb = await calculateJwkThumbprint(key)
  const { payload } = await compactVerify(
    proof,
    await importJWK(key, 'ES256'),
    { algorithms: ['ES256'] },
  )
  const { action, installation, label, token, time, nonce } = JSON.parse(
    new TextDecoder().decode(payload),
  )
  requireValid(
    ['activate', 'check', 'rename', 'deactivate'].includes(action) &&
      typeof label === 'string' &&
      label.length <= 40 &&
      typeof time === 'number' &&
      Math.abs(time - Date.now()) < 120000 &&
      /^[a-f0-9-]{36}$/.test(installation) &&
      /^[a-f0-9-]{36}$/.test(nonce),
  )
  const p = await licence(token, JSON.parse(e.PUBLIC_KEYS)),
    id = p.jti,
    db = e.DB
  const row = await db
    .prepare('SELECT * FROM entitlements WHERE id=?')
    .bind(id)
    .first<Row>()
  requireValid(
    row && JSON.parse(row.claims).purchaseReference === p.purchaseReference,
  )
  const hash = await digest(e, installation),
    checked = now()
  await db
    .prepare('INSERT INTO proofs VALUES(?,?)')
    .bind(nonce, time + 120000)
    .run()
  if (action === 'activate' && row.state === 'active') {
    // Serialize competing requests for the last slot in one conditional write.
    await db
      .prepare(
        `INSERT INTO activations SELECT ?,id,?,?,?,'active',?,? FROM entitlements WHERE id=? AND state='active'
 AND (SELECT count(*) FROM activations WHERE license=? AND status='active' AND thumb<>?)<cap
 ON CONFLICT(license,thumb) DO UPDATE SET status='active',checked=excluded.checked WHERE installation=excluded.installation`,
      )
      .bind(
        crypto.randomUUID(),
        thumb,
        hash,
        label || 'This browser',
        checked,
        checked,
        id,
        id,
        thumb,
      )
      .run()
  }
  const d = await db
    .prepare(
      `UPDATE activations SET checked=?,label=CASE WHEN ?='rename' THEN ? ELSE label END,status=CASE WHEN ?='deactivate' THEN 'inactive' ELSE status END WHERE license=? AND thumb=? AND installation=? RETURNING id,label,created,checked,status`,
    )
    .bind(checked, action, label, action, id, thumb, hash)
    .first<Device>()
  if (action === 'activate' && row.state === 'active' && d?.status !== 'active')
    return { error: 'activation-limit-reached' }
  if (!d)
    return { error: row.state === 'active' ? 'Unknown device' : row.state }
  const count = await db
    .prepare(
      "SELECT count(*) AS n FROM activations WHERE license=? AND status='active'",
    )
    .bind(id)
    .first<number>('n')
  return {
    cert: await sign(
      e,
      {
        statusVersion: 1,
        license: id,
        device: d,
        state: row.state,
        count,
        thumb,
        nonce,
      },
      'device+jwt',
    ),
  }
}
async function handle(req: Request, e: Env, ctx: ExecutionContext) {
  const path = new URL(req.url).pathname,
    provider = paddle(e),
    db = e.DB
  requireValid(
    req.method === 'POST' &&
      Number(req.headers.get('content-length')) <= 262144,
  )
  const raw = await req.arrayBuffer()
  requireValid(raw.byteLength <= 262144)
  if (path === '/webhook') {
    await processEvent(
      e,
      provider,
      raw,
      req.headers.get('Paddle-Signature') || '',
      ctx,
    )
    return { received: true }
  }
  requireValid(
    raw.byteLength < 24576 &&
      req.headers.get('content-type') === 'application/json',
  )
  const b = JSON.parse(new TextDecoder().decode(raw))
  if (path === '/support') {
    requireValid(
      e.SUPPORT_KEY?.length >= 32 &&
        (await digest(e, req.headers.get('Authorization') || '')) ===
          (await digest(e, 'Bearer ' + e.SUPPORT_KEY)),
    )
    requireValid(['retry', 'reset'].includes(b.action))
    await db
      .prepare('INSERT INTO support(id,license,action) VALUES(?,?,?)')
      .bind(crypto.randomUUID(), b.id, b.action)
      .run()
    if (b.action === 'retry') return { sent: await deliver(e, provider, b.id) }
    await db
      .prepare("UPDATE activations SET status='inactive' WHERE license=?")
      .bind(b.id)
      .run()
    return { reset: true }
  }
  requireValid(req.headers.get('Origin') === e.APP_ORIGIN)
  await rate(e, 'ip:' + req.headers.get('CF-Connecting-IP'), 40)
  if (path === '/checkout') {
    requireValid(
      configured(e) && e.WEBHOOK_SECRET && JSON.parse(e.PUBLIC_KEYS)[e.KID],
    )
    await jwtVerify(
      await sign(e, { test: true }, 'probe+jwt'),
      await importJWK(JSON.parse(e.PUBLIC_KEYS)[e.KID], 'ES256'),
      { algorithms: ['ES256'] },
    )
    return { url: await provider.checkout(b.edition) }
  }
  if (path === '/device') return device(e, b.proof, b.publicKey)
  if (path === '/recover') {
    const email = b.email.trim().toLowerCase()
    requireValid(
      email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    )
    const hash = await digest(e, email)
    await rate(e, 'email:' + hash, 3)
    const id = crypto.randomUUID()
    const row = await db
      .prepare(
        "SELECT id FROM licenses WHERE email_hash=? AND (?='' OR txn=?) ORDER BY rowid DESC LIMIT 1",
      )
      .bind(hash, b.reference || '', b.reference || '')
      .first<Row>()
    const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    await db
      .prepare(
        'INSERT INTO recovery_requests(id,license,digest,expires) VALUES(?,?,?,?)',
      )
      .bind(
        id,
        row?.id ?? null,
        await digest(e, id + code),
        Date.now() + 600000,
      )
      .run()
    if (row)
      ctx.waitUntil(
        mail(
          e,
          email,
          'ReconDesk recovery code',
          'Your code: ' + code + ' (10 minutes). Never share it.',
          id,
        ).catch(() => undefined),
      )
    return { id }
  }
  if (path === '/verify') {
    const session = crypto.randomUUID(),
      hash = await digest(e, b.id + b.code)
    const row = await db
      .prepare(
        `UPDATE recovery_requests SET attempts=attempts+1,used=(digest=?),session=CASE WHEN digest=? THEN ? END WHERE id=? AND used=0 AND attempts<5 AND expires>? AND license IS NOT NULL RETURNING used`,
      )
      .bind(hash, hash, await digest(e, session), b.id, Date.now())
      .first<{ used: number }>()
    requireValid(row?.used)
    return { session }
  }
  const id = await db
    .prepare(
      'SELECT license FROM recovery_requests WHERE session=? AND used=1 AND expires>?',
    )
    .bind(await digest(e, b.session), Date.now())
    .first<string>('license')
  requireValid(id)
  if (path === '/resend') {
    await rate(e, 'resend:' + id, 3)
    requireValid(await deliver(e, provider, id, crypto.randomUUID()))
    return { sent: true }
  }
  if (path === '/remove')
    await db
      .prepare(
        "UPDATE activations SET status='inactive' WHERE license=? AND id=?",
      )
      .bind(id, b.device)
      .run()
  else if (path === '/reset')
    await db
      .prepare(
        "INSERT INTO support(id,license,action) VALUES(?,?,'reset requested')",
      )
      .bind(crypto.randomUUID(), id)
      .run()
  else requireValid(path === '/devices')
  return {
    devices: (
      await db
        .prepare(
          'SELECT id,label,created,checked,status FROM activations WHERE license=?',
        )
        .bind(id)
        .all()
    ).results,
  }
}
export default {
  async fetch(req: Request, e: Env, ctx: ExecutionContext) {
    const headers = {
      'Access-Control-Allow-Origin': e.APP_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 
    }
    if (req.method === 'OPTIONS') return new Response(null, { headers })
    try {
      return Response.json(await handle(req, e, ctx), { headers })
    } catch {
      return Response.json(
        { error: 'Request failed. Check settings or try again later.' },
        { headers, status: 400 },
      )
    }
  },
  async scheduled(_event: ScheduledController, e: Env) {
    for (const table of ['limits', 'proofs', 'recovery_requests'])
      await e.DB.prepare('DELETE FROM ' + table + ' WHERE expires<?')
        .bind(Date.now())
        .run()
  },
}
