import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv } from '../src/features/reconciliation/import/csv.ts'
import { openWorkbook, readSheet } from '../src/features/reconciliation/import/xlsx.ts'
import { fixture } from './workbook.mjs'
import { identify, aliases } from '../src/features/reconciliation/mapping/fields.ts'
import { rankHeaders, sourceColumns, headerIssue } from '../src/features/reconciliation/mapping/detection.ts'
import { initial, configure, edit, assign, changeMode, validate, applySuggestions, suggest, preview, confirm } from '../src/features/reconciliation/mapping/mapping.ts'

const csv = (text,id='bank') => ({...parseCsv(new TextEncoder().encode(text).buffer), id,
  role:id==='bank'?'bank-statement':'accounting-ledger'})
const header = (sourceRow=1) => ({kind:'header',sourceRow})
const none = {kind:'none',sourceRow:1}
const start = (data,config=header()) => configure(initial(data.id),config)
const auto = (data,state=start(data)) => applySuggestions(state,sourceColumns(data,state.mapping.header))
const base = 'Transaction Date,Particulars,Amount,Dr/Cr\n2026-01-02,,001.20,CR'
const bank = csv(base)
const ledger = csv('Txn Date,Debit,Credit\n01/02/03,0,','ledger')

for (const prefix of ['', '\n\n','Report title\nPeriod,2024\n','Title\n\nMetadata\n']) {
  test('header ranking after '+JSON.stringify(prefix), () => {
    const ranked = rankHeaders(csv(prefix+base))
    assert.equal(ranked[0].sourceRow,prefix.split('\n').length)
    assert.match(ranked[0].reason,/Transaction Date/)
    assert.ok(ranked.every((r,i)=>!i || ranked[i-1].score>=r.score))
  })
}
test('scan bound, manual header, no header, invalid and blank rows',()=>{
  const data=csv('\n'.repeat(50)+base)
  assert.deepEqual(rankHeaders(data),[])
  assert.equal(rankHeaders(data,51)[0].sourceRow,51)
  assert.equal(sourceColumns(data,header(51))[0].name,'Transaction Date')
  assert.match(headerIssue(data,header()),/empty/)
  assert.match(headerIssue(data,header(52)),/No data/)
  assert.match(headerIssue(data,{kind:'none',sourceRow:53}),/first data/)
  assert.match(headerIssue(data,header(0)),/header/)
  assert.deepEqual(rankHeaders(csv('1,2,3\n4,5,6')),[])
  const gaps=csv('"one\ntwo",2\n3,4')
  assert.ok(headerIssue(gaps,header(2)))
  assert.equal(preview(gaps,start(gaps,{...none,sourceRow:3}).mapping)[0].sourceRow,3)
})
test('exact aliases across English and Nepali, punctuation and Unicode',()=>{
  for (const [key,names] of Object.entries(aliases)) for (const name of names) assert.equal(identify(name),key)
  for (const [name,field] of [[' ＴＸＮ.  date ','transactionDate'],['REF-No.','reference'],['Dr / Cr','direction'],
    ['मिति','transactionDate'],['रकम','amount'],['विवरण','description'],['जम्मा','credit'],['निकासी','debit']]) assert.equal(identify(name),field)
  for (const name of ['Date amount','Transaction','DR CR amount','Total']) assert.equal(identify(name),undefined)
})
test('exact and alias suggestions are explicit, not automatic',()=>{
  const state=start(bank)
  const columns=sourceColumns(bank,header())
  const hints=suggest(columns,state)
  assert.equal(hints[0].confidence,'Exact header match')
  assert.equal(hints[1].confidence,'Known alias match')
  assert.equal(hints[0].accepted,false)
  assert.equal(validate(bank,state.mapping).errors.length,2)
  const next=auto(bank)
  assert.equal(next.mapping.amount.amount,'column-2')
  assert.equal(next.mapping.amount.direction,'column-3')
  assert.equal(suggest(columns,next)[1].accepted,true)
  assert.ok(validate(bank,next.mapping).valid)
  assert.match(validate(bank,next.mapping).warnings[0].message,/Reference/)
})
test('duplicates retain positional identity; manual decisions win',()=>{
  const data=csv('Date,Date,Amount\n1,2,3')
  const cols=sourceColumns(data,header())
  const state=auto(data)
  assert.notEqual(cols[0].id,cols[1].id)
  assert.equal(state.mapping.core.transactionDate,undefined)
  assert.match(suggest(cols,state)[0].conflict,/Multiple/)
  assert.match(validate(data,state.mapping).warnings[0].message,/Duplicate/)
  const chosen=assign(state,'column-1','transactionDate')
  assert.equal(assign(chosen,'column-0','transactionDate'),chosen)
  assert.equal(auto(data,chosen).mapping.core.transactionDate,'column-1')
  const cleared=assign(chosen,'column-2')
  assert.equal(auto(data,cleared).mapping.amount.amount,undefined)
  const override=assign(chosen,'column-2','description')
  assert.equal(auto(data,override).mapping.core.description,'column-2')
})
test('no-header date evidence never auto-applies; original positions retained',()=>{
  const data=csv('01/02/03,001\n04/05/06,002')
  const cols=sourceColumns(data,none)
  assert.equal(cols[0].name,'Column A')
  assert.equal(suggest(cols,start(data,none))[0].confidence,'Possible match based on evidence')
  assert.equal(auto(data,start(data,none)).mapping.core.transactionDate,undefined)
  const mapped=assign(assign(start(data,none),'column-0','transactionDate'),'column-1','amount')
  assert.equal(preview(data,mapped.mapping)[0].cells[3],'001')
})
test('amount modes, debit-only and credit-only warnings, incompatible fields cleared',()=>{
  const state=changeMode(auto(ledger),'debit-credit')
  assert.equal(validate(ledger,state.mapping).valid,false)
  for (const key of ['debit','credit']) {
    const single=assign(state,'column-1',key)
    const result=validate(ledger,single.mapping)
    assert.ok(result.valid)
    assert.ok(result.warnings.some(w=>w.message.includes('Only')))
    assert.ok(result.warnings.some(w=>w.message.includes('Description')))
  }
  const both=auto(ledger,state)
  assert.equal(both.mapping.amount.credit,'column-2')
  assert.ok(validate(ledger,both.mapping).valid)
  const changed=changeMode(both,'single')
  assert.deepEqual(changed.mapping.amount,{kind:'single'})
  assert.equal(changed.mapping.core.transactionDate,'column-0')
})
test('reject missing, stale, duplicate, invalid fields and modes',()=>{
  const m=auto(bank).mapping
  assert.ok(!validate(undefined,m).valid)
  assert.ok(!validate(ledger,m).valid)
  for(const update of [{version:0},{core:{}},{core:{transactionDate:'column-100'}},{amount:{kind:'single',amount:'column-0'}},
    {amount:{kind:'unknown'}},{amount:{kind:'single',amount:'column-2',credit:'column-3'}},{header:{kind:'bad',sourceRow:1}},{amount:{kind:'single'}},{header:undefined},{header:header(400)}]) assert.ok(!validate(bank,{...m,...update}).valid)
})
test('independent ownership, removal, edit and reconfirmation',()=>{
  const left=auto(bank)
  const right=auto(ledger,changeMode(start(ledger),'debit-credit'))
  assert.equal(confirm(bank,ledger,left,start(ledger)),undefined)
  assert.equal(confirm(bank,ledger,right,left),undefined)
  const pair=confirm(bank,ledger,left,right)
  assert.ok(pair.every(s=>s.confirmed))
  const changed=assign(edit(pair[0]),'column-1','reference')
  assert.equal(changed.confirmed,false)
  assert.equal(changed.needsReview,true)
  assert.equal(pair[1].confirmed,true)
  assert.ok(confirm(bank,ledger,changed,pair[1])[0].confirmed)
  assert.equal(confirm({...bank,id:'new'},ledger,changed,pair[1]),undefined)
  assert.deepEqual(preview(ledger,left.mapping),[])
})
test('raw CSV fields, source numbers and empty cells unchanged',()=>{
  const before=structuredClone(bank)
  const row=preview(bank,auto(bank).mapping)[0]
  assert.equal(row.sourceRow,2)
  assert.deepEqual(row.cells.slice(0,5),['2026-01-02','',undefined,'001.20','CR'])
  assert.deepEqual(bank,before)
})
test('ExcelJS Dates and cached formulas remain imported objects',async()=>{
  const buf=await fixture().xlsx.writeBuffer()
  const data={...readSheet(await openWorkbook(Uint8Array.from(buf).buffer),1),id:'excel'}
  const before=structuredClone(data)
  const mapped=assign(assign(start(data),'column-1','transactionDate'),'column-2','amount')
  const rows=preview(data,mapped.mapping)
  assert.equal(rows[2].cells[0],data.rows[3].cells[1])
  assert.ok(rows[2].cells[0] instanceof Date)
  assert.equal(rows[2].cells[3],data.rows[3].cells[2])
  assert.equal(rows[2].cells[3].result,25)
  assert.deepEqual(data,before)
})


test('split mode follows unambiguous headers only, without assigning columns', () => {
  for (const names of ['Withdrawal,Deposit', 'Debit,Credit', 'Debit,Credit,Amount', 'Debit,Debit,Credit', 'Debit,Credit,Direction']) {
    const data = csv('Date,' + names + '\n01/12/2026,25,')
    const state = configure(initial(data.id), header(), data)
    assert.deepEqual(state.mapping.amount, {kind: names.split(',').length === 2 ? 'debit-credit' : 'single'})
  }
})
