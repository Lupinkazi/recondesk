import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CompactSign,
  exportJWK,
  generateKeyPair,
  calculateJwkThumbprint,
  SignJWT,
} from 'jose'
import { fixture } from './licensing-fixture.mjs'
import { sign } from '../server/licensing/src/service.ts'
import { licence, certificate, status } from '../src/licensing/policy.ts'
import { verifyWebhook } from '../server/licensing/src/provider.ts'
const email = 'test@example.org'
function suite(name, task) {
  test(name, async () => {
    const f = await fixture()
    try {
      await task(f)
    } finally {
      f.close()
    }
  })
}
suite(
  'sandbox adapter checkout, raw HMAC, catalog, repeat delivery',
  async ({ call, event, mails, sale, signature, env }) => {
    assert.ok((await call('checkout', { edition: 'Personal' })).url)
    const raw = '{"test":1}'
    for (const [s, h] of [
      [raw, 'bad'],
      [raw, signature(raw, 1234567890)],
      [raw + ' ', signature(raw)],
      [raw, signature(raw + '!')],
    ])
      await assert.rejects(
        verifyWebhook(
          new TextEncoder().encode(s).buffer,
          h,
          env.WEBHOOK_SECRET,
        ),
      )
    for (const mutate of [
      (p) => (p.product_id = 'pro_bad'),
      (p) => (p.id = 'pri_bad'),
      (p) => (p.billing_cycle = {}),
      (p) => (p.unit_price.amount = '1'),
      (p) => (p.unit_price.currency_code = 'EUR'),
    ]) {
      const t = structuredClone(sale)
      mutate(t.items[0].price)
      assert.ok((await event(t)).error)
    }
    for (const change of [
      { status: 'paid' },
      { payments: [] },
      { subscription_id: 'sub' },
      { currency_code: 'GBP' },
    ])
      assert.ok((await event({ ...sale, ...change })).error)
    assert.ok((await event()).received)
    await event()
    await event(sale, 'evt_again')
    assert.equal(mails.length, 1)
    env.MODE = 'PADDLE_LIVE'
    assert.ok((await event()).error)
  },
)
suite(
  'Professional grant follows verified catalog, not checkout input',
  async ({ sale, event, mails, keys, env }) => {
    const price = sale.items[0].price
    price.id = env.PROFESSIONAL_PRICE
    price.product_id = env.PROFESSIONAL_PRODUCT
    price.unit_price.amount = '9900'
    sale.details.totals.subtotal = '9900'
    sale.details.totals.grand_total = '9900'
    sale.payments[0].amount = '9900'
    assert.ok((await event()).received)
    const grant = await licence(mails[0].text.split('\n')[2], keys)
    assert.equal(grant.edition, 'Professional')
    assert.equal(grant.maxDeviceActivations, 3)
    assert.ok(grant.features.includes('templates'))
  },
)
suite(
  'expired recovery code and unknown purchase cannot open a session',
  async ({ call, event, mails, sql }) => {
    await event()
    const unknown = await call('recover', { email: 'unknown@example.org' })
    const known = await call('recover', { email })
    assert.deepEqual(Object.keys(unknown), Object.keys(known))
    assert.equal(mails.length, 2)
    const code = mails[1].text.split(' ')[2]
    assert.ok((await call('verify', { ...unknown, code })).error)
    sql.exec('UPDATE recovery_requests SET expires=0')
    assert.ok((await call('verify', { ...known, code })).error)
  },
)
suite(
  'only one capture for exact subtotal plus tax',
  async ({ event, sale }) => {
    sale.details.totals.grand_total = '4200'
    sale.payments[0].amount = '4200'
    assert.ok((await event()).error)
    sale.details.totals.tax = '300'
    sale.payments.push(sale.payments[0])
    assert.ok((await event()).error)
    sale.payments.pop()
    assert.ok((await event()).received)
  },
)
suite(
  'perpetual, ES256 allowlist, tampering, schema and rotation',
  async ({ event, mails, keys, env }) => {
    await event()
    const token = mails[0].text.split('\n')[2],
      p = await licence(token, keys)
    assert.equal(
      status(p, { state: 'active', device: { status: 'active' } }),
      'update-period-ended',
    )
    const parts = token.split('.')
    for (const index of [1, 2]) {
      const t = [...parts]
      t[index] = (t[index][0] === 'A' ? 'B' : 'A') + t[index].slice(1)
      await assert.rejects(licence(t.join('.'), keys))
    }
    for (const change of [
      { productId: 'other' },
      { majorVersion: 2 },
      { updatesUntil: 'bad' },
      { edition: 'Professional' },
      { features: [] },
    ]) {
      await assert.rejects(licence(await sign(env, { ...p, ...change }), keys))
    }
    for (const change of [{ aud: 'other' }, { iss: 'other' }])
      await assert.rejects(
        licence(
          await new SignJWT({ ...p, ...change })
            .setProtectedHeader({
              alg: 'ES256',
              kid: 'test',
              typ: 'license+jwt',
            })
            .sign(
              await crypto.subtle.importKey(
                'jwk',
                JSON.parse(env.SIGNING_KEY),
                { name: 'ECDSA', namedCurve: 'P-256' },
                false,
                ['sign'],
              ),
            ),
          keys,
        ),
      )
    await assert.rejects(
      licence(
        await new SignJWT(p)
          .setProtectedHeader({ alg: 'HS256', kid: 'test' })
          .sign(new Uint8Array(32)),
        keys,
      ),
    )
    const pair = await generateKeyPair('ES256', { extractable: true })
    const next = await sign(
      {
        ...env,
        KID: 'next',
        SIGNING_KEY: JSON.stringify(await exportJWK(pair.privateKey)),
      },
      p,
    )
    await assert.rejects(licence(next, keys))
    keys.next = await exportJWK(pair.publicKey)
    await licence(next, keys)
    await licence(token, keys)
  },
)
suite(
  'device proof, replay, cap, deactivation, reset, signed refund synchronization',
  async ({ call, event, mails, keys, env }) => {
    await event()
    const token = mails[0].text.split('\n')[2],
      p = await licence(token, keys)
    async function init() {
      const pair = await generateKeyPair('ES256'),
        installation = crypto.randomUUID(),
        publicKey = await exportJWK(pair.publicKey),
        thumb = await calculateJwkThumbprint(publicKey)
      return async (action = 'activate') => {
        const proof = await new CompactSign(
          new TextEncoder().encode(
            JSON.stringify({
              installation,
              action,
              label: 'Test',
              time: Date.now(),
              nonce: crypto.randomUUID(),
              token,
            }),
          ),
        )
          .setProtectedHeader({ alg: 'ES256' })
          .sign(pair.privateKey)
        const result = await call('device', { proof, publicKey })
        assert.ok((await call('device', { proof, publicKey })).error)
        assert.ok(
          (
            await call('device', {
              proof,
              publicKey: { ...publicKey, x: 'bad' },
            })
          ).error,
        )
        return result.cert
          ? certificate(result.cert, keys, p.jti, thumb)
          : result.error
      }
    }
    const a = await init(),
      b = await init(),
      c = await init()
    const start = performance.now()
    assert.equal((await a()).count, 1)
    console.log(
      'Local activation + replay and invalid proof (ms)',
      performance.now() - start,
    )
    assert.equal((await a()).count, 1)
    assert.equal((await b()).count, 2)
    assert.equal(await c(), 'activation-limit-reached')
    assert.equal((await a('deactivate')).count, 1)
    assert.equal((await c()).count, 2)
    assert.ok(
      (
        await call(
          'support',
          { id: p.jti, action: 'reset' },
          { Authorization: 'Bearer ' + env.SUPPORT_KEY },
        )
      ).reset,
    )
    assert.equal((await a('check')).device.status, 'inactive')
    assert.equal((await a()).count, 1)
    await event(
      {
        transaction_id: p.purchaseReference,
        status: 'approved',
        action: 'refund',
        type: 'full',
      },
      'evt_ref',
      'adjustment.updated',
    )
    assert.equal((await a('check')).state, 'revoked')
  },
)
suite(
  'out-of-order chargeback, reversal, pending, partial, permanent full refund',
  async ({ event, sql }) => {
    async function adjust(
      action,
      n,
      state,
      type = 'full',
      status = 'approved',
    ) {
      await event(
        { action, type, status, transaction_id: 'txn_example' },
        'evt_' + n,
        'adjustment.created',
        '2025-01-0' + n + 'T00:00:00Z',
      )
      if (state)
        assert.equal(
          sql.prepare('SELECT state FROM entitlements').get().state,
          state,
        )
    }
    await adjust('chargeback', 2)
    await event()
    await adjust('refund', 3, 'suspended', 'full', 'pending_approval')
    await adjust('chargeback_reverse', 5, 'active')
    await adjust('chargeback', 4, 'active')
    await adjust('refund', 6, 'active', 'partial')
    assert.deepEqual(
      sql
        .prepare(
          "SELECT effect FROM payment_events WHERE kind='adjustment.created' AND effect LIKE 'refund%' ORDER BY occurred",
        )
        .all()
        .map((row) => row.effect),
      ['refund_pending_full', 'refund_partial_retained'],
    )
    await adjust('refund', 7, 'revoked')
    await adjust('chargeback_reverse', 8, 'revoked')
  },
)
suite(
  'missing configuration, failed fulfilment, retry, OTP limits, recovery',
  async ({ event, env, sql, call, mails }) => {
    env.EMAIL_API_KEY = ''
    await event()
    const row = sql.prepare('SELECT * FROM licenses').get()
    assert.equal(row.delivery, 'pending')
    assert.equal(mails.length, 0)
    const retry = () => {
      sql.exec('UPDATE licenses SET lease=0')
      return call(
        'support',
        { action: 'retry', id: row.id },
        { Authorization: 'Bearer ' + env.SUPPORT_KEY },
      )
    }
    env.EMAIL_API_KEY = 'test'
    env.fail = true
    assert.ok((await retry()).error)
    env.fail = false
    assert.ok((await retry()).sent)
    for (let i = 0; i < 2; i++) {
      const { id } = await call('recover', { email }),
        code = mails.at(-1).text.split(' ')[2]
      if (!i) {
        for (let j = 0; j < 5; j++) await call('verify', { id, code: 'wrong' })
        assert.ok((await call('verify', { id, code })).error)
        continue
      }
      const { session } = await call('verify', { id, code })
      assert.ok(session)
      assert.ok((await call('verify', { id, code })).error)
      assert.ok((await call('resend', { session })).sent)
      assert.ok((await call('devices', { session })).devices)
    }
    const expired = await call('recover', { email })
    const code = mails.at(-1).text.split(' ')[2]
    sql.exec('UPDATE recovery_requests SET expires=0')
    assert.ok((await call('verify', { id: expired.id, code })).error)
    assert.ok((await call('recover', { email })).error)
    assert.ok((await call('recover', { email: 'unknown@example.org' })).id)
  },
)

suite('sandbox checkout rejects unsafe destinations before creating a transaction', async ({ env, call, mails }) => {
  const original = global.fetch
  let requests = 0
  global.fetch = async (...args) => { requests++; return original(...args) }
  try {
    env.APP_ORIGIN = 'https://workspace.example.org'
    for (const url of ['https://workspace.example.org/pay', 'http://pay.example.org/',
      'https://user@pay.example.org/', 'https://pay.example.org/?_ptxn=txn_other', 'https://pay.example.org/#fragment']) {
      env.CHECKOUT_URL = url
      assert.ok((await call('checkout', { edition:'Personal' })).error)
    }
    assert.equal(requests,0)
    env.CHECKOUT_URL = 'https://pay.example.org/checkout'
    for (const suffix of ['/wrong?_ptxn=txn_example','/checkout?_ptxn=txn_example&_ptxn=txn_other','/checkout?_ptxn=txn_other']) {
      global.fetch = async (url,options) => url.endsWith('/transactions')
        ? Response.json({data:{ id:'txn_example',checkout:{url:'https://pay.example.org'+suffix} }})
        : original(url,options)
      assert.ok((await call('checkout', { edition:'Personal' })).error)
    }
    assert.equal(mails.length,0)
  } finally { global.fetch = original }
})
