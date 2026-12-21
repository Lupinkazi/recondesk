import { plans, policy, type Edition } from '../../../src/licensing/policy.ts'
export interface Env {
  DB: D1Database
  MODE: 'DEVELOPMENT' | 'PADDLE_SANDBOX' | 'PADDLE_LIVE'
  APP_ORIGIN: string
  CHECKOUT_URL: string
  PERSONAL_PRICE: string
  PERSONAL_PRODUCT: string
  PROFESSIONAL_PRICE: string
  PROFESSIONAL_PRODUCT: string
  PADDLE_API_KEY: string
  WEBHOOK_SECRET: string
  EMAIL_PROVIDER: string
  EMAIL_API_KEY: string
  LICENSE_FROM_EMAIL: string
  SUPPORT_EMAIL: string
  SIGNING_KEY: string
  KID: string
  PUBLIC_KEYS: string
  PEPPER: string
  SUPPORT_KEY: string
}
export function requireValid(value: unknown): asserts value {
  if (!value) throw new Error('Invalid request')
}
export const bytes = (s: string) => new TextEncoder().encode(s)
export async function verifyWebhook(
  raw: ArrayBuffer,
  header: string,
  secret: string,
) {
  requireValid(secret && /^ts=\d{10}(;h1=[\da-f]{64})+$/.test(header))
  const [time, ...sigs] = header.split(';').map((v) => v.split('=')[1])
  requireValid(Math.abs(Math.floor(Date.now() / 1000) - Number(time)) <= 5)
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  const input = new Uint8Array([...bytes(time + ':'), ...new Uint8Array(raw)])
  for (const sig of sigs)
    if (
      await crypto.subtle.verify(
        'HMAC',
        key,
        Uint8Array.from(sig.match(/../g)!, (x) => parseInt(x, 16)),
        input,
      )
    )
      return
  throw Error('Invalid signature')
}
type Price = {
  id: string
  product_id: string
  billing_cycle: null
  trial_period: null
  unit_price: { amount: string; currency_code: string }
}
type Transaction = {
  id: string
  status: string
  customer_id: string
  subscription_id: null
  currency_code: string
  items: { quantity: number; price: Price }[]
  details: {
    totals: {
      subtotal: string
      tax: string
      discount: string
      balance: string
      grand_total: string
      currency_code: string
    }
  }
  payments: { status: string; amount: string }[]
  checkout: { url: string }
}
type PaymentEvent = {
  event: string
  kind: string
  occurred: string
  txn: string
  effect: string
  purchase?: { edition: Edition; customer: string; email: string }
}
export interface PaymentProviderAdapter<T = unknown> {
  name: string
  catalog: (edition: Edition) => { product: string; price: string }
  checkout: (edition: Edition) => Promise<string>
  verifyPurchase(data: T): Edition
  webhook: (raw: ArrayBuffer, signature: string) => Promise<PaymentEvent>
  email: (customer: string) => Promise<string>
}
export function paddle(e: Env): PaymentProviderAdapter<Transaction> {
  requireValid(e.MODE === 'PADDLE_SANDBOX')
  async function api<T>(path: string, body?: unknown): Promise<T> {
    requireValid(e.PADDLE_API_KEY?.startsWith('pdl_sdbx_apikey_'))
    const r = await fetch('https://sandbox-api.paddle.com/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + e.PADDLE_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      redirect: 'error',
    })
    requireValid(r.ok)
    return ((await r.json()) as { data: T }).data
  }
  function catalog(edition: Edition) {
    requireValid(
      Object.hasOwn(plans, edition) &&
        e.PERSONAL_PRICE !== e.PROFESSIONAL_PRICE &&
        e.PERSONAL_PRODUCT !== e.PROFESSIONAL_PRODUCT,
    )
    const [product, price] =
      edition === 'Personal'
        ? [e.PERSONAL_PRODUCT, e.PERSONAL_PRICE]
        : [e.PROFESSIONAL_PRODUCT, e.PROFESSIONAL_PRICE]
    requireValid(
      /^pro_[a-z0-9]+$/.test(product) && /^pri_[a-z0-9]+$/.test(price),
    )
    return { product, price }
  }
  function match(p: Price) {
    const edition = (Object.keys(plans) as Edition[]).find(
      (k) => catalog(k).price === p.id && catalog(k).product === p.product_id,
    )
    requireValid(
      edition &&
        p.billing_cycle === null &&
        p.trial_period === null &&
        p.unit_price.amount === String(plans[edition].price * 100) &&
        p.unit_price.currency_code === policy.currency,
    )
    return edition
  }
  function verifyPurchase(t: Transaction) {
    const totals = t.details.totals
    const captures = t.payments.filter(
      (payment) => payment.status === 'captured',
    )
    requireValid(
      t.status === 'completed' &&
        t.subscription_id === null &&
        t.currency_code === policy.currency &&
        t.items.length === 1 &&
        t.items[0].quantity === 1 &&
        totals.discount === '0' &&
        totals.balance === '0' &&
        totals.currency_code === policy.currency &&
        typeof totals.tax === 'string' &&
        /^\d{1,12}$/.test(totals.tax) &&
        totals.grand_total ===
          String(Number(totals.subtotal) + Number(totals.tax)) &&
        captures.length === 1 &&
        captures[0].amount === totals.grand_total,
    )
    requireValid(totals.subtotal === t.items[0].price.unit_price.amount)
    return match(t.items[0].price)
  }
  async function email(id: string) {
    requireValid(/^ctm_[a-z0-9]+$/.test(id))
    return (await api<{ email: string }>('customers/' + id)).email
      .trim()
      .toLowerCase()
  }
  return {
    name: 'paddle-sandbox',
    catalog,
    verifyPurchase,
    email,
    async checkout(edition) {
      const { price } = catalog(edition)
      const target = new URL(e.CHECKOUT_URL)
      requireValid(
        target.protocol === 'https:' &&
          !target.username && !target.password && !target.hash && !target.search &&
          target.origin !== new URL(e.APP_ORIGIN).origin,
      )
      requireValid(match(await api<Price>('prices/' + price)) === edition)
      const t = await api<Transaction>('transactions', {
        items: [{ price_id: price, quantity: 1 }],
        checkout: { url: e.CHECKOUT_URL },
      })
      const url = new URL(t.checkout.url)
      requireValid(
        url.origin === target.origin && url.pathname === target.pathname &&
          !url.username && !url.password && !url.hash &&
          /^txn_[a-z0-9]+$/.test(t.id) &&
          url.searchParams.getAll('_ptxn').length === 1 &&
          url.searchParams.get('_ptxn') === t.id,
      )
      return url.href
    },
    async webhook(raw, signature) {
      await verifyWebhook(raw, signature, e.WEBHOOK_SECRET)
      const {
        event_id: event,
        event_type: kind,
        occurred_at,
        data,
      } = JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(raw))
      const occurred = new Date(occurred_at).toISOString()
      requireValid(/^evt_[a-z0-9]+$/.test(event))
      if (kind === 'transaction.completed') {
        const edition = verifyPurchase(data)
        requireValid(/^txn_[a-z0-9]+$/.test(data.id))
        return {
          event,
          kind,
          occurred,
          txn: data.id,
          effect: 'paid',
          purchase: {
            edition,
            customer: data.customer_id,
            email: await email(data.customer_id),
          },
        }
      }
      requireValid(
        ['adjustment.created', 'adjustment.updated'].includes(kind) &&
          /^txn_[a-z0-9]+$/.test(data.transaction_id),
      )
      // Preserve non-revoking refund decisions in the event audit trail.
      let effect = 'record'
      if (data.action === 'refund') {
        requireValid(['full', 'partial'].includes(data.type))
        if (data.status === 'pending_approval')
          effect = 'refund_pending_' + data.type
        if (data.status === 'rejected') effect = 'refund_rejected_' + data.type
        if (data.status === 'approved') effect = 'refund_partial_retained'
      }
      if (data.status === 'approved') {
        if (
          data.action === 'refund' &&
          (data.type === 'full' ||
            (data.type === 'partial' && policy.partialRefund === 'revoke'))
        )
          effect = 'refund'
        if (['chargeback', 'chargeback_reverse'].includes(data.action))
          effect = data.action
      }
      return { event, kind, occurred, txn: data.transaction_id, effect }
    },
  }
}
