# Accessibility assessment — Block 14, WCAG 2.2 AA target

**Full assessment BLOCKED. No conformance claim.** Windows, synthetic profiles. Automated findings are scoped to exercised states, tags and viewports.

| Area | Result | Evidence |
|---|---|---|
| Focus after closing navigation | PASS | [Before](docs/block14/lab-before.txt): mobile WebKit returned BODY. Focus the invoker before showModal in drawer and help. [Retest](docs/block14/lab-final.txt) asserts the actual navigation button. |
| Keyboard access to preview tables | PASS | [Before](docs/block14/axe.txt): scrollable-region-focusable twice at mapping. Named, focusable scroll groups now expose raw and mapped previews. A first region role collided with the import landmark; group resolves it without changing the import selector. [Import retest](docs/block14/import-retest.txt). |
| Dialog and scrolling sample | PASS | [Chromium, Firefox and WebKit](docs/block14/keyboard-tab.txt): click, Escape, return focus for navigation and help; Tab reaches the wide preview and ArrowRight scrolls it. [Visible focus](docs/block14/screenshots/preview-keyboard.png). |
| Automated contrast, labels, form structure, headers and target rules | PASS | Chromium axe tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa. [Initial screens](docs/block14/lab-final.txt) and [populated states](docs/block14/extended.txt): vault, client, both mappings, normalization errors, export failure, workbook, review, comparison, backup and restore. No returned violations. Incomplete rules not counted as passes. |
| Responsive and motion samples | PASS | Import controls tested at 320, 390, 768, 1024, 1280 and 1440 CSS px including button height and overflow; review dialog fit checks. Mixed workflow under reduced motion. CSS gates sampled transitions on no-preference. |
| Live announcements and screen reader interaction | BLOCKED | No NVDA or VoiceOver listening session. Status and alert roles, table captions, row/column headers and accessible names inspected; DOM presence cannot establish spoken output. |
| Complete keyboard path, zoom, non-text contrast and all touch states | NOT TESTED | No full human walkthrough or physical touch run. |

Manual browser sample at 1024 CSS px: eight Tab presses traversed three navigation links, vault creation, continue, restore, new reconciliation and help. Enter focused Close with a blue outline. Enter on Close returned to help. Escape did not dismiss in the integrated browser sample; standalone Playwright passed on three engines. Recheck with a physical keyboard. Visual review of the 390px screenshot shows a visible preview focus ring. Neither is a human assistive-technology sign-off.

Reproduce with the local servers in [deployment guide](DEPLOYMENT_GUIDE.md), AXE_PATH set to local axe.min.js, python tests/lab.py, python tests/keyboard_browser.py and RECON_BROWSER=chromium RECON_JOURNEY=1 python tests/archive_browser.py. Keep screenshots synthetic.

Remaining manual protocol: run the [Safari fixture](BROWSER_COMPATIBILITY_REPORT.md) with VoiceOver and separately Windows NVDA with Firefox. Enable full keyboard access; use only Tab, Shift+Tab, arrows, Space, Enter and Escape. Include templates, reassignment and recovery. Verify visible unobscured focus, no escape into background content, return on dismiss, labels, row and column context, error association and single spoken progress/completion. Repeat at 200% text and 400% zoom, reduced motion and forced colors. Measure text 4.5:1 (large 3:1), essential non-text 3:1 and 24 CSS px targets or applicable spacing exceptions. Record exact versions, step, expected and actual speech, failures and retests.
