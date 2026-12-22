from browser_engine import launch
"""Synthetic archive benchmark against Vite, excluding fixture creation."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page()
    page.on("pageerror",lambda e: print(e.name))
    page.goto(os.getenv("RECON_URL","http://localhost:5186"),wait_until="networkidle")
    for n in [1000,10000,50000,100000]:
        print(n,page.evaluate("""async n=>{
        const {runMatching}=await import('/src/features/reconciliation/matching/database.ts')
        const {configDefaults}=await import('/src/features/reconciliation/matching/engine.ts')
        const make=id=>({version:1,sourceDatasetId:id,revision:1,confirmed:true,mapping:{version:1,datasetId:id,amount:{kind:'single'}},settings:{calendar:'AD',convention:'Positive inflow'},rows:Array.from({length:n},(_,i)=>({sourceDatasetId:id,sourceRowNumber:i+1,id:id+':'+(i+1),transactionDate:{calendar:'AD',date:'2026-03-01'},reference:'REF'+i,description:'Test',direction:'inflow',currencyCode:'NPR',rowStatus:'ready',amount:{canonical:String(i+1),coefficient:String(i+1),scale:0}}))})
        const bank=make('bank'),ledger=make('ledger'),times={}
        let ticks=0,last=performance.now(),gap=0,peak=0
        function sample(){let now=performance.now();gap=Math.max(gap,now-last);last=now;peak=Math.max(peak,performance.memory.usedJSHeapSize)}
        const timer=setInterval(()=>{ticks++;sample()},20)
        const start=performance.now()
        const r=await runMatching(bank,ledger,configDefaults,new AbortController().signal,s=>times[s]=Math.round(performance.now()-start))
        const {start:begin,counts,consistency,apply}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/review/service.ts')).name)

        const {create,transact}=await import('/src/features/vault/storage.ts')
        const {saveArchive}=await import('/src/features/vault/archive.ts')
        const {backup,inspect}=await import('/src/features/vault/backup.ts')
        const {serialize}=await import('/src/features/vault/codec.ts')
        const pass='synthetic benchmark',session=await create(pass)
        await transact(null,session)
        async function time(label,f){const now=performance.now();const x=await f();times[label]=Math.round(performance.now()-now);return x}
        const source=(d,role)=>({role,id:d.sourceDatasetId,name:'test.csv',rowCount:n,rows:d.rows.map(x=>({sourceRow:x.sourceRowNumber,cells:[x.reference,x.amount.canonical]}))})
        const mapping=d=>({mapping:d.mapping,confirmed:true,manual:[],needsReview:false})
        const c=await time('prepare',()=>({s:apply(begin(r),{action:'finalize'},'',true),sources:{bank:source(bank,'bank-statement'),ledger:source(ledger,'accounting-ledger')},mappings:{bank:mapping(bank),ledger:mapping(ledger)}}))
        await time('serialize',()=>{for(const bytes of serialize(c))if(!bytes.length)throw Error()})
        const enc=crypto.subtle.encrypt.bind(crypto.subtle)
        times.encrypt=times.write=0
        crypto.subtle.encrypt=async(...args)=>{const t=performance.now(),b=await enc(...args);times.encrypt+=performance.now()-t;return b}
        const add=IDBObjectStore.prototype.add
        IDBObjectStore.prototype.add=function(...args){const t=performance.now();this.transaction.addEventListener('complete',()=>times.write+=performance.now()-t);return add.apply(this,args)}
        const saved=await time('save',()=>saveArchive(session,c,'test','','',()=>true,()=>{}))
        crypto.subtle.encrypt=enc;IDBObjectStore.prototype.add=add
        const file=await time('backup',()=>backup(saved,()=>{}))
        times.bytes=file.size
        times.stored=saved.data.archives[0].bytes+saved.record.ciphertext.byteLength+12
        await transact(await transact(),null)
        const preview=await time('verify',async()=> (await inspect(file)).verify(pass,()=>{}))
        await time('install',preview.install)
        await transact(await transact(),null)
        clearInterval(timer)
        return {...times,peak}
        }""",n),flush=True)
