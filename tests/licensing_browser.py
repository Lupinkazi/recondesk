from browser_engine import launch
"""Local, ephemeral signing keys only. Never write tokens to disk."""
import json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
token=input()
with sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page(viewport={"width":1360,"height":980})
    requests=[]
    page.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
    page.on('requestfailed',lambda r:print(r.url,r.failure))
    page.context.on("request",lambda r: requests.append((r.url,r.method,r.post_data)))
    page.goto("http://localhost:4198/?page=license",wait_until="networkidle")
    def click(name): page.get_by_role('button',name=name,exact=True).click()
    def shot(name): page.screenshot(path='screenshots/licensing-'+name+'.png',full_page=True)
    def verified(): expect(page.get_by_text("Licence verified offline",exact=False)).to_be_visible()
    click("Pricing")
    shot('pricing')
    click("Activation")
    shot('activation')
    page.get_by_label("Licence token").fill("invalid")
    click("Inspect licence")
    expect(page.get_by_role("status")).to_contain_text("Invalid token")
    page.locator('.licensing input[type=file]').set_input_files(dict(name='sample.recondesk-license',mimeType='application/json',buffer=json.dumps(dict(version=1,token=token)).encode()))
    page.get_by_label('Device label').fill('Office browser')
    click('Activate device')
    expect(page.get_by_role('status')).to_contain_text('Verified status')
    verified()
    click('Devices')
    shot('devices')
    page.get_by_placeholder("New device label").fill("Desk")
    click('Rename')
    expect(page.locator('.device strong')).to_contain_text('Desk')
    click('Check licence status')
    expect(page.get_by_role("status")).to_contain_text("Verified status")
    click('Recovery')
    shot('recovery')
    page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    assert page.evaluate('''async () => {
      const keys = await caches.keys()
      const shell = keys.find(k=>k.startsWith('rd-shell-'))
      if (!shell) return false
      const cache = await caches.open(shell)
      for (const asset of ['/manifest.webmanifest','/icon-192.png','/icon-512.png'])
        if (!await cache.match(asset)) return false
      return !(await cache.keys()).some(r=>r.url.endsWith('.wasm') || r.url.includes('duckdb-'))
    }''')
    page.get_by_role('link',name='Help and Documentation').click()
    click('Check this browser')
    expect(page.get_by_role('status')).to_have_text('Matching assets: missing')
    assets = ['/assets/' + f.name for f in Path('node_modules/.tmp/licensing-browser/assets').iterdir()
              if f.suffix == '.wasm' or f.name.startswith(('duckdb-', 'database-'))]
    assert len(assets) >= 3
    page.evaluate('''async paths => {
      for (const path of paths) {
        const response = await fetch(path)
        if (!response.ok) throw Error('Asset unavailable')
        await response.arrayBuffer()
      }
    }''', assets)
    click('Check this browser')
    expect(page.get_by_role('status')).to_have_text('Matching assets: present')
    assert page.evaluate('''async () => {
      const shell = (await caches.keys()).find(k=>k.startsWith('rd-shell-'))
      const cache = await caches.open(shell)
      return cache.delete((await cache.keys()).find(r=>r.url.endsWith('.wasm')))
    }''')
    click('Check this browser')
    expect(page.get_by_role('status')).to_have_text('Matching assets: missing')
    page.go_back()
    verified()
    page.context.set_offline(True)
    expect(page.get_by_text('Offline. Matching requires',exact=False)).to_be_visible()
    page.reload(wait_until='networkidle')
    verified()
    click('Devices')
    click('Check licence status')
    expect(page.get_by_role("status")).to_contain_text("Failed",timeout=20000)
    verified()
    page.context.set_offline(False)
    page.once('dialog',lambda d:d.accept())
    click('Deactivate device')
    expect(page.locator('.state')).to_have_text('inactive')
    click('Reactivate')
    expect(page.locator('.state')).to_contain_text('update period ended')
    page.set_viewport_size({"width":375,"height":850})
    for tab in ['Activation','Devices','Pricing','Recovery']:
        click(tab)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),tab
    page.get_by_label('Purchase email').fill('test@example.org')
    click('Send verification code')
    page.get_by_placeholder('Email code').wait_for()
    page.get_by_placeholder('Email code').fill(input())
    click('Verify code')
    click('Resend licence')
    expect(page.get_by_role('status')).to_contain_text('Email accepted')
    click('Request support reset')
    expect(page.get_by_role('status')).to_contain_text('Reset requested')
    page.once('dialog',lambda d:d.accept())
    click('Deactivate Desk')
    expect(page.locator('.state')).to_have_text('inactive')
    for url,method,body in requests:
        if url.startswith('http://localhost:4198/') or url.startswith('blob:'):
            assert method=='GET' and not body
        else:
            assert url.startswith('http://localhost:4199/')
            if method=='OPTIONS':continue
            data=json.loads(body)
            route=url.rsplit('/',1)[-1]
            if route!='device':
                assert set(data)=={'recover':{'email','reference'},'verify':{'id','code'},'devices':{'session'},'reset':{'session'},'resend':{'session'},'remove':{'session','device'}}[route]
                continue
            assert set(data)=={'proof','publicKey'} and 'd' not in data['publicKey']
            claims=json.loads(base64.urlsafe_b64decode(data['proof'].split('.')[1]+'=='))
            assert set(claims)=={'installation','nonce','token','action','label','time'}
    click('Devices')
    click('Reactivate')
    expect(page.locator('.state')).to_contain_text('update period ended')
    page.evaluate('''async () => {
      const db = await new Promise(resolve => {const req=indexedDB.open('ReconDeskLicensing');req.onsuccess=()=>resolve(req.result)})
      const tx=db.transaction('local','readwrite'),store=tx.objectStore('local'),req=store.get('device')
      req.onsuccess=()=>{const d=req.result;delete d.pair.privateKey;store.put(d,'device')}
      await new Promise(resolve=>tx.oncomplete=resolve)
      db.close()
    }''')
    page.reload(wait_until='networkidle')
    expect(page.locator('.state')).to_contain_text('Verification error')
    print("Activation, offline reload, failed refresh, device management, recovery, missing key, mobile and outbound allowlist passed")
    browser.close()

