import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import worker from '../dist/_worker.js'

const read = name => readFileSync('dist/' + name)
for (const line of read('SHA256SUMS').toString().trim().split('\n')) {
  const [digest, file] = line.split('  ')
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),digest,file)
}
const {include, exclude} = JSON.parse(read('_routes.json'))
assert.equal(include.length, 1)
assert.deepEqual(exclude, [])
const [path] = include
assert.match(path, /^\/assets\/duckdb-[\w-]+\.wasm$/)
const url = 'https://staging.invalid'+path
const env = { ASSETS:{ fetch: async input => {
  assert.equal(input,url+'.bin')
  return new Response(read(path.slice(1)+'.bin'))
}}}
for (const method of ['GET','HEAD']) {
  const response = await worker.fetch(new Request(url,{method}),env)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('content-type'),'application/wasm')
  assert.match(response.headers.get('cache-control'),/immutable/)
  if(method==='GET') assert.ok(WebAssembly.validate(await response.arrayBuffer()))
  else assert.equal(response.body,null)
}
assert.equal((await worker.fetch(new Request(url,{method:'POST'}),env)).status,405)
const missing = await worker.fetch(new Request(url),{ASSETS:{fetch:async()=>new Response('fallback',{headers:{'Content-Type':'text/html'}})}})
assert.equal(missing.status,503)
assert.equal(missing.headers.get('cache-control'),'no-store')
assert.match(read('_headers').toString(),/X-Robots-Tag: noindex/)
console.log('Verified manifest, route, worker decoding, WASM MIME, cache, HEAD and failure behavior locally')
