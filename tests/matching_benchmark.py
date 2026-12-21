from browser_engine import launch
"""Synthetic matching benchmark against Vite, excluding fixture creation."""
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
        const make=id=>({sourceDatasetId:id,confirmed:true,mapping:{datasetId:id,amount:{kind:'single'}},settings:{calendar:'AD',convention:'Positive inflow'},rows:Array.from({length:n},(_,i)=>({sourceDatasetId:id,sourceRowNumber:i+1,id:id+':'+(i+1),transactionDate:{calendar:'AD',date:'2026-03-01'},reference:'REF'+i,description:'Test',direction:'inflow',currencyCode:'NPR',rowStatus:'ready',amount:{canonical:String(i+1),coefficient:String(i+1),scale:0}}))})
        const bank=make('bank'),ledger=make('ledger'),times={}
        let ticks=0,last=performance.now(),gap=0,peak=0
        function sample(){let now=performance.now();gap=Math.max(gap,now-last);last=now;peak=Math.max(peak,performance.memory.usedJSHeapSize)}
        const timer=setInterval(()=>{ticks++;sample()},20)
        const start=performance.now()
        const r=await runMatching(bank,ledger,configDefaults,new AbortController().signal,s=>times[s]=Math.round(performance.now()-start))
        clearInterval(timer);sample()
        if(r.exact.length!==n)throw Error('count')
        const {totals}=await import('/src/features/reconciliation/reporting/report.ts')
        const {movements,compareBalances}=await import('/src/features/reconciliation/review/balances.ts')
        const expected=BigInt(n)*(BigInt(n)+1n)/2n
        const controls=new Map(totals({result:r}))
        if(controls.size!==4)throw Error('unexpected subtotal')
        for(const side of ['bank','ledger']){
          for(const label of ['eligible','matched']){
            if(controls.get(side+' '+label+' / NPR / inflow')!==String(expected))throw Error('incorrect report total')
          }
          const {groups,unresolved,empty}=movements(r.input[side].data)
          const g=groups.get('NPR')
          if(unresolved||empty||groups.size!==1||g.count!==n||g.outgoing!==0n||
             compareBalances('7',String(expected+7n),g.incoming)?.difference!==0n)throw Error('incorrect closing balance')
        }
        times.verifiedPerSide=String(expected)
        return {times,total:Math.round(last-start),ticks,gap,peak}
        }""",n),flush=True)
