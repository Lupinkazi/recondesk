from browser_engine import launch
"""Synthetic review benchmark against Vite, excluding fixture creation."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page()
    page.on("pageerror",lambda e: print(e.name))
    page.goto(os.getenv("RECON_URL","http://localhost:5174"),wait_until="networkidle")
    for n in [1000,10000,50000,100000]:
        print(n,page.evaluate("""async n=>{
        const {runMatching}=await import('/src/features/reconciliation/matching/database.ts')
        const {configDefaults}=await import('/src/features/reconciliation/matching/engine.ts')
        const make=id=>({sourceDatasetId:id,revision:1,confirmed:true,mapping:{datasetId:id,amount:{kind:'single'}},settings:{calendar:'AD',convention:'Positive inflow'},rows:Array.from({length:n},(_,i)=>({sourceDatasetId:id,sourceRowNumber:i+1,id:id+':'+(i+1),transactionDate:{calendar:'AD',date:'2026-03-01'},reference:'REF'+i,description:'Test',direction:'inflow',currencyCode:'NPR',rowStatus:'ready',amount:{canonical:String(i+1),coefficient:String(i+1),scale:0}}))})
        const bank=make('bank'),ledger=make('ledger'),times={}
        let ticks=0,last=performance.now(),gap=0,peak=0
        function sample(){let now=performance.now();gap=Math.max(gap,now-last);last=now;peak=Math.max(peak,performance.memory.usedJSHeapSize)}
        const timer=setInterval(()=>{ticks++;sample()},20)
        const start=performance.now()
        const r=await runMatching(bank,ledger,configDefaults,new AbortController().signal,s=>times[s]=Math.round(performance.now()-start))
        const {start:begin,counts,consistency,apply}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/review/service.ts')).name)
        const t=performance.now(),s=begin(r)
        if(counts(s)['Matched pairs']!==n)throw Error('review count')
        const u=performance.now(),filtered=r.exact.filter(x=>r.input.bank.rows[x.b].ref.includes('ref9')).sort((a,b)=>a.b-b.b).slice(0,25)
        const v=performance.now(),updated=apply(s,{action:'unmatch',pair:r.exact[0]})
        if(updated.result.bankOnly.length!==1||!filtered.length)throw Error('review')
        const w=performance.now(),final=apply(s,{action:'finalize'},'',true)
        const end=performance.now()
        consistency(final)
        times.review={start:u-t,filterSortPage:v-u,unmatch:w-v,finalize:end-w}
        const {Workspace}=await import(performance.getEntriesByType('resource').find(e=>e.name.includes('/review/Workspace.tsx')).name)
        const dependency=name=>import(performance.getEntriesByType('resource').find(e=>e.name.includes('/deps/'+name+'.js')).name)
        const React=(await dependency('react')).default
        const {createRoot}=(await dependency('react-dom_client')).default
        const host=document.body.appendChild(document.createElement('section'))
        const root=createRoot(host)
        const waitFor=async check=>{
          const deadline=performance.now()+5000
          while(!check()){
            if(performance.now()>deadline)throw Error('render timeout '+host.innerText.slice(0,180))
            await new Promise(requestAnimationFrame)
          }
        }
        const render=performance.now()
        root.render(React.createElement(Workspace,{s,matching:{},bank:{id:'bank'},ledger:{id:'ledger'}}))
        await waitFor(()=>host.querySelectorAll('tbody tr').length===25)
        const mounted=performance.now()
        const search=host.querySelector('[aria-label="Search"]')
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'REF'+(n-1))
        search.dispatchEvent(new Event('input',{bubbles:true}))
        await waitFor(()=>host.querySelectorAll('tbody tr').length===1)
        times.review.render25=mounted-render
        times.review.search=performance.now()-mounted
        root.unmount();host.remove()
        clearInterval(timer);sample()
        if(r.exact.length!==n)throw Error('count')
        return {times,total:Math.round(last-start),ticks,gap,peak}
        }""",n),flush=True)



