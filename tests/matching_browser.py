from browser_engine import launch
"""Synthetic workflow against production preview."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={"width": 1440, "height": 1100})
    page.set_default_timeout(15000)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(os.getenv("RECON_URL", "http://localhost:4174") + "/?page=new", wait_until="networkidle")
    page.context.on("request", lambda r: requests.append((r.url, r.method, r.post_data_buffer)))
    area = page.get_by_role("region", name="Column mapping")
    def upload(i, text):
        page.locator('input[type=file]').nth(i).set_input_files(dict(name=f"Sample{i}.csv", mimeType="text/csv", buffer=text.encode()))
    for i, text in enumerate([
        'Date,Description,Reference,Amount,Currency,Direction\n25/03/2026,Deposit,0001,"1,234.50",npr,Cr\n03/04/2026,Transfer,0002,-200.00,USD,Dr\n05/04/2026,Service,A21,375.50,NPR,Cr\n06/04/2026,Transfer,R09,420,NPR,Cr\n06/04/2026,Transfer,R09,420,NPR,Cr\n07/04/2026,Cash,Z01,0,NPR,',
        'Date,Description,Reference,Debit,Credit\n2026-03-25,Deposit,0001,1234.50,\n2026-04-03,Transfer,0002,,200.00\n2026-04-06,Service,A21,375.50,\n2026-04-06,Transfer,R09,420,']):
        upload(i, text)
        area.locator(".map-grid .rd-Card").nth(i).get_by_role("button").click()
        area.get_by_label("Header row", exact=True).fill("1")
        area.get_by_text("Use header row").click()
        if i:
            area.get_by_label("Amount representation").select_option("debit-credit")
        area.get_by_text("Apply Suggestions").click()
    area.get_by_text("Confirm Mappings",exact=True).click()
    panels = page.locator(".normalization")
    for i, name in enumerate(["bank", "ledger"]):
        panel = panels.nth(i)
        def choose(label, value):
            panel.get_by_label(label,exact=True).select_option(value)
        choose("Calendar","AD")
        choose("Input date format","YYYY-MM-DD" if i else "MM/DD/YYYY")
        choose("Number profile","Plain" if i else "International")
        choose("Direction rule","Debit inflow" if i else "Positive inflow")
        run = panel.get_by_text("Normalize",exact=True)
        if i:
            choose("Default currency","NPR")
            panel.get_by_role("checkbox").check()
        else:
            panel.get_by_label("inflow labels").fill("Cr")
            panel.get_by_label("outflow labels").fill("Wrong")
            run.click()
            expect(panel).to_contain_text("Invalid month")
            expect(panel).to_contain_text("Unknown or ambiguous")
            choose("Input date format","DD/MM/YYYY")
            expect(panel.locator("table")).to_have_count(0)
            panel.get_by_label("outflow labels").fill("Dr")
        run.click()
        expect(panel.locator("table")).to_contain_text("1234.50")
        expect(panel.locator("table")).to_contain_text("2026-04-03")
        panel.get_by_text("Confirm normalized data").click()
        expect(panel.get_by_text("Confirmed",exact=True)).to_be_visible()
    root = page.locator(".matching")
    def click(text):
        root.get_by_role("button",name=text,exact=True).first.click()
    def capture(name):
        root.screenshot(path="screenshots/matching-"+name+".png")
    def tab(name):
        root.get_by_role("button",name=name).first.click()
    root.get_by_label("Date tolerance").select_option("1")
    capture("configuration")
    click("Run Matching")
    click("Cancel matching")
    expect(root.get_by_text("Run Matching")).to_be_enabled()
    assert not errors,errors
    page.context.route("**/*.wasm",lambda route:route.abort())
    click("Run Matching")
    expect(root.get_by_text("Retry matching")).to_be_visible(timeout=25000)
    assert errors in ([], ["Failed to fetch"]), errors
    errors.clear()
    page.context.unroute("**/*.wasm")
    # Corrupt one prepared query in this test page only. The real worker must reject it.
    page.evaluate("""() => {
      const post=Worker.prototype.postMessage
      window.sqlCalls=[]
      Worker.prototype.postMessage=function(message,...rest){
        window.sqlCalls.push(message.type)
        if(message.type==='CREATE_PREPARED' && !window.injected){
          message.data[1]='SELECT nonexistent_column FROM bank_transactions'
          window.injected=true
        }
        return post.call(this,message,...rest)
      }
    }""")
    click("Retry matching")
    expect(root.get_by_text("Retry matching")).to_be_visible(timeout=25000)
    assert page.evaluate("window.injected && window.sqlCalls.includes('DISCONNECT')")
    click("Retry matching")
    expect(root).to_contain_text("Exact Matches (1)",timeout=25000)
    settlements = root.get_by_label("Preview grouped settlements")
    expect(settlements).not_to_be_checked()
    settlements.check()
    expect(root).to_contain_text("settlement-control-v2")
    settlements.uncheck()
    expect(root).not_to_contain_text("settlement-control-v2")
    for text in ["Needs Review (3)","Duplicate Candidates (2)","Bank Only (1)","Ledger Only (1)","Ineligible (1)"]:
        expect(root).to_contain_text(text)
    assert page.evaluate("['RUN_PREPARED','CLOSE_PREPARED','DISCONNECT'].every(x=>sqlCalls.includes(x))")
    assert not any('duckdb' in worker.url for worker in page.workers)
    capture("overview")
    click("View Details")
    expect(root).to_contain_text("Exact reference, amount")
    capture("exact")
    for name,slug in [("Bank Only","bank"),("Ledger Only","ledger"),("Duplicate Candidates","duplicates"),("Needs Review","review")]:
        tab(name)
        click("View Details")
        capture(slug)
    click("Accept Match")
    expect(root).to_contain_text("Accepted (1)")
    click("View Details")
    click("Reject Candidate")
    expect(root).to_contain_text("Rejected (1)")
    for name in ["Rejected","Accepted"]:
        tab(name)
        click("View Details")
        click("Undo decision")
    expect(root).to_contain_text("Needs Review (3)")
    tab("Needs Review")
    page.set_viewport_size({"width":360,"height":800})
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    capture("mobile")
    page.get_by_text("Back to Overview").click()
    page.go_back()
    expect(root).to_contain_text("Needs Review (3)")
    root.get_by_label("Date tolerance").select_option("0")
    expect(root).not_to_contain_text("Matching results")
    click("Run Matching")
    expect(root).to_contain_text("Needs Review (2)")
    upload(1,"Date,Amount\n2026-01-01,1")
    expect(root).not_to_contain_text("Matching results")
    expect(root.get_by_text("Run Matching")).to_be_disabled()
    page.get_by_role("region",name="Accounting Ledger",exact=True).get_by_text("Remove").click()
    expect(root).to_have_count(0)
    origin = page.url.split('/?')[0]+'/'
    assert all((url.startswith(origin) and '?' not in url and url.endswith(('.js','.svg','.wasm','.css','.woff2')) or (url.startswith("blob:"+origin) and "?" not in url)) and method=="GET" and not body for url,method,body in requests), requests
    assert any("duckdb-browser-mvp.worker" in r[0] for r in requests)
    assert any(".wasm" in r[0] for r in requests)
    assert page.evaluate("!localStorage.length && !sessionStorage.length && indexedDB.databases().then(d=>!d.length)")
    page.reload()
    expect(root).to_have_count(0)
    assert not errors,errors
    print("Matching, decisions, invalidation, retry and privacy passed",len(requests),errors)
    browser.close()




