from browser_engine import launch
"""Synthetic export benchmark against Vite, excluding fixture creation."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page()
    page.on("pageerror",lambda e: print(e.name,e.message,e.stack))
    page.goto(os.getenv("RECON_URL","http://localhost:5174"),wait_until="networkidle")
    for n in [1000,10000,50000,100000]:
        print(n,page.evaluate("""async n=>{
        const {runMatching}=await import('/src/features/reconciliation/matching/database.ts')
        const {configDefaults}=await import('/src/features/reconciliation/matching/engine.ts')
        const make=id=>({excluded:0,sourceDatasetId:id,revision:1,confirmed:true,mapping:{datasetId:id,amount:{kind:'single'}},settings:{calendar:'AD',convention:'Positive inflow'},rows:Array.from({length:n},(_,i)=>({sourceDatasetId:id,sourceRowNumber:i+1,id:id+':'+(i+1),transactionDate:{calendar:'AD',date:'2026-03-01'},reference:'REF'+i,description:'Test',direction:'inflow',currencyCode:'NPR',rowStatus:'ready',amount:{canonical:String(i+1),coefficient:String(i+1),scale:0}}))})
        const bank=make('bank'),ledger=make('ledger'),times={}
        let ticks=0,last=performance.now(),gap=0,peak=0
        function sample(){let now=performance.now();gap=Math.max(gap,now-last);last=now;peak=Math.max(peak,performance.memory.usedJSHeapSize)}
        const timer=setInterval(()=>{ticks++;sample()},20)
        const start=performance.now()
        const r=await runMatching(bank,ledger,configDefaults,new AbortController().signal,s=>times[s]=Math.round(performance.now()-start))
        const {start:begin,counts,consistency,apply}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/review/service.ts')).name)
        const t=performance.now(),s=begin(r)
        if(counts(s)['Matched pairs']!==n)throw Error('review count')
        const syntheticRows=src=>src.rows.map(row=>({sourceRow:row.sourceRowNumber,cells:[row.transactionDate.date,row.reference,row.description,row.amount.canonical,row.currencyCode]}))
        const sources={bank:{name:'bank.csv',id:'bank',rows:syntheticRows(bank)},ledger:{name:'ledger.csv',id:'ledger',rows:syntheticRows(ledger)}}
        const {sendJob}=await import('/src/features/reconciliation/reporting/transport.ts')
        gap=0;last=performance.now()
        for(const choice of ['Summary','Matched','Audit Trail','Detailed']){
          const job=choice==='Audit Trail'?{...s,events:Array.from({length:n},(_,i)=>({...s.revision,id:String(i),sequence:i+1,version:i+1,session:s.session,actor:'Local session user',timestamp:new Date().toISOString(),action:'duplicate',transactions:[],matches:[],previous:'Pending',next:'Requires further review',note:'Fixture'})),revision:{...s.revision,version:n}}:s
          const worker=new Worker('/src/features/reconciliation/reporting/export.worker.ts?worker_file&type=module',{type:'module'})
          const at=performance.now()
          const done=new Promise((resolve,reject)=>{
           worker.onerror=e=>reject(Error(e.message))
           worker.onmessage=({data})=>{
            if(data.error)reject(Error(data.error))
            if(data.blob)resolve([Math.round(performance.now()-at),data.blob.size,data.detail])
           }
          })
          await sendJob(worker,{choice,s:job,sources},()=>true)
          const clone=Math.round(performance.now()-at)
          times[choice]=[clone,...await done]
          worker.terminate()
        }
        clearInterval(timer);sample()
        return {times,gap,peak}
        }""",n),flush=True)
