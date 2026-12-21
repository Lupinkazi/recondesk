from browser_engine import launch
"""Synthetic workflow against production preview."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={"width": 1440, "height": 1100})
    page.set_default_timeout(4000)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(error.name))
    page.goto(os.getenv("RECON_URL", "http://localhost:4174") + "/?page=new", wait_until="networkidle")
    page.context.on("request", lambda r: requests.append((r.url, r.method, r.post_data_buffer)))
    area = page.get_by_role("region", name="Column mapping")
    def upload(i, text):
        page.locator('input[type=file]').nth(i).set_input_files(dict(name=f"Sample{i}.csv", mimeType="text/csv", buffer=text.encode()))
    for i, text in enumerate([
        'Date,Description,Reference,Amount,Currency,Direction\n25/03/2026,Deposit,0001,"1,234.50",npr,Cr\n03/04/2026,Transfer,0002,-200.00,USD,Dr',
        'Date,Description,Reference,Debit,Credit\n2026-03-25,Deposit,0001,1234.50,\n2026-04-03,Transfer,0002,,200.00']):
        upload(i, text)
        area.locator(".map-grid .rd-Card").nth(i).get_by_role("button").click()
        area.get_by_label("Header row", exact=True).fill("1")
        area.get_by_text("Use header row").click()
        if i:
            area.get_by_label("Amount representation").select_option("debit-credit")
        area.get_by_text("Apply Suggestions").click()
    area.get_by_text("Confirm Mappings",exact=True).click()
    bank_card=page.get_by_role("region",name="Bank Statement",exact=True)
    bank_card.get_by_text("Reusable import profile").click()
    bank_card.get_by_label("Starting point").select_option(label="United States")
    bank_card.get_by_text("Duplicate profile").click()
    bank_card.get_by_label("Profile name").fill("Synthetic bank")
    with page.expect_download() as download:
        bank_card.get_by_text("Export profile").click()
    bank_card.get_by_text("Clear profile").click()
    bank_card.get_by_label("Import profile").set_input_files(download.value.path())
    expect(bank_card.get_by_label("Profile name")).to_have_value("Synthetic bank")
    bank_card.get_by_text("Reusable import profile").click()
    panels = page.locator(".normalization")
    panels.first.get_by_text("Apply Synthetic bank and review settings").click()
    expect(panels.first.get_by_label("Input date format",exact=True)).to_have_value("MM/DD/YYYY")
    for i, name in enumerate(["bank", "ledger"]):
        panel = panels.nth(i)
        def choose(label, value):
            panel.get_by_label(label,exact=True).select_option(value)
        choose("Regional starting point","NP" if i else "US")
        expect(panel.get_by_label("Input date format",exact=True)).to_have_value("YYYY-MM-DD" if i else "MM/DD/YYYY")
        expect(panel.get_by_label("Default currency",exact=True)).to_have_value("NPR" if i else "")
        expect(panel.get_by_label("Direction rule",exact=True)).to_have_value("")
        if i: expect(panel.get_by_role("checkbox")).not_to_be_checked()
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
        Path("screenshots").mkdir(exist_ok=True)
        panel.screenshot(path=f"screenshots/normalized-{name}.png")
    page.set_viewport_size({"width": 360, "height": 800})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_text("Back to Overview").click()
    page.go_back()
    expect(panels.get_by_text("Confirmed",exact=True)).to_have_count(2)
    upload(0,"Date,Amount\n2026-01-01,1")
    expect(panels).to_have_count(1)
    expect(panels).to_contain_text("Accounting Ledger")
    page.get_by_role("region",name="Accounting Ledger",exact=True).get_by_text("Remove").click()
    expect(panels).to_have_count(0)
    origin = page.url.split('/?')[0]+'/'
    assert all((url.startswith(origin) and '?' not in url and url.endswith(('.js','.svg','.woff2')) or (url.startswith("blob:"+origin) and "?" not in url)) and method=="GET" and not body for url,method,body in requests), requests
    assert page.evaluate("!localStorage.length && !sessionStorage.length && indexedDB.databases().then(d=>!d.length)")
    page.reload()
    expect(area).to_have_count(0)
    assert not errors, errors
    print("Normalization, correction, confirmation, navigation, invalidation, privacy and refresh passed")
    browser.close()


