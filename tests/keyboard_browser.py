"""Keyboard regression for preview overflow and modal return focus; local build only."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

Path("logs/block14/screenshots").mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    for name in ("chromium", "firefox", "webkit"):
        browser = getattr(pw, name).launch()
        page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        page.goto("http://localhost:4186/", wait_until="networkidle")
        for label in ("Open navigation", "How it works"):
            target = page.get_by_role("button", name=label)
            target.click()
            expect(page.get_by_role("dialog")).to_be_visible()
            page.keyboard.press("Escape")
            expect(target).to_be_focused(timeout=2000)
            print(name, label, "Escape returned focus", flush=True)
        page.goto("http://localhost:4186/?page=new", wait_until="networkidle")
        page.locator("input[type=file]").first.set_input_files(dict(name="wide.csv", mimeType="text/csv",
            buffer=(",".join("column"+str(i) for i in range(18))+"\n").encode()))
        preview = page.get_by_role("group", name="Bank statement preview")
        expect(preview).to_be_visible()
        for _ in range(45):
            if preview.evaluate("el => el === document.activeElement"):
                break
            page.keyboard.press("Tab")
        expect(preview).to_be_focused(timeout=1000)
        print(name, "Tab reached preview", flush=True)
        page.keyboard.press("ArrowRight")
        for _ in range(25):
            if preview.evaluate("el => el.scrollLeft > 0"):
                break
            page.wait_for_timeout(100)
        assert preview.evaluate("el => el.scrollLeft > 0"), name
        print(name, "preview scrolled", flush=True)
        if name == "chromium":
            page.screenshot(path="logs/block14/screenshots/preview-keyboard.png")
        browser.close()
