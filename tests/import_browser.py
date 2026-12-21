from browser_engine import launch
"""Run against Vite preview with Python Playwright and Edge. All files synthetic."""
import os
from pathlib import Path
import subprocess
import tempfile
from playwright.sync_api import sync_playwright, expect

base = os.getenv("RECON_URL", "http://localhost:4174")
shots = Path(os.getenv("RECON_SHOTS", tempfile.gettempdir()))
shots.mkdir(exist_ok=True, parents=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as playwright:
    folder = Path(tmp)
    subprocess.run(["node", "--input-type=module", "-e", """
      import {fixture} from './tests/workbook.mjs'
      for (const multi of [true,false]) await fixture(multi).xlsx.writeFile(process.argv[1]+'/'+(multi ? 'Ledger' : 'Single')+'.xlsx')
    """, tmp], check=True)
    browser = launch(playwright)
    page = browser.new_page(viewport={"width":1280,"height":960})
    errors, traffic, frames = [], [], []
    page.on("pageerror", lambda error: errors.append(error.name))
    page.on("websocket", lambda socket: socket.on("framesent", lambda msg: frames.append(msg)))

    page.context.on("request", lambda req: traffic.append((req.url,req.method,req.post_data_buffer)))
    page.goto(base + "/?page=new", wait_until="networkidle")
    page.evaluate("""() => {
      window.statuses = []
      new MutationObserver(() => document.querySelectorAll('[role=status]').forEach(el => {
        if (el.textContent.match(/^(Validating|Parsing)/)) window.statuses.push(el.textContent.split(' ')[0])
      })).observe(document.body,{childList:true,subtree:true,characterData:true})
    }""")
    bank = page.get_by_role("region", name="Bank Statement")
    ledger = page.get_by_role("region", name="Accounting Ledger")
    def upload(slot, name, content):
        slot.locator("input").set_input_files(dict(name=name, mimeType="text/csv", buffer=content))
    def layout(state):
        for width in [320,390,768,1024,1280,1440]:
            page.set_viewport_size(dict(width=width,height=960))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (state,width)
            assert page.evaluate("""[...document.querySelectorAll('main button')].every(el =>
              !el.offsetWidth || el.offsetHeight>=44 && el.scrollWidth<=el.clientWidth+1)"""), (state,width)
        page.set_viewport_size(dict(width=1280,height=960))
        print(state,"six widths passed")
    expect(page.get_by_text("No files imported.")).to_be_visible()
    # Stall only the first parser. Shorten the watchdog in this disposable page.
    page.evaluate("""() => {
      const timer = window.setTimeout
      window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 60000 ? 150 : ms, ...args)
      window.stopped = 0
      const terminate = Worker.prototype.terminate
      Worker.prototype.terminate = function(){ window.stopped++; return terminate.call(this) }
      window.restoreTimer = () => { window.setTimeout = timer }
    }""")
    page.route("**/parser.worker-*.js", lambda route: route.fulfill(content_type="application/javascript", body="self.onmessage=()=>{}"), times=1)
    upload(bank, "timeout.csv", b"a,b")
    expect(bank.get_by_role("alert")).to_contain_text("timed out")
    assert page.evaluate("stopped") == 1
    page.evaluate("restoreTimer()")
    layout("empty")
    page.screenshot(path=shots/"import-empty.png",full_page=True)
    upload(bank,"bad.xls",b"x")
    expect(bank.get_by_role("alert")).to_contain_text("Unsupported")
    upload(bank,"blank.csv",b"")
    expect(bank.get_by_role("alert")).to_contain_text("Empty")
    upload(bank,"broken.xlsx",b"broken")
    expect(bank.get_by_role("alert")).to_contain_text("Corrupt")
    with page.expect_file_chooser() as chooser:
        bank.get_by_role("button").press("Enter")
    chooser.value.set_files(dict(name="Statement.csv",mimeType="text/csv",buffer=b'Reference,Description,Value\n0001,"Sample, A",12.50\n0002,Sample B,0.00'))
    expect(page.get_by_text("Bank statement imported.")).to_be_visible()
    expect(page.locator("tbody tr")).to_have_count(3)
    expect(page.get_by_text("0001")).to_be_visible()
    ledger.locator("input").set_input_files(folder/"Ledger.xlsx")
    select = ledger.get_by_label("Worksheet", exact=True)
    expect(select).to_be_visible()
    expect(select.locator("option")).to_have_count(4)
    expect(select).not_to_contain_text("Hidden")
    expect(select).to_contain_text("Empty worksheet")
    select.select_option(label="Ledger")
    ready = page.get_by_text("Both files are ready for the next step.")
    expect(ready).to_be_visible()
    expect(page.get_by_text("=C2*2",exact=False)).to_contain_text("Cached: 25")
    expect(page.locator("table")).to_have_count(2)
    assert not page.locator("table a").count()
    layout("ready")
    page.screenshot(path=shots/"import-ready.png",full_page=True)
    upload(bank,"invalid.csv",b'1,"private-marker')
    expect(bank.get_by_role("alert")).to_contain_text("Previous file retained")
    expect(bank).to_contain_text("Statement.csv")
    expect(page.locator("table")).to_have_count(2)
    bank.evaluate("""el => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File(['private-marker,0002,3,4,5,6,7,8,9,10\\n'.repeat(30)],'replacement.csv'))
      el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}))
    }""")
    expect(bank.locator("h3")).to_have_text("replacement.csv")
    expect(page.locator("tbody").first.locator("tr")).to_have_count(25)
    layout("wide preview")
    page.get_by_text("Back to Overview").click()
    page.go_back()
    expect(ready).to_be_visible()
    page.go_forward()
    page.locator(".greeting a").click()
    expect(ready).to_be_visible()
    bank.get_by_text("Remove").click()
    expect(page.get_by_text("Accounting ledger imported.")).to_be_visible()
    ledger.get_by_text("Replace").focus()
    ledger.locator("input").set_input_files(folder/"Single.xlsx")
    expect(ledger.locator("h3")).to_have_text("Single.xlsx")
    ledger.locator("input").set_input_files(folder/"Ledger.xlsx")
    ledger.get_by_text("Cancel").click()
    expect(ledger).to_contain_text("Previous file retained")
    expect(ledger.locator("h3")).to_have_text("Single.xlsx")
    assert {"Validating","Parsing"} <= set(page.evaluate("window.statuses"))
    assert not errors, errors
    assert traffic and all(url.startswith((base+"/","blob:"+base+"/")) and method=="GET" and not body and "private-marker" not in url for url,method,body in traffic),traffic
    assert not any("private-marker" in str(msg) for msg in frames)
    print(len(traffic), "same-origin GETs, no request bodies or external requests;",len(frames),"outgoing WebSocket frames")
    assert page.evaluate("localStorage.length===0 && sessionStorage.length===0")
    assert not page.evaluate("indexedDB.databases()")
    page.reload(wait_until="networkidle")
    expect(page.get_by_text("No files imported.")).to_be_visible()
    expect(page.locator("table")).to_have_count(0)
    # Both slots can parse concurrently, including in the mobile drawer layout.
    page.set_viewport_size(dict(width=390,height=844))
    bank.get_by_text('CSV options').click()
    bank.get_by_label('Delimiter for next CSV').select_option('pipe')
    upload(bank, "small.csv", "one|two\nमाया|001,02".encode('utf-16'))
    ledger.locator("input").set_input_files(folder/"Single.xlsx")
    expect(ready).to_be_visible()
    expect(page.get_by_role('cell',name='001,02',exact=True)).to_be_visible()
    expect(ledger.get_by_label('Delimiter for next CSV')).to_have_value('auto')
    bank.get_by_label('Delimiter for next CSV').select_option('tab')
    expect(page.get_by_role('cell',name='001,02',exact=True)).to_be_visible()
    page.get_by_label("Open navigation").click()
    page.get_by_role("navigation").get_by_text("Overview").click()
    page.get_by_label("Open navigation").click()
    page.get_by_role("navigation").get_by_text("New Reconciliation").click()
    expect(ready).to_be_visible()
    page.reload(wait_until="networkidle")
    expect(page.locator("table")).to_have_count(0)
    for query, heading in [("?welcome","Welcome to ReconDesk"),("?preview=design-system","Design system")]:
        page.goto(base+"/"+query)
        expect(page.locator("h1")).to_have_text(heading)
    print("Import, replacement, cancellation, navigation, privacy and refresh passed")
    browser.close()



