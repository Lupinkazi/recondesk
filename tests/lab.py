"""Production build, local Playwright. AXE_PATH points at axe.min.js."""
import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
origin = 'http://localhost:4186'
with sync_playwright() as pw:
    for name,mobile in [('chromium',False),('chromium',True),('webkit',True)]:
        browser=getattr(pw,name).launch()
        page=browser.new_page(viewport={'width':390 if mobile else 1440,'height':920},is_mobile=mobile,has_touch=mobile)
        page.add_init_script("""window.vitals={cls:0};window.violations=[]
        addEventListener('securitypolicyviolation',e=>violations.push([e.violatedDirective,e.blockedURI]))
        for(const type of ['largest-contentful-paint','layout-shift','event']){
         if(PerformanceObserver.supportedEntryTypes.includes(type))
          new PerformanceObserver(list=>{for(const e of list.getEntries()){
           if(type==='layout-shift'){if(!e.hadRecentInput)vitals.cls+=e.value}
           else if(type==='event')vitals.event=Math.max(vitals.event||0,e.duration)
           else vitals.lcp=e.startTime
          }}).observe({type,buffered:true,durationThreshold:16})
        }""")
        if not mobile: page.add_init_script(path=os.environ['AXE_PATH'])
        for path in ['/product.html','/','/?page=new','/?page=license']:
            resp=page.goto(origin+path,wait_until='networkidle')
            assert resp.headers['x-frame-options']=='DENY'
            page.keyboard.press('Tab')
            if mobile and path=='/':
                page.get_by_label('Open navigation').click()
                page.keyboard.press('Escape')
                expect(page.get_by_label("Open navigation")).to_be_focused(timeout=2000)
            page.wait_for_timeout(200)
            print(name,browser.version,mobile,path,page.evaluate("""()=>[document.documentElement.scrollWidth<=innerWidth,document.activeElement.tagName,vitals,violations,performance.getEntriesByType('resource').filter(e=>e.name.includes('duckdb')).length]"""),flush=True)
            if not mobile:
                result=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
                print('axe',json.dumps(result),flush=True)
                if path=='/product.html': page.screenshot(path='screenshots/product.png',full_page=True)
                if path=='/':
                    url='/'+next(Path('dist/assets').glob('*.wasm')).relative_to('dist').as_posix()
                    for _ in range(2):
                        print(page.evaluate("""async url=>{const start=performance.now(),r=await fetch(url);await r.arrayBuffer();const e=performance.getEntriesByName(r.url).at(-1);return [r.headers.get('content-type'),r.headers.get('content-encoding'),r.headers.get('cache-control'),e.transferSize,e.encodedBodySize,performance.now()-start]}""",url))
        browser.close()
