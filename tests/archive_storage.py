from browser_engine import launch
"""Vite dev, synthetic data, disposable Edge context."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page()
    page.goto('http://localhost:5186',wait_until='networkidle')
    print(page.evaluate("""async()=>{
 const {create,transact,unlock,update}=await import('/src/features/vault/storage.ts')
 const {saveArchive,readArchive,manage,recover,begin,putBox,chunks,getBox}=await import('/src/features/vault/archive.ts')
 const {backup,inspect}=await import('/src/features/vault/backup.ts')
 const {runMatching}=await import('/src/features/reconciliation/matching/database.ts')
 const {configDefaults}=await import('/src/features/reconciliation/matching/engine.ts')
 const {start}=await import('/src/features/reconciliation/review/service.ts')
 const {defaults:settings}=await import('/src/features/reconciliation/normalization/values.ts')
 const pass='synthetic vault test',nop=()=>{}
 const assert=x=>{if(!x)throw Error('Assertion failed')}
 async function reject(f){try{await f()}catch{return}throw Error('Unexpected success')}
 const client={created:1,updated:1,archived:false,description:'',id:'1',name:'private name',note:'private note',version:1}
 const template={created:2,updated:2,role:'bank-statement',format:'csv',labels:['date'],fingerprint:'test',mapping:{version:1,header:{kind:'header',sourceRow:1},core:{transactionDate:'column-0'},amount:{kind:'single',amount:'column-1'}},id:'2',client:'1',name:'private template',version:1,settings}
 const base=await create(pass)
 const s=await update(base,{...base.data,clients:[client],templates:[template]})
 // Recreate the two-store v1 layout and verify the additive upgrade preserves both records.
 await new Promise((resolve,reject)=>{
 const req=indexedDB.open('ReconDesk',1)
 req.onupgradeneeded=()=>{
 req.result.createObjectStore('vaultMetadata').add(s.meta,'current')
 req.result.createObjectStore('encryptedRecords').add(s.record,'workspace')
 }
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>{req.result.close();resolve()}
 })
 assert((await unlock(await transact(),pass)).data.clients[0].id===client.id)
 const make=id=>({version:1,sourceDatasetId:id,revision:1,confirmed:true,mapping:{...template.mapping,datasetId:id},settings:{calendar:'AD',convention:'Positive inflow'},rows:[{sourceDatasetId:id,sourceRowNumber:2,id:id+':2',transactionDate:{calendar:'AD',date:'2026-03-01'},reference:'private reference',description:'private description',direction:'inflow',currencyCode:'NPR',rowStatus:'ready',amount:{canonical:'123456.78',coefficient:'12345678',scale:2}}]})
 const b=make('bank'),l=make('ledger')
 const source=(id,role)=>({id,role,rowCount:1,name:'private.csv',rows:[{sourceRow:2,cells:['123456.78',new Date(0)]}]})
 const map=d=>({mapping:d.mapping,confirmed:true,manual:[],needsReview:false})
 const c={s:start(await runMatching(b,l,configDefaults,new AbortController().signal,nop)),sources:{bank:source('bank','bank-statement'),ledger:source('ledger','accounting-ledger')},mappings:{bank:map(b),ledger:map(l)}}
 const save=()=>saveArchive(s,c,'private archive','1','',()=>true,nop)
 c.sources.bank.id='wrong';await reject(save);c.sources.bank.id='bank'
 const saved=await save(),a=saved.data.archives[0]
 const keys=await chunks('readonly',store=>store.getAllKeys())
 assert(keys.every(([token,index])=>token===a.token&&Number.isSafeInteger(index)))
 const boxes=await chunks('readonly',store=>store.getAll())
 const stored=JSON.stringify([await transact(),boxes],(_,v)=>v instanceof ArrayBuffer?new TextDecoder().decode(v):v)
 for(const x of ['private name','private description','private reference','private template','private archive','123456.78',pass])assert(!stored.includes(x))
 assert(new Set(boxes.map(b=>String(b.iv))).size===boxes.length)
 const opened=await readArchive(saved,a)
 assert(opened.sources.bank.rows[0].cells[1].getTime()===0&&opened.s.result.exact.length===1)
 await reject(()=>readArchive(saved,{...a,version:2}))
 const wrong=await create(pass)
 await reject(()=>readArchive({...saved,key:wrong.key},a))
 const failed=()=>saveArchive(saved,c,a.name,a.client,a.id,()=>true,nop)
 const write=IDBObjectStore.prototype.add
 IDBObjectStore.prototype.add=function(...args){if(args[1][1]===0)throw new DOMException('quota','QuotaExceededError');return write.apply(this,args)}
 await reject(failed)
 IDBObjectStore.prototype.add=write
 assert((await transact()).meta.revision===saved.meta.revision&&await chunks('readonly',st=>st.count())===a.chunks+1)
 const file=await backup(saved,nop)
 const raw=await file.text()
 for(const x of ['private name','private description','private reference','private template','private archive','123456.78',pass])assert(!raw.includes(x))
 assert(raw!==await (await backup(saved,nop)).text())
 const verify=async(f=file,p=pass)=>(await inspect(f)).verify(p,nop)
 await reject(()=>verify())
 const changed=await update(saved,saved.data,{old:pass,pass:pass+'2'})
 await transact(saved,changed)
 await reject(()=>backup(saved,nop))
 const renamed=await manage(changed,a.id,'updated')
 const box=await getBox(a.token,1)
 await chunks('readwrite',store=>store.delete([a.token,1]))
 await reject(()=>backup(renamed,nop))
 new Uint8Array(box.ciphertext)[0]^=1
 await putBox(a.token,1,box)
 await reject(()=>readArchive(renamed,renamed.data.archives[0]))
 const removed=await manage(renamed,a.id,null)
 assert(!await getBox(a.token,1)&&removed.data.clients.length===1&&removed.data.templates.length===1)
 await transact(removed,null)
 await reject(()=>verify(file,'wrong'))
 await reject(()=>verify(file,pass+'2'))
 const bytes=new Uint8Array(await file.arrayBuffer())
 const h=16+new DataView(bytes.buffer).getUint32(12)
 for(const i of [0,16,h+5,bytes.length-1]){
 const copy=bytes.slice();copy[i]^=1;await reject(()=>verify(new Blob([copy])))
 }
 for(const f of [file.slice(0,-1),new Blob([file,file.slice(h)]),new Blob([file,'extra'])])await reject(()=>verify(f))
 const head=new TextDecoder().decode(bytes.slice(16,h))
 for(const changed of [head.replace('"version":1','"version":2'),head.replace('19456','99999'),head.replace('wrapped','missing')]){
 assert(changed!==head);await reject(()=>verify(new Blob([bytes.slice(0,16),changed,bytes.slice(h)])))
 }
 const preview=await verify()
 assert(preview.clients===1&&preview.normalizations===1&&preview.archives===1)
 await begin(a.token);await putBox(a.token,1,box)
 assert(await recover()&&!await getBox(a.token,1))
 const add=IDBObjectStore.prototype.add
 IDBObjectStore.prototype.add=function(...args){if(args[1][1]===1)throw new DOMException('quota','QuotaExceededError');return add.apply(this,args)}
 await reject(preview.install)
 IDBObjectStore.prototype.add=add
 assert(!await transact()&&!await getBox(a.token,0))
 await preview.install()
 await reject(preview.install)
 const restored=await unlock(await transact(),pass)
 assert(restored.data.templates[0].name===template.name&&restored.data.clients[0].note===client.note)
 assert((await readArchive(restored,a)).s.result.input.bank.rows[0].row.amount.coefficient==='12345678')
 return 'Archive, tamper, backup, conflict, interrupted staging, quota, retry and restore passed'
}"""))
    browser.close()
