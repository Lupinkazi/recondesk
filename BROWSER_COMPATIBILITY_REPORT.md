# Browser matrix — Windows, synthetic profiles
Python Playwright with explicit launch channels via RECON_BROWSER. Local production assets on 4186, dev storage harness on 5186 and disposable licensing fixture on 4198/4199. Results combine initial runs with targeted reruns after fixes; not one uninterrupted run of a single artifact.

Browser | Import, mapping, normalization | Matching, review, exports | Vault, archive, storage | Mock activation/offline
---|---|---|---|---
Chrome 159.0.8154.60 | PASS | PASS | PASS | PASS
Edge 159.0.4402.55 | PASS | PASS | PASS | PASS
Chromium 156.0.8078.4 | PASS | PASS | PASS | PASS
Firefox 157.0 | PASS | PASS | PASS | PASS
Playwright WebKit 27.2 | PASS | PASS | PASS | PASS
Safari macOS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED

The ten suites per engine cover multi-sheet selection, worker cancellation, reload, responsive widths, missing WASM/retry, SQL error recovery, manual decisions, PDF inspection, downloads, templates, crypto, quota injection, tampering and restoration. Separate mixed CSV/XLSX journey passed all five engines. Real sandbox payments are not part of the fixture.

Initial failures: overlapping local licensing ports (rerun serially); Chromium delayed same-origin font request; WebKit same-origin blob GETs; Chrome built-in PDF viewer resources. Tests distinguish those from external requests and still check request method and body. Firefox offline timeout now returns a consistent message within the 15-second fetch deadline plus test margin. WebKit lacks worker OffscreenCanvas here. Validated summary rendering now falls back to a document canvas, retaining the PDF image assertion.

Mobile Chromium and WebKit 390px touch emulation: product, dashboard, drawer interaction, new reconciliation and licensing smoke only. Desktop suites also check narrow layouts down to 320px. Physical mobile, macOS Safari, background tab suspension, browser eviction, all mobile downloads and actual remote TLS remain outstanding. Repeat python tests/matrix.py serially and use RECON_JOURNEY=1 with python tests/archive_browser.py per engine.

## Block 14 — physical Safari gate: BLOCKED

Windows host, no connected Mac. No physical Safari results. The prior desktop table is historical; WebKit is not Safari. Use a real Mac on a supported macOS release with the current stable, security-supported Safari listed by Apple. Record both exact versions, hardware, build ID, UTC time and tester. Use a fresh non-private Safari profile, default protections and an isolated HTTPS staging origin configured with sandbox verification keys. Never use production credentials. Enable Safari Settings > Advanced > Show features for web developers. Open Web Inspector (Option-Command-I), Network, Console and Storage. Do not save raw authentication requests.

1. Load the root, reload New Reconciliation and Licensing & Activation directly. Check title, navigation, no uncaught errors, valid TLS and same-origin static GETs. Confirm no DuckDB download before matching on cold startup.
2. With a sandbox test licence only, inspect the token, set a synthetic device label, activate and verify the signed status. Hide the token before recording evidence. Create a local vault with a disposable passphrase and create/select a synthetic client. Check IndexedDB records exist without readable transaction descriptions.
3. Import [bank.csv](docs/safari-fixtures/bank.csv) and [ledger.xlsx](docs/safari-fixtures/ledger.xlsx), sheet Ledger. Preview three data rows each; confirm reference 0001, the quoted amount and blank debit/credit positions. Select row 1 as header, choose debit-credit for ledger, apply suggestions, check assignments and confirm both mappings.
4. Choose AD on both sides. Bank: DD/MM/YYYY, International, Positive inflow, Cr/Dr. Ledger: YYYY-MM-DD, Plain, Debit inflow, default NPR and acknowledge. Normalize, inspect and confirm. Expect NPR inflow 1,610.00, outflow 200.00 and net 1,410.00 each. Stop on any discrepancy.
5. Set date tolerance to one day. Run Matching. Confirm worker JS and application/wasm return 200 on first load, match the release manifest after decoding, and show no CSP/worker errors. Inspect A21 (one-day difference), review all pairs and exceptions, save draft, finalize with confirmation and save a new revision. Verify read-only state and audit entries.
6. Generate and download PDF, Excel and audit CSV. Open in Preview and a spreadsheet reader. Check finalized status, row counts, currency, exact totals and leading zeros in the workbook. Confirm no financial data sent in URLs, request bodies or sockets.
7. Lock, close all app tabs, relaunch, unlock and open both revisions. Download an encrypted backup. In a second fresh profile on the same origin, open Restore Center, select the backup, check a wrong passphrase fails without installation, then verify and install with the correct one. Unlock and compare client, revisions, audit, totals and export. Device activation must not transfer via backup.
8. In the first profile after an online match and service-worker control, disable network at macOS level. Reload, verify saved licence status, unlock and repeat matching and export. A status refresh must fail safely. Reconnect and refresh. Record each step PASS/FAIL/BLOCKED/NOT TESTED with redacted evidence. Repeat keyboard and VoiceOver checks per [accessibility audit](ACCESSIBILITY_AUDIT.md).

## Block 14 results

[Matrix exit codes](docs/block14/matrix.txt) (0 is pass): 49/50 initially. Chromium import matched two regions after the first accessibility edit. The preview now uses a named focusable group instead of a second region. The [unchanged import suite](docs/block14/import-retest.txt) passed. All ten categories covered on each of Chromium, WebKit, Firefox, Edge and Chrome. Some Chromium checks overlapped the rebuild; this is not an immutable remote deployment. Licensing uses its own signed local build, storage uses the development harness.

Mixed CSV/XLSX journey with synthetic vault, matching, finalization, downloads, revisions and clean restore: [Chromium](docs/block14/extended.txt), [Firefox](docs/block14/firefox/journey.txt), [Chrome](docs/block14/chrome/journey.txt), [Edge local Pages](docs/block14/emulator/journey.txt), [Playwright WebKit local enforced candidate](docs/block14/csp/run.txt). Physical Safari remains BLOCKED.

[Full Chromium repeat](docs/block14/chromium-final.txt) on the final build: all ten categories returned 0, including the unchanged import suite.
