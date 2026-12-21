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
