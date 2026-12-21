"""Use a disposable profile without a service worker to check the fallback."""
import json
from playwright.sync_api import sync_playwright, expect
from accessibility_checks import audit
from browser_engine import launch

with sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(service_workers='block')
    page.goto('http://localhost:4186/?page=help&private=private-marker', wait_until='networkidle')
    expect(page.get_by_role('heading', name='Browser diagnostics')).to_be_visible()
    page.evaluate("document.fonts.ready.then(() => true)")
    requests = []
    page.on('request', lambda r: requests.append(r.url))
    page.get_by_role('button', name='Check this browser').click()
    expect(page.get_by_role('status')).to_have_text('Matching assets: unknown')
    with page.expect_download() as download:
        page.get_by_role('button', name='Download diagnostics').click()
    result = download.value
    assert result.suggested_filename == 'recondesk-diagnostics.json'
    data = result.path().read_text()
    assert data == page.locator('main pre').inner_text() and 'private-marker' not in data
    assert json.loads(data)['controlled'] is False
    assert all(url.startswith('blob:http://localhost:4186/') for url in requests), requests
    for width in (1280, 320):
        page.set_viewport_size(dict(width=width, height=800))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        audit(page, 'help '+str(width))
    browser.close()
