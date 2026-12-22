"""Local configured build served by stage.py before Pages packaging; disposable Chromium only."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

manifest = Path("dist/offline.js").read_text(encoding="utf8")
paths = json.loads(manifest.split("const files=", 1)[1].splitlines()[0])
matching = [p for p in paths if p.endswith(".wasm") or "duckdb-" in p or "/database-" in p]
assert len(matching) >= 3

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.goto("http://localhost:4186/?page=new", wait_until="networkidle")
    page.evaluate("""() => Promise.race([
        new Promise(resolve => {
            if (navigator.serviceWorker.controller) resolve()
            else navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true})
        }),
        new Promise((_, reject) => setTimeout(() => reject(Error('No controller; check licensing configuration')), 15000))
    ])""")

    def status():
        return page.evaluate("""() => new Promise((resolve, reject) => {
            const channel = new MessageChannel()
            const timer = setTimeout(() => reject(Error('Cache check timed out')), 5000)
            channel.port1.onmessage = event => { clearTimeout(timer); resolve(event.data) }
            navigator.serviceWorker.controller.postMessage('matching-assets-v1', [channel.port2])
        })""")

    def load():
        return page.evaluate("""paths => Promise.all(paths.map(async path => {
            try {
                const response = await fetch(path)
                return response.ok && (path.endsWith('.wasm')
                    ? WebAssembly.validate(await response.arrayBuffer())
                    : !!(await response.text()).length)
            } catch { return false }
        }))""", matching)

    assert status() == "missing"
    page.context.set_offline(True)
    page.reload(wait_until="networkidle")
    expect(page.locator(".workspace")).to_be_visible()
    assert not any(load())
    page.context.set_offline(False)
    assert all(load()) and status() == "present"
    page.context.set_offline(True)
    page.reload(wait_until="networkidle")
    expect(page.locator(".workspace")).to_be_visible()
    assert all(load())
    print("Cold missing, offline shell, reconnect, warm offline assets and WASM passed")
    browser.close()
