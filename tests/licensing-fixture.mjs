import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { generateKeyPair, exportJWK } from 'jose'
import worker from '../server/licensing/src/index.ts'
export async function fixture() {
  const sql = new DatabaseSync(':memory:')
  sql.exec(readFileSync('server/licensing/migrations/0001.sql', 'utf8'))
  const DB = {
    prepare(query) {
      const s = sql.prepare(query)
      return {
        bind(...args) {
          return {
            first(key) {
              const row = s.get(...args)
              return key ? row?.[key] : row
            },
            all() {
              return { results: s.all(...args) }
            },
            run() {
              return { meta: s.run(...args) }
            },
          }
        },
      }
    },
    batch(stmts) {
      sql.exec('BEGIN')
      try {
        const result = stmts.map((s) => s.run())
        sql.exec('COMMIT')
        return result
      } catch (e) {
        sql.exec('ROLLBACK')
        throw e
      }
    },
  }
  const pair = await generateKeyPair('ES256', { extractable: true })
  const keys = { test: await exportJWK(pair.publicKey) }
  const env = {
    MODE: 'PADDLE_SANDBOX',
    DB,
    APP_ORIGIN: 'http://localhost:4198',
    CHECKOUT_URL: 'https://checkout.example.org/',
    KID: 'test',
    PUBLIC_KEYS: JSON.stringify(keys),
    SIGNING_KEY: JSON.stringify(await exportJWK(pair.privateKey)),
    PERSONAL_PRICE: 'pri_one',
    PERSONAL_PRODUCT: 'pro_one',
    PROFESSIONAL_PRICE: 'pri_two',
    PROFESSIONAL_PRODUCT: 'pro_two',
    PADDLE_API_KEY: 'pdl_sdbx_apikey_fixture',
    WEBHOOK_SECRET: crypto.randomUUID(),
    SUPPORT_KEY: crypto.randomUUID(),
    PEPPER: crypto.randomUUID(),
    EMAIL_PROVIDER: 'resend',
    EMAIL_API_KEY: 'fixture',
    LICENSE_FROM_EMAIL: 'licence@example.org',
    SUPPORT_EMAIL: 'support@example.org',
  }
  const mails = [],
    pending = []
  const price = {
    id: 'pri_one',
    product_id: 'pro_one',
    unit_price: { currency_code: 'USD', amount: '3900' },
    billing_cycle: null,
    trial_period: null,
  }
  const sale = {
    id: 'txn_example',
    customer_id: 'ctm_example',
    status: 'completed',
    subscription_id: null,
    currency_code: 'USD',
    items: [{ price, quantity: 1 }],
    details: {
      totals: {
        subtotal: '3900',
        tax: '0',
        grand_total: '3900',
        currency_code: 'USD',
        balance: '0',
        discount: '0',
      },
    },
    payments: [{ status: 'captured', amount: '3900' }],
  }
  const original = global.fetch
  global.fetch = async (url, opts) => {
    if (url === 'https://api.resend.com/emails') {
      if (env.fail) return new Response('', { status: 503 })
      mails.push(JSON.parse(opts.body))
      return Response.json({})
    }
    if (url === 'https://sandbox-api.paddle.com/customers/ctm_example')
      return Response.json({ data: { email: 'test@example.org' } })
    if (url === 'https://sandbox-api.paddle.com/prices/pri_one')
      return Response.json({ data: price })
    if (url === 'https://sandbox-api.paddle.com/transactions')
      return Response.json({
        data: {
          id: sale.id,
          checkout: { url: env.CHECKOUT_URL + '?_ptxn=' + sale.id },
        },
      })
    throw Error('Unexpected network')
  }
  const ctx = {
    waitUntil(p) {
      pending.push(p)
    },
  }
  async function call(path, body, headers = {}) {
    const req = new Request('https://test.invalid/' + path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: env.APP_ORIGIN,
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
    const res = await worker.fetch(req, env, ctx)
    await Promise.all(pending.splice(0))
    return res.json()
  }
  function signature(body, time = Math.floor(Date.now() / 1000)) {
    return (
      'ts=' +
      time +
      ';h1=' +
      createHmac('sha256', env.WEBHOOK_SECRET)
        .update(time + ':' + body)
        .digest('hex')
    )
  }
  function event(
    data = sale,
    event_id = 'evt_sale',
    event_type = 'transaction.completed',
    occurred_at = '2025-01-01T00:00:00Z',
  ) {
    const body = JSON.stringify({ data, event_id, event_type, occurred_at })
    return call('webhook', body, { 'Paddle-Signature': signature(body) })
  }
  return {
    sql,
    env,
    keys,
    call,
    event,
    mails,
    sale,
    signature,
    worker,
    ctx,
    close() {
      global.fetch = original
      sql.close()
    },
  }
}
