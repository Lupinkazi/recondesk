# Feature freeze checkpoint — 2026-12-22

Proposed **1.0.0-rc.2**, not tagged. Build metadata remains **1.0.0-rc.1**. This checkpoint supersedes the decisions and timing samples below. Started at 69d2713; application change de50b68, checks through 8c0c31c. No push, merge, remote provisioning, migration, DNS change, deployment or payment activation.

**Local GO** for synthetic evaluation. **Hosted staging NO-GO** pending owner authorization, protected origins, sandbox bindings and approved artifact. **Technical release NO-GO** pending hosted security, recovery, performance, financial and device sign-off. **Commercial NO-GO** additionally requires seller eligibility, payout and merchant evidence, approved policies and support readiness. Stop feature work. Use the [staging checklist](STAGING_VALIDATION_CHECKLIST.md) for owner inputs, [setup](STAGING_SETUP.md) for commands and [recovery](DISASTER_RECOVERY_PLAN.md) for rollback.

## Regression evidence and remaining limits

- ExcelJS 4.4.0 Node streaming reader accessed model.sheets before workbook metadata. Moving shared strings first in the generated ZIP reproduced 5/5. Deferring strings alone also failed under repetition. The compatibility fixture now places workbook, relationships and strings before the sheet, retaining XML, extended formatting and default streaming row checks. The app regression exercises original and strings-first bytes through openWorkbook/readSheet. 100 repetitions of all three compatibility tests passed. This fixes the fixture, **not** arbitrary ZIP order in the upstream streaming reader. No dependency change. Browser imports use non-streaming load in a dedicated module worker. Timeout, cancellation, replacement and stale-worker guards remain.
- Clean npm ci on Node 24.21.0, app and Worker TypeScript, ESLint, 100/100 Node tests on three complete runs (original 97 retained), full and production-only npm audits zero findings. Production, standalone site, staging, local Pages package and sandbox Worker dry-run passed. Staging used licensing.invalid, an ephemeral public key and checkout off. Local production without API enables trial access and does not register the offline worker. **Neither artifact is for hosting.**
- Chromium: import, mapping, normalization, matching, review, archives, vault, both storage suites and simulated licensing passed. One repeat archive run hit a Windows screenshot write error; isolated rerun and full journey passed. A two-build test created a backup using 69d2713 matching code (only changed application module), switched to current production code, verified, installed and unlocked three revisions including read-only final and reopened history. Tamper, interrupted writes, conflicts and quota recovery tested. No assurance for untested historical versions.
- Sampled website and documentation navigation, dashboard, workspace, profile duplication/export/reimport, review, reports, vault, licensing, settings and help. 18 public pages; 38 clean axe scans in the final journey/site/appearance/help/constrained set, not unique screens. Chromium, Firefox and WebKit import/replacement/cancellation and keyboard checks passed. No verified UI defect requiring changes. Actual Safari, physical mobile, assistive technology sign-off, hosted staging and real merchant tests **BLOCKED**. Emulation is not hardware evidence.
- Eight v1 presets: Unicode and BOM UTF-16 both orders, explicit separator, date, currency and decimal checks, ambiguous settings rejection and JSON round trips. No new translation or vendor assurance. Unsupported layouts require reviewed CSV/XLSX conversion. See scope below.
- Security: 20 MiB CSV, 10 MiB XLSX, 128 MiB expanded, 100k rows, 200 columns and 60 s worker timeout retained. Malformed files, signed licence/replay/refund tests and six negative build guards passed. No financial payload observed leaving the browser in tested flows. Argon2id and AES-GCM unchanged. Enforced HTML meta CSP; HTTP CSP header is report-only, with DENY framing. Bundle scans found no localhost, test edition, sandbox payment markers, private-key headers, known secret binding names, Vite client or maps in checked JS/HTML and map inventory. Not a penetration test or proof of every path.
- Local Pages manifest, gzip round trip, WASM MIME/validation, GET/HEAD, method rejection and failure handling passed. Local SHA256SUMS digest: 23C1A12BB3560A17D2D526B3464D7234A0A735A8D55DCFABE85FCB6522CA7E95. Configured Chromium shell recovered from missing matching cache after reconnect and served warm assets offline. Hosted Access redirects, update/rollback, offline matching and export still require edge evidence. On failure restrict access, restore compatible Pages/Worker versions, reconcile D1 in a fresh database if needed, verify cache and backup before reopening. Never overwrite the only vault.

## 100k controls and variability

Synthetic harnesses below, Node and Chromium 156 on loopback. One pre-change run then two after; overlapping QA load, final archive sample repeated separately on December 22. Milliseconds, not guarantees. Only matching transfer changed: six SQL fields instead of twelve, same 4,096-row batches, candidate SQL and independent verification. All source, audit and revision data stay intact.

|Operation|Earlier baseline|Before|After A|After B|
|---|---:|---:|---:|---:|
|CSV|150|159|163|157|
|XLSX|3184|3220|3212|3362|
|Normalize|1268|1323|1479|1381|
|Match|10727|10708|7831|7922|
|Detailed XLSX|9497|9284|9188|9139|
|Encrypted save|15732|16576|17699|18583|
|Backup|12975|11053|14107|12099|
|Verify|10607|10658|9407|11663|
|Install|12477|11061|9791|13944|
|Review max timer gap|670|822|707|620|

Matching improved about 26–27% versus this pre-change run. Matching timer gaps fell from 247 to about 189–190 ms. Review still stalls; synchronous advisory checks took 603–656 ms with process RSS about 321–323 MiB. Browser heap samples are not peak evidence. Export transfers in cancellable batches of 2,000. Archive profiling separately serializes the graph; that extra pass is benchmark-only. Save streams encrypted chunks with progress and verifies before commit. Backup rechecks captured ciphertext and archive integrity. Both later saves exceeded the baseline; no archive speedup or general cancellation claim. In the last sample serialization alone took 6,078 ms versus 214 ms measured encryption time. Vite warned of a missing DuckDB development source map; the worker completed.

All three financial runs: each USD import 500,005,100,000 cents; eligible and matched NPR 5,000,050,000 per side, zero closing difference. 25,000 exact groups and 25,000 one-cent residuals (USD 250.00). Both split directions, mixed scales and isolated USD/EUR partial or possible fee differences verified without mutation. No automatic fee inference, approval or ledger posting. Require external review and explicit approval against source evidence; reconciliation finalization is not settlement approval.

---


# International staging handover — 2026-12-21

**Technical NO-GO. Commercial NO-GO.** Local synthetic evaluation only. No hosted artifact, account creation, remote SQL, DNS, push, merge or payment activation. Proposed next internal label: 1.0.0-rc.2; built metadata remains 1.0.0-rc.1. Do not ship under either label pending gates.

## Scope and history

Started clean at 36321bb on feature/recondesk-global-evolution. In order:

- 29e1ed5: inspect per-revision report metadata without replacing the active session. Archive operation verifies current vault; lock unmounts history. Generated metadata is not proof of download.
- e3fddbf: portable v1 JSON per source, eight starting points, duplicate/edit/export/import, 4 KiB import bound. UTF-8 or BOM-directed UTF-16 only. Explicit separator, Gregorian format, grouping/decimal convention, currency and signed/split rule. Apply separately after mapping; incompatible rule blocked. Storage-free profiles do not contain account rows. Keep names nonsensitive; exported JSON is plaintext.
- 3dc9ac9, bc1331d, d6c3441: whole-reference candidate checks v2, exact grouped and unequal amounts, advisory CSV v2, monthly check v1, transaction-month filter. Month search decrypts latest revisions serially on request without rewriting archives. Name, client, saved UTC dates, status and outstanding filters retained. Draft/final/reopen workflow unchanged.
- 24ca853: improve control sizing, public privacy language and import/offline guidance. e70c73f and eedf4a9: verification matrices, independent control totals and draft catalogue. 909fdd9: deployment and commercial runbooks.

## Financial and compatibility boundaries

One against 1–20 unmatched rows with same normalized reference, date, currency and direction. No subsets; duplicates, blocked groups and zero amounts excluded. Coefficient arithmetic uses BigInt; separately reconstruct displayed decimals. Bank and ledger magnitudes, absolute difference, larger side, sources and approval state are explicit. Consecutive Gregorian months with identical day, reference, direction, currency, group sizes and displayed totals get prior bank-row evidence. A difference does not prove a fee. No ledger posting, automatic acceptance, acknowledgement or snapshot mutation. Exact pairs still use algorithm v1. XLSX and PDF reflect booked results, not advisory checks.

Unimplemented: reviewed allocation/approval ledger, actual split and partial posting, fee classification, carried residuals and reversals, reusable custom recurrence rules and associated finalized report/schema migration. These need accounting decisions about allocation, fee accounts, residual ownership, rounding and reversal, plus independent review. No historical rewrite. Current balance check is not a persisted sign-off.

International, Nepal, India, US, UK, European, Canada, Australia covered. Column positions remain in fingerprint-checked encrypted templates; no portable arbitrary column map or legacy code-page guess. QuickBooks, Xero, Sage, Tally and Zoho Books are synthetic layout hypotheses only. Each manually mapped fixture verifies April 3, 2026, outflow 10.02, inflow 11.03 and net +1.01. Obtain vendor-generated synthetic exports by version/locale before claiming compatibility. No vendor integrations. English only; [Nepali candidate](docs/ne.review.json) is outside runtime. Require complete keys, bilingual accounting review, context, font and layout QA, and named sign-off before allowlisting any locale. Full UI extraction and BS conversion remain open.

## Evidence

Clean npm ci after stopping project Vite holding Lightning CSS; npm audit zero findings. TypeScript, ESLint, production and staging builds, separate site build, local Pages package and Worker checks. 97/97 Node tests including original 87. One intermediate 96-test run failed in ExcelJS streaming WorkbookReader (undefined model.sheets); isolated and three full reruns passed, then final 97 passed. No retry wrapper or relaxed test. Application loads workbooks through non-streaming xlsx.load. Investigate dependency nondeterminism before release. One development export benchmark logged an unclassified page error; instrumented repeat finished without it. No unexplained monetary difference observed; this is not comprehensive independent certification.

Chromium browser suites covered import, mapping, normalization/profile roundtrip, matching, review, archive, vault, both storage suites and licensing. Initial axe target-size failures fixed and affected suites rerun. Journey includes real generated PDF/XLSX/CSV, historical read-only restore, lock redaction and encrypted backup installation. 38 clean axe scans across journey, standalone pages, appearance, help and throttled mobile sample; repeated screens, not 38 unique pages. Keyboard checks Chromium/Firefox/WebKit. Not a complete cross-browser rerun or physical-device proof.

## Synthetic timings

Single local samples, milliseconds; different workloads, not additive. Node CSV and XLSX each n rows; normalization both together. Chromium 156 via Vite n per side, review finalize only, detailed XLSX end-to-end worker generation, vault save, backup, verify and install. Advanced Node fixture n ledger vs n/2 bank. RSS in MiB sampled after checks, whole Node process, not incremental browser memory.

|n|CSV|XLSX|Normalize|Match|Advanced|RSS|Finalize|Export|Save|Backup|Verify|Install|Review max gap|
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|1k|7|127|30|1734|12|69|4|574|194|117|174|83|134|
|10k|27|399|189|2369|72|95|29|2556|1470|862|821|814|113|
|50k|77|1628|630|5886|369|204|131|4529|7574|5019|4551|4672|343|
|100k|150|3184|1268|10727|611|320|286|9497|15732|12975|10607|12477|670|

Independent formulas: USD cents per import = 50n(n+1)+n, giving 500005100000 cents at 100k. Matched and eligible NPR totals on each side = n(n+1)/2: 500500, 50005000, 1250025000, 5000050000. Opening 7 plus those movements equals closing with zero difference. Advanced 100k: 25000 exact groups, 25000 one-cent differences, USD 250 absolute residual. Earlier register 100k CSV/XLSX/normalization 197/3025/1843; not a controlled speed comparison. Browser heap readings flat at 18.2 MB are not credible process peaks. Large review gaps and synchronous advisory work remain performance gates. No limit increases.

Reproduce via node tests/import-benchmark.mjs and node tests/settlement-benchmark.mjs. With local Vite on 5186 and RECON_URL=http://localhost:5186, RECON_BROWSER=chromium run python tests/{matching,review,export,archive}_benchmark.py individually. Use disposable browser contexts. For production browser tests use unpackaged build, python tests/stage.py on 4186, set RECON_URL accordingly, AXE_PATH to local axe.min.js and RECON_JOURNEY=1 for tests/archive_browser.py.

## Website, security and next authorization

18 standalone pages checked for headings, assets/links, preview exclusion, canonical metadata, sitemap, synthetic demo/reset and widths 320–1440. Narrow dark Chromium 4x CPU emulation on loopback only; not WAN metrics. Product screenshot and planned USD 39/99 offers remain separate from workspace and checkout. Require visual sign-off, assistive technology, target-market content review and approved commercial policies. No security assurance from audit alone. Lock protects saved data, not visible in-memory work. Close session after saving on shared devices.

Follow [staging setup](STAGING_SETUP.md), [bindings](ENVIRONMENT_VARIABLES.md), [validation](STAGING_VALIDATION_CHECKLIST.md), [recovery](DISASTER_RECOVERY_PLAN.md), [merchant gates](MERCHANT_ONBOARDING.md) and [production plan](PRODUCTION_DEPLOYMENT_PLAN.md). Need dedicated Cloudflare account scope, host protection, sandbox products and webhook, signing custody, verified email, Nepal seller and payout proof, external reviewers and explicit change authorization. No verified edge, offline upgrade, merchant or live evidence. For local rollback inspect 36321bb in a separate worktree with git worktree add --detach ../ReconDesk-baseline 36321bb; use a separate browser profile and verified backup, never downgrade the only vault.
