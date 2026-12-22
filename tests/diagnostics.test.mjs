import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnosticReport } from '../src/app/diagnostics.ts'

test('local diagnostics serialize only capability flags and reviewed cache states', () => {
  const sensitive = 'private-marker'
  const input = { secureContext:true, online:false, webCrypto:true, worker:sensitive,
    filename:sensitive, logs:[sensitive], url:sensitive, installation:sensitive }
  const report = diagnosticReport(input,{asset:sensitive})
  assert.deepEqual(report, {schema:1, secureContext:true, online:false, webAssembly:false,
    worker:false,webCrypto:true,indexedDB:false,controlled:false,matchingAssets:'unknown'})
  for(const state of ['present','missing']) assert.equal(diagnosticReport(input,state).matchingAssets,state)
  assert.ok(!JSON.stringify(report).includes(sensitive))
})
