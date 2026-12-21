from browser_engine import launch
"""Run with Vite dev on localhost:5186. Fresh disposable browser profile only."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page()
    page.goto("http://localhost:5186",wait_until="networkidle")
    print(browser.version, page.evaluate("""async()=>{
 const {create,transact,unlock,update}=await import('/src/features/vault/storage.ts')
 const stats={}
 async function time(name,fn){const start=performance.now();const result=await fn();stats[name]=performance.now()-start;return result}
 function assert(ok){if(!ok)throw Error('Assertion failed')}
 async function rejects(fn){try{await fn()}catch(e){return e.name}throw Error('Unexpected success')}
 const pass='test only synthetic secret'
 const a=await time('create',()=>create(pass)),b=await create(pass)
 assert(a.key.extractable===false&&String(a.meta.salt)!==String(b.meta.salt))
 const enc=new TextEncoder(),iv=new Uint8Array(12)
 const probe=async key=>String(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode('test'))))
 assert(await probe(a.key)!==await probe(b.key))
 assert(!await transact())
 await transact(null,a)
 const {defaults:settings}=await import('/src/features/reconciliation/normalization/values.ts')
 const client={created:1,updated:1,archived:false,description:'',id:'1',name:'private name',note:'private note',version:1}
 const template={created:2,updated:2,role:'bank-statement',format:'csv',labels:['date'],fingerprint:'test',mapping:{version:1,header:{kind:'header',sourceRow:1},core:{transactionDate:'column-0'},amount:{kind:'single',amount:'column-1'}},id:'2',client:'1',name:'private template',version:1,settings:{...settings,format:'private date'}}
 await rejects(()=>update(a,{...a.data,rows:[{amount:'1'}]}))
 await rejects(()=>update(a,{...a.data,clients:[client],templates:[{...template,client:'missing'}]}))
 const next=await time('encrypt',()=>update(a,{...a.data,clients:[client],templates:[template]}))
 assert(new Set([a.record.iv,a.meta.wrapped.iv,next.record.iv].map(String)).size===3)
 await time('save',()=>transact(a,next))
 const stored=await time('read',()=>transact())
 const raw=JSON.stringify(stored,(_,v)=>v instanceof ArrayBuffer?new TextDecoder().decode(v):v)
 for(const value of [pass,'private name','private note','private template','private date','"key":'])assert(!raw.includes(value))
 const session=await time('unlock',()=>unlock(stored,pass))
 assert(session.data.clients[0].note===client.note&&session.data.templates[0].name===template.name)
 const plaintext=await time('decrypt',()=>crypto.subtle.decrypt({name:'AES-GCM',iv:stored.record.iv,additionalData:enc.encode(JSON.stringify(['ReconDesk',1,[stored.meta.id,'workspace','configuration',stored.meta.revision,stored.meta.updated]]))},session.key,stored.record.ciphertext))
 await time('loadProfilesAndTemplates',()=>JSON.parse(new TextDecoder().decode(plaintext)))
 await time('estimate',()=>navigator.storage.estimate())
 await rejects(()=>unlock(stored,'incorrect'))
 for(const mutate of [s=>s.meta.id+='x',s=>s.meta.revision++,s=>new Uint8Array(s.record.ciphertext)[0]^=1,s=>s.record.version++,s=>s.meta.version++]){
 const bad=structuredClone(stored);mutate(bad);await rejects(()=>unlock(bad,pass))
 }
 await rejects(()=>transact(a,b))
 const put=IDBObjectStore.prototype.put
 IDBObjectStore.prototype.put=function(...args){
 if(this.name==='encryptedRecords')throw new DOMException('quota','QuotaExceededError')
 return put.apply(this,args)}
 assert(await rejects(()=>transact(next,b))==='QuotaExceededError')
 IDBObjectStore.prototype.put=put
 assert((await transact()).meta.id===a.meta.id)
 const changed=await update(session,session.data,{old:pass,pass:pass+'2'})
 await transact(next,changed)

 const saved=await transact()
 await rejects(()=>unlock(saved,pass))
 await unlock(saved,pass+'2')
 await transact(changed,null)
 assert(!await transact())
 const db=await new Promise(resolve=>{const r=indexedDB.open('ReconDesk',3);r.onsuccess=()=>resolve(r.result)})
 db.close()
 await rejects(()=>transact())
 assert((await indexedDB.databases()).some(x=>x.name==='ReconDesk'&&x.version===3))
 return stats
}"""))
    browser.close()
