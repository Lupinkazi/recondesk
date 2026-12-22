"""Chromium emulation, not physical device evidence."""
from playwright.sync_api import sync_playwright, expect
from accessibility_checks import audit

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width":320,"height":700},has_touch=True,is_mobile=True,color_scheme="dark")
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    for path in ["/product.html","/?page=new"]:
        page.goto("http://localhost:4186"+path,wait_until="networkidle")
        print(path,page.evaluate("""() => {
          const nav=performance.getEntriesByType('navigation')[0]
          return {load:nav.loadEventEnd,bytes:nav.transferSize+performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0)}
        }"""),flush=True)
        if path.endswith("new"):
            page.get_by_text("Reusable import profile").first.click()
            page.get_by_label("Starting point").first.select_option(label="European")
            expect(page.get_by_label("CSV separator")).to_have_value("semicolon")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        audit(page,path)
    browser.close()
