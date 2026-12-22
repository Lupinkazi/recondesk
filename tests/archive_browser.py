"""Reuse the review fixture through reopening with archive checkpoints."""
import os
from accessibility_checks import audit
from playwright.sync_api import sync_playwright, expect
from review_browser import workflow

secret="synthetic vault phrase"

origin = os.getenv("RECON_URL","http://localhost:4186")
restriction = os.getenv("RECON_RESTRICTION")
journey = os.getenv("RECON_JOURNEY") == "1"

def setup(page):
    if os.getenv('RECON_DARK') == '1':
        page.emulate_media(color_scheme='dark')
        expect(page.locator('.workspace')).to_have_attribute('data-theme', 'dark')
    if restriction:
        tab=page
        tab.goto(origin+"/?page=license")
        tab.get_by_label("Licence token").fill(input())
        tab.get_by_role("button",name="Inspect licence").click()
        tab.get_by_label("Device label").fill("Disposable browser")
        tab.get_by_role("button",name="Activate device").click()
        expect(tab.get_by_role("status")).to_contain_text("Verified status")
        tab.get_by_role("button",name="Devices",exact=True).click()
        tab.get_by_role("button",name="Check licence status").click()
        expect(tab.locator(".state")).to_contain_text(restriction)

        page.goto(origin+"/?page=new",wait_until="networkidle")
    v=page.locator("section.vault")
    def click(name): v.get_by_text(name,exact=True).first.click()
    click("Create Local Vault")
    audit(page, "vault")
    for label in ("New passphrase","Confirm passphrase"):
        v.get_by_label(label,exact=True).fill(secret)
    v.locator("form button.primary").click()
    click("Clients")
    click("Create client")
    audit(page, "client")
    v.get_by_label("Display name").fill("Synthetic North")
    click("Save client")
    click("Select client")
    click("Clients")

def save(page,root,status):
    if journey:
        from export_checks import check_exports
        check_exports(page,root,status)
    def button(text): page.get_by_role("button",name=text,exact=True).first.click()
    if status=="DRAFT" and not journey:
        button("Create Local Vault")
        page.get_by_label("New passphrase",exact=True).fill(secret)
        page.get_by_label("Confirm passphrase",exact=True).fill(secret)
        page.locator("section.vault form button.primary").click()
    if status=="DRAFT":
        button("Saved Reconciliations")
        page.get_by_label("Archive name").fill("Synthetic close")
        if not journey: page.get_by_label("Save unassigned").check()
    button("Save reconciliation" if status=="DRAFT" else "Save New Revision")
    expect(page.locator("section.vault")).to_contain_text("Reconciliation saved locally.")

def restore(browser,page,size,errors,requests):
    def button(text): page.get_by_role("button",name=text,exact=True).first.click()

    if journey:
        page.set_viewport_size(dict(width=1440,height=1100))
        nav = page.get_by_role("navigation")
        nav.get_by_role("link",name="Overview").click()
        expect(page.locator(".activity")).to_contain_text("Synthetic close")
        expect(page.locator(".activity")).to_contain_text("1 saved reconciliations")
        nav.get_by_role("link",name="Reconciliations",exact=True).click()
        page.get_by_label("Search archives").fill("no such archive")
        expect(page.locator(".archive")).to_contain_text("No archives match")
        button("Clear filters")
        expect(page.locator(".archive article")).to_have_count(1)
        page.get_by_label("Transaction month").fill("2026-04")
        button("Check transaction month")
        expect(page.locator(".archive")).to_contain_text("Showing 2026-04")
        expect(page.locator(".archive article")).to_have_count(1)
        page.get_by_label("Transaction month").fill("1999-01")
        button("Check transaction month")
        expect(page.locator(".archive")).to_contain_text("Showing 1999-01")
        expect(page.locator(".archive article")).to_have_count(0)
        button("Clear filters")
        expect(page.locator(".archive article")).to_have_count(1)
        audit(page, "history")
        page.go_back()
        expect(page.locator(".activity")).to_contain_text("Synthetic close")
        button("Lock Now")
        expect(page.locator(".activity")).not_to_contain_text("Synthetic close")
        nav.get_by_role("link",name="New Reconciliation").click()
        button("Unlock Local Vault")
        page.get_by_label("Current passphrase").fill(secret)
        page.locator("section.vault form button.primary").click()
        button("Saved Reconciliations")
        page.once("dialog",lambda d:d.accept())
        button("Open Archive")
        expect(page.locator(".matching")).to_be_visible()
        button("Saved Reconciliations")
    a=page.locator(".archive")
    a.get_by_text("Revision history").click()
    for w in (320,390,768,1440): size(w)
    a.screenshot(path="screenshots/archive-management.png")
    button("Backup Center")
    audit(page, "backup")
    with page.expect_download() as download:
        button("Download encrypted backup")
    file=download.value.path()
    expect(a).to_contain_text("Download initiated")
    a.screenshot(path="screenshots/archive-backup.png")
    assert b"Synthetic close" not in file.read_bytes()
    if journey:
        page.get_by_role("navigation").get_by_role("link", name="Overview").click()
        expect(page.locator(".activity")).to_contain_text("Backup: Download initiated")
        expect(page.get_by_role("region",name="Recent reports")).to_be_visible()
        nav=page.get_by_role("navigation")
        nav.get_by_role("link",name="Reports",exact=True).click()
        page.get_by_text("Revision history",exact=True).first.click()
        page.get_by_role("button",name="Report history for revision").first.click()
        expect(page.locator("article span[role=status]")).to_contain_text("Settlement checks")
        nav.get_by_role("link",name="Overview").click()
        button("Lock Now")
        expect(page.locator(".activity")).not_to_contain_text("Download initiated")
        expect(page.get_by_role("region",name="Recent reports")).to_have_count(0)
    page=browser.new_page(viewport={"width":1440,"height":1100})
    if os.getenv('RECON_DARK') == '1':
        page.emulate_media(color_scheme='dark')
    page.set_default_timeout(8000)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("websocket",lambda ws:errors.append("Unexpected WebSocket"))
    page.context.on("request",lambda r:requests.append((r.url,r.method,r.post_data_buffer)))
    page.goto(origin,wait_until="networkidle")
    page.get_by_text("Restore Center").click()
    page.get_by_label("Encrypted backup").set_input_files(file)
    page.get_by_label("Backup passphrase").fill(secret)
    button("Verify backup")
    a=page.locator(".archive")
    expect(a).to_contain_text("Revisions: 3")
    a.screenshot(path="screenshots/archive-preview.png")
    audit(page, "restore")
    button("Install verified backup")
    button("Unlock Local Vault")
    page.get_by_label("Current passphrase").fill(secret)
    page.locator("section.vault form button.primary").click()
    button("Saved Reconciliations")
    a.get_by_text("Revision history").click()
    page.on("dialog",lambda d:d.accept())
    if journey: expect(a).to_contain_text("Synthetic North")
    button("Open revision 1")
    expect(page.locator(".matching")).to_be_visible()
    button("Saved Reconciliations")
    a.get_by_text("Revision history").click()
    button("Open revision 2")
    expect(page.locator(".rv")).to_contain_text("Read only")
    if journey:
        review=page.locator(".rv")
        review.get_by_role("button",name="Audit trail").first.click()
        expect(review).to_contain_text("Synthetic timing review")
    page.screenshot(path="screenshots/archive-restored.png")
    button("Saved Reconciliations")
    button("Open Archive")
    expect(page.locator(".matching")).to_be_visible()
    button("Open review workspace")
    expect(page.locator(".rv")).to_contain_text("Reopened",ignore_case=True)
    assert not errors,errors
    for u,m,b in requests:
        if restriction and u=="http://localhost:4199/device":
            import json
            assert m=="OPTIONS" or (m=="POST" and set(json.loads(b))=={"proof","publicKey"})
        else:
            assert u.startswith((origin+"/","blob:"+origin+"/","edge://","data:","chrome://resources/","chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/")) and not b and m=="GET",u
    if os.getenv("RECON_TRACE"):
        from pathlib import Path
        from urllib.parse import urlsplit
        lines=["method,path,body_bytes"]
        for u,m,b in requests:
            path=urlsplit(u).path if u.startswith(origin+"/") else urlsplit(u).scheme
            lines.append(f"{m},{path},{len(b or b'')}")
        Path(os.environ["RECON_TRACE"]).write_text("\n".join(lines)+"\n")
    print("Archive, revision history, clean restore, unlock, privacy and responsive checks passed")

os.environ.setdefault("RECON_URL","http://localhost:4186")
with sync_playwright() as pw:
    workflow(pw,save,restore,setup if journey else None)

