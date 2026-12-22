import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv } from '../src/features/reconciliation/import/csv.ts'
import { normalize } from '../src/features/reconciliation/normalization/engine.ts'
import { defaults } from '../src/features/reconciliation/normalization/values.ts'

// Hypotheses for manual export mapping, NOT captures or vendor certification.
for (const [vendor,header,date,format,split,currency] of [
  ['QuickBooks','Date,Description,Amount','04/03/2026','MM/DD/YYYY',false,'USD'],
  ['Xero','Date,Reference,Amount','03/04/2026','DD/MM/YYYY',false,'AUD'],
  ['Sage','Date,Details,Debit,Credit','03/04/2026','DD/MM/YYYY',true,'GBP'],
  ['Tally','Date,Particulars,Debit,Credit','03-04-2026','DD-MM-YYYY',true,'INR'],
  ['Zoho Books','Date,Reference,Withdrawals,Deposits','2026-04-03','YYYY-MM-DD',true,'CAD'],
]) test(vendor+' synthetic flat CSV only: reviewed cash signs and cents',()=>{
  const text = [header,date+',A,'+(split?'10.02,':'-10.02'),date+',B,'+(split?',':'')+'11.03'].join('\n')
  const data = parseCsv(new TextEncoder().encode(text).buffer,'comma')
  const mapping = {version:1,datasetId:vendor,header:{kind:'header',sourceRow:1},
    core:{transactionDate:'column-0',description:'column-1'},
    amount:split?{kind:'debit-credit',debit:'column-2',credit:'column-3'}:{kind:'single',amount:'column-2'}}
  const result = normalize({...data,id:vendor,role:'accounting-ledger'},{confirmed:true,mapping},
    {...defaults,calendar:'AD',format,profile:'International',accepted:true,fallback:currency,
      convention:split?'Debit outflow':'Positive inflow'},1)
  assert.equal(result.counts.ready,2)
  assert.deepEqual(result.rows.map(r=>[r.transactionDate.date,r.currencyCode,r.direction,r.amount.scale,r.amount.coefficient.replace(/^-/,'')]),
    [['2026-04-03',currency,'outflow',2,'1002'],['2026-04-03',currency,'inflow',2,'1103']])
  assert.equal(result.rows.reduce((s,r)=>s+(r.direction==='inflow'?1n:-1n)*BigInt(r.amount.coefficient.replace(/^-/,'')),0n),101n)
})
