// Local wall time with SQLite and mocked provider traffic, not Workers CPU.
import { fixture } from './licensing-fixture.mjs'
import { CompactSign, exportJWK, generateKeyPair } from 'jose'
import assert from 'node:assert/strict'
const f = await fixture()
async function measure(name, task) {
  const times = []
  for (let n = 0; n < 20; n++) {
    const start = performance.now()
    await task(n)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  console.log(
    name,
    'median / p95 ms:',
    times[9].toFixed(2),
    times[18].toFixed(2),
  )
}
try {
  await measure('webhook + fulfilment', async (n) =>
    assert.ok(
      (await f.event({ ...f.sale, id: 'txn_' + n }, 'evt_' + n)).received,
    ),
  )
  const token = f.mails[0].text.split('\n')[2]
  const pair = await generateKeyPair('ES256'),
    publicKey = await exportJWK(pair.publicKey),
    installation = crypto.randomUUID()
  await measure('activate / repeat including client proof', async () => {
    const proof = await new CompactSign(
      new TextEncoder().encode(
        JSON.stringify({
          token,
          label: 'Fixture',
          nonce: crypto.randomUUID(),
          time: Date.now(),
          installation,
          action: 'activate',
        }),
      ),
    )
      .setProtectedHeader({ alg: 'ES256' })
      .sign(pair.privateKey)
    assert.ok((await f.call('device', { proof, publicKey })).cert)
  })
  await measure('recovery request (unknown)', async (n) =>
    assert.ok(
      (await f.call('recover', { email: 'user' + n + '@example.org' })).id,
    ),
  )
} finally {
  f.close()
}
