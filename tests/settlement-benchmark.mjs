import assert from 'node:assert/strict'
import { settlementChecks } from '../src/features/reconciliation/matching/settlements.ts'

// n ledger rows, n/2 bank rows; alternate exact and one-cent short payments.
for (const n of [1000,10000,50000,100000]) {
  const side = (count,bank) => Array.from({length:count},(_,i)=>{
    const group = bank ? i : Math.floor(i/2)
    const cents = bank ? (group%2 ? 300 : 301) : (i%2 ? 201 : 100)
    return {i,eligible:true,ref:String(group),date:'2026-01-01',
      row:{id:String(i),transactionDate:{calendar:'AD',date:'2026-01-01'},sourceRowNumber:i+1,direction:'inflow',currencyCode:'USD',
        amount:{scale:2,coefficient:String(cents),canonical:(cents/100).toFixed(2)}}}
  })
  const bankOnly = side(n/2,true), ledgerOnly = side(n,false)
  const input = {bank:{rows:bankOnly},ledger:{rows:ledgerOnly}}
  const start = performance.now()
  const results = settlementChecks({input,bankOnly,ledgerOnly})
  const elapsed = Math.round(performance.now()-start)
  assert.equal(results.length,n/2)
  assert.equal(results.filter(x=>x.exact).length,n/4)
  assert.equal(results.reduce((s,x)=>s+BigInt(x.residual.replace('.','')),0n),BigInt(n/4))
  console.log(n,elapsed,process.memoryUsage().rss,process.resourceUsage().maxRSS)
}
