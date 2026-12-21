import { SignJWT, importJWK, base64url } from 'jose'
import {
  issuer,
  audience,
  plans,
  major,
  product,
  updates,
  licence,
  type Licence,
} from '../../../src/licensing/policy.ts'
import {
  bytes,
  requireValid,
  type Env,
  type PaymentProviderAdapter,
} from './provider.ts'
export type Row = {
  id: string
  customer: string
  claims: string
  state: string
  email_hash: string
}
export const now = () => new Date().toISOString()
export async function digest(e: Env, value: string) {
  requireValid(e.PEPPER?.length >= 32)
  const k = await crypto.subtle.importKey(
    'raw',
    bytes(e.PEPPER),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return base64url.encode(
    new Uint8Array(await crypto.subtle.sign('HMAC', k, bytes(value))),
  )
}
export async function sign(
  e: Env,
  claims: Record<string, unknown>,
  typ = 'license+jwt',
) {
  requireValid(e.KID)
  return new SignJWT(claims)
    .setIssuer(issuer)
    .setAudience(audience)
    .setProtectedHeader({ kid: e.KID, alg: 'ES256', typ })
    .sign(await importJWK(JSON.parse(e.SIGNING_KEY), 'ES256'))
}
export function configured(e: Env) {
  return (
    e.EMAIL_PROVIDER === 'resend' &&
    e.EMAIL_API_KEY &&
    e.LICENSE_FROM_EMAIL &&
    e.SUPPORT_EMAIL
  )
}
export async function mail(
  e: Env,
  to: string,
  subject: string,
  text: string,
  id: string,
) {
  requireValid(configured(e))
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + e.EMAIL_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
    },
    body: JSON.stringify({
      from: e.LICENSE_FROM_EMAIL,
      to: [to],
      subject,
      text,
    }),
    redirect: 'error',
  })
  requireValid(r.ok)
}
export async function deliver(
  e: Env,
  provider: PaymentProviderAdapter,
  id: string,
  resend?: string,
) {
  const row = resend
    ? await e.DB.prepare(
        "SELECT * FROM entitlements WHERE id=? AND state='active'",
      )
        .bind(id)
        .first<Row>()
    : await e.DB.prepare(
        "UPDATE licenses SET lease=? WHERE id=? AND delivery='pending' AND lease<? AND id IN(SELECT id FROM entitlements WHERE id=? AND state='active') RETURNING *",
      )
        .bind(Date.now() + 60000, id, Date.now(), id)
        .first<Row>()
  if (!row) return false
  const to = await provider.email(row.customer)
  requireValid(row.email_hash === (await digest(e, to)))
  const token = await sign(e, JSON.parse(row.claims))
  const p = await licence(token, JSON.parse(e.PUBLIC_KEYS))
  await mail(
    e,
    to,
    'ReconDesk ' + p.edition + ' licence',
    `One-time purchase • ReconDesk ${p.edition} v${p.majorVersion}. Updates through ${p.updatesUntil}. Up to ${p.maxDeviceActivations} browser installations.
Open ${e.APP_ORIGIN}/?page=license and paste this token. Inspect, then activate online. Keep the token private.
${token}

Support: ${e.SUPPORT_EMAIL}`,
    resend || id,
  )
  await e.DB.prepare("UPDATE licenses SET delivery='sent' WHERE id=?")
    .bind(id)
    .run()
  return true
}
export async function processEvent(
  e: Env,
  provider: PaymentProviderAdapter,
  raw: ArrayBuffer,
  header: string,
  ctx: ExecutionContext,
) {
  const { event, kind, occurred, txn, effect, purchase } =
    await provider.webhook(raw, header)
  const statements = [
    e.DB.prepare(
      'INSERT INTO payment_events(event,kind,occurred,txn,effect) VALUES(?,?,?,?,?) ON CONFLICT(event) DO NOTHING',
    ).bind(event, kind, occurred, txn, effect),
  ]
  if (purchase) {
    const { edition, customer, email } = purchase,
      plan = plans[edition],
      id = crypto.randomUUID()
    const claims: Licence = {
      jti: id,
      edition,
      features: plan.features,
      productId: product,
      majorVersion: major,
      entitlementVersion: 1,
      maxDeviceActivations: plan.devices,
      purchasedAt: occurred,
      issuedAt: now(),
      updatesUntil: updates(occurred),
      perpetual: true,
      purchaseProvider: provider.name,
      purchaseReference: txn,
      tokenSchemaVersion: 1,
    }
    statements.push(
      e.DB.prepare(
        'INSERT INTO licenses(id,txn,customer,email_hash,claims,cap) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM payment_events WHERE event=? AND txn=?) ON CONFLICT(txn) DO NOTHING',
      ).bind(
        id,
        txn,
        customer,
        await digest(e, email),
        JSON.stringify(claims),
        plan.devices,
        event,
        txn,
      ),
    )
    const result = await e.DB.batch(statements)
    if (result[1].meta.changes)
      ctx.waitUntil(deliver(e, provider, id).catch(() => false))
  } else await statements[0].run()
}
