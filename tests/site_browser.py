"""Run against generated private preview. Serve only static files on loopback."""
import functools, http.server, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from accessibility_checks import audit

root = Path(os.getenv("SITE_ROOT", "dist-site"))
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = "http://127.0.0.1:"+str(server.server_port)
    browser = pw.chromium.launch()
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: None if r.url.startswith(origin+"/") and r.method=="GET" else errors.append(r.url))
    if os.getenv("AXE_PATH"):
        page.add_init_script(path=os.environ["AXE_PATH"])
    paths = ["/"] + sorted("/guide/"+p.name+"/" for p in (root/"guide").iterdir() if p.is_dir()) + ["/404.html"]
    assert len(paths)==18
    for path in paths:
        page.goto(origin+path)
        expect(page.locator("h1")).to_have_count(1)
        for width in [320, 390, 768, 1440]:
            page.set_viewport_size({"width":width, "height":900})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (path,width)
        if path=="/" and os.getenv("SITE_SHOT"):
            page.screenshot(path=os.environ["SITE_SHOT"])
        audit(page,path)
        if page.locator("#match").count():
            page.locator("#match").click()
            expect(page.locator("#result")).to_contain_text("$18.00")
            page.locator("#match").click()
            expect(page.locator("#result")).to_contain_text("three sample")
    page.set_viewport_size({"width":390,"height":844})
    page.goto(origin+"/")
    page.locator("#toggle").press("Enter")
    expect(page.locator("#links")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#toggle")).to_be_focused()
    page.emulate_media(color_scheme="dark", reduced_motion="reduce")
    audit(page,"dark mobile")
    assert not page.evaluate("localStorage.length || sessionStorage.length || indexedDB.databases().then(d=>d.length)")
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Static pages, reflow, demo reset, keyboard and isolation passed")
