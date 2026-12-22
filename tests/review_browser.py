from browser_engine import launch
from accessibility_checks import audit
"""Synthetic workflow against production preview."""
import os
from export_checks import check_exports
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def workflow(pw, check=check_exports, after_reopen=None, setup=None):
    browser = launch(pw)
    page = browser.new_page(service_workers="block" if os.getenv("RECON_RESTRICTION") else "allow",viewport={"width": 1440, "height": 1100})
    page.set_default_timeout(15000)
    if os.getenv("AXE_PATH"):
        page.add_init_script(path=os.environ["AXE_PATH"])
        page.emulate_media(reduced_motion="reduce")
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    origin=os.getenv("RECON_URL", "http://localhost:4174")
    if setup:
        page.on("websocket",lambda ws:errors.append("Unexpected WebSocket"))
        page.context.on("request", lambda r: requests.append((r.url, r.method, r.post_data_buffer)))
        page.goto(origin,wait_until="networkidle")
        page.get_by_role("navigation").get_by_text("New Reconciliation").click()
    else:
        page.goto(origin + "/?page=new", wait_until="networkidle")
        page.context.on("request", lambda r: requests.append((r.url, r.method, r.post_data_buffer)))
    if setup:
        setup(page)
    area = page.get_by_role("region", name="Column mapping")
    def upload(i, text):
        if setup and i:
            import subprocess, json
            data = subprocess.check_output(["node","--input-type=module","-e", """
                import ExcelJS from 'exceljs'
                const book = new ExcelJS.Workbook()
                book.addWorksheet('Ledger').addRows(JSON.parse(process.argv[1]))
                process.stdout.write(Buffer.from(await book.xlsx.writeBuffer()))
            """,json.dumps([line.split(',') for line in text.splitlines()])])
            page.locator('input[type=file]').nth(i).set_input_files(dict(name="台帳.xlsx",mimeType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer=data))
            return
        page.locator('input[type=file]').nth(i).set_input_files(dict(name=("नेपाल.csv" if i==0 else "台帳.csv"), mimeType="text/csv", buffer=text.encode()))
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
        audit(page, "mapping")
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
            audit(page, "errors")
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
    click("Run Matching")
    click("Open review workspace")
    root=page.locator(".rv")
    dialog=root.locator("dialog")
    def size(w):
        page.set_viewport_size({"width":w,"height":1050})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
    for w in (320,390,768,1024,1280,1440):
        size(w)
        if w in (390,1440):
            root.screenshot(path=f"screenshots/review-{w}.png")
    click("Check opening and closing balances")
    control = root.get_by_role("group", name="Bank / USD")
    control.get_by_label("Opening balance").fill("500.05")
    control.get_by_label("Closing balance").fill("300.04")
    expect(control).to_contain_text("Expected closing: 300.05")
    expect(control).to_contain_text("Entered minus expected: -0.01")
    expect(root.get_by_role("group",name="Bank / NPR")).to_contain_text("Inflows 2450")
    expect(root.get_by_role("group",name="Ledger / NPR")).to_contain_text("Outflows 200")
    size(320)
    audit(page, "balance checks")
    size(1440)
    click("Check opening and closing balances")
    click("Check opening and closing balances")
    expect(control.get_by_label("Opening balance")).to_have_value("")
    click("Check opening and closing balances")
    check(page,root,"DRAFT")
    audit(page, "review")
    tab("All")
    root.get_by_label("Search",exact=True).fill("0001")
    expect(root.locator("tbody tr")).to_have_count(1)
    root.get_by_role("combobox",name="Sort").select_option("Reference")
    click("Reset")
    tab("Needs Review")
    click("Inspect")
    for w in (320,390,768,1024,1280,1440):
        size(w)
        assert dialog.evaluate("d=>d.scrollWidth<=d.clientWidth && d.offsetHeight<=innerHeight"),w
    dialog.screenshot(path="screenshots/review-comparison.png")
    audit(page, "dialog")
    click("Accept match")
    click("Inspect")
    click("Accept match")
    tab("Matched")
    root.get_by_role("button",name="Inspect").last.click()
    click("Reassign · keep ledger")
    dialog.get_by_label("New bank").fill("6")
    dialog.get_by_role("checkbox").check()
    click("Confirm reassignment")
    tab("Duplicate Candidates")
    click("Inspect")
    click("Not a duplicate")
    for section in ("Bank Only","Ledger Only","Ineligible"):
        tab(section)
        while root.locator("tbody tr").filter(has_text="Unacknowledged").count():
            root.locator("tbody tr").filter(has_text="Unacknowledged").first.get_by_text("Inspect").click()
            dialog.get_by_label("Review note").fill("Synthetic timing review")
            click("Acknowledge exception")
    tab("Finalization")
    root.screenshot(path="screenshots/review-summary.png")
    click("Finalize reconciliation")
    dialog.get_by_role("checkbox").check()
    click("Confirm finalization")
    expect(root).to_contain_text("Read only")
    check(page,root,"FINALIZED")
    click("Reopen reconciliation")
    dialog.get_by_label("Review note").fill("Synthetic correction")
    click("Confirm reopening")
    check(page,root,"REOPENED")
    if after_reopen:
        return after_reopen(browser,page,size,errors,requests)
    tab("Audit trail")
    expect(root).to_contain_text("reopened")
    expect(root).to_contain_text("mapping-confirmed")
    expect(root).to_contain_text("normalization-confirmed")
    root.screenshot(path="screenshots/review-audit.png")
    tab("Matched")
    click("Inspect")
    dialog.get_by_role("checkbox").check()
    click("Unmatch")
    tab("Bank Only")
    root.locator("tbody tr").filter(has_text="0001").get_by_text("Inspect").click()
    click("Pair manually")
    dialog.get_by_label("New ledger").fill("3")
    expect(dialog.get_by_role("alert")).to_contain_text("Cannot pair")
    expect(dialog.get_by_text("Create manual match")).to_have_count(0)
    dialog.get_by_label("New ledger").fill("2")
    dialog.get_by_role("checkbox").check()
    click("Create manual match")
    tab("Matched")
    expect(root.locator("tbody")).to_contain_text("0001")
    assert not errors,errors
    origin=page.url.split('/?')[0]+'/'
    requests=[r for r in requests if not (r[1]=="GET" and not r[2] and r[0].startswith(("edge://downloads-hub/","edge://fileicon/","edge://resources/","chrome://resources/","chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/")))]
    unexpected=[url for url,method,body in requests if not (url.startswith((origin,'blob:'+origin)) and '?' not in url and method=="GET" and not body)]
    assert not unexpected,unexpected
    assert page.evaluate("!localStorage.length && !sessionStorage.length && indexedDB.databases().then(d=>!d.length)")
    page.reload()
    expect(root).to_have_count(0)
    print("Review, responsive widths, privacy and refresh passed")



if __name__=="__main__":
    with sync_playwright() as pw:
        workflow(pw)


