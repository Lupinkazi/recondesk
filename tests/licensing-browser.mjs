import { fixture } from './licensing-fixture.mjs'
import { build, preview } from 'vite'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
const f = await fixture()
await f.event()
const token = f.mails[0].text.split('\n')[2]
const restriction = process.env.RECON_RESTRICTION
let adjusted = false
let childProcess
const api = createServer(async (req, res) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const response = await f.worker.fetch(
    new Request('http://localhost:4199' + req.url, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
    f.env,
    f.ctx,
  )
  if (restriction && !adjusted && req.url === '/device' && req.method === 'POST' && response.ok) {
    adjusted = true
    await f.event({transaction_id:f.sale.id,status:'approved',action:restriction==='revoked'?'refund':'chargeback',type:'full'},'evt_adjust','adjustment.created','2025-01-02T00:00:00Z')
  }
  if (req.url === '/recover' && req.method === 'POST')
    childProcess.stdin.write(f.mails.at(-1).text.split(' ')[2] + '\n')
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(await response.text())
})
api.listen(4199, 'localhost')
const config = {
  mode: 'test',
  logLevel: 'error',
  build: { outDir: 'node_modules/.tmp/licensing-browser' },
  preview: { port: 4198, strictPort: true },
}
process.env.VITE_LICENSE_API = 'http://localhost:4199'
process.env.VITE_LICENSE_KEYS = f.env.PUBLIC_KEYS
await build(config)
const server = await preview(config)
try {
  const child = spawn('python', [restriction ? 'tests/archive_browser.py' : 'tests/licensing_browser.py'], {
    env: restriction ? {...process.env,RECON_URL:'http://localhost:4198',RECON_JOURNEY:'1'} : process.env,
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  childProcess = child
  child.stdin.write(token + '\n')
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 1
} finally {
  api.close()
  server.httpServer.close()
  f.close()
}
