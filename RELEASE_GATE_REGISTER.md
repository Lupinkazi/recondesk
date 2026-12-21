# Release gate register — 2026-12-21

**Technical NO-GO. Commercial NO-GO.** Supplements [Block 14](FINAL_PRODUCTION_READINESS_REPORT.md), not a waiver. No release, remote migration or live checkout.

## Phase A — Windows local baseline

Clean main, only branch and one commit: 0fb480bd46c2349674d49df67450b1651f3e8b50. Work branch feature/recondesk-global-evolution. Local configuration copied outside Git before validation. No private environment file found. Node 24.21.0 pinned; npm 11.12.1 matches prior evidence, not pinned in package.json. Lock v3.

Workspace npm ci failed EPERM unlinking the loaded Lightning CSS native module. Disregard subsequent partial-install results. Fresh git archive of the exact commit: npm ci passed (321 added); restored missing workspace dependencies from that install. Forced tsc 7.30 s, ESLint 11.78 s, npm test 72/72 (4.44 s runner), production build 11.74 s passed. Historical 70-test result is not the current count. Entry JS 398,038 bytes, parser worker 968,603, workbook chunk 931,954, raw WASM 39,362,651. node scripts/package.mjs --pages passed on disposable output.

Synthetic tests/import-benchmark.mjs, single sample milliseconds (CSV / XLSX / both normalizations): 1k 12/169/56; 10k 50/316/214; 100k 197/3025/1843. Prior 100k 266/3473/2715; not a controlled speedup. [Prior measurements](PERFORMANCE_AUDIT.md) show 1084.7 ms review gap and 23.5 s save; page heap excludes worker and WASM memory.

Local tests/stage.py + RECON_BROWSER=chromium RECON_JOURNEY=1 AXE_PATH pointing to isolated axe-core, python -B tests/archive_browser.py: Chromium 156.0.8078.4 passed mapping through draft/finalized/reopened exports, backup, clean restore, read-only revision, privacy and responsive checks. Eleven axe runs returned no violations. No discrepancy observed; not independent certification of every total.

## Open gates

- B: npm audit five moderate, zero high/critical; glob via archiver-utils, zip-stream, archiver and ExcelJS. Filesystem ignore operation not identified in browser buffer path. No waiver or incompatible major override. CycloneDX generated and parsed (312 components). Review embedded code and notices. Bound actual expansion and ExcelJS allocation before untrusted XLSX.
- G: no designated isolated hosting or D1 credentials. Require staged CSP evidence before enforcement, A/B rollback, offline tests, actual Safari, physical Android/iOS, screen reader, touch, zoom and keyboard review. Other desktop channels have historical evidence only.
- H: seller, Nepal payout, sandbox catalog, signed transactions, reversals and real mail unverified. Keep PADDLE_LIVE and public checkout disabled. Preserve named-user USD 39/99 once, two/three browsers, perpetual eligible v1 and 12 months of updates.
- I: verify entity, contact, source rights, privacy obligations, draft policies, counsel and release authorization. Public Git visibility is not a licence.

## Phase B — partial, no release clearance

After 3cf25f4, the XLSX importer validates expanded bytes and checksums before passing a stored ZIP to ExcelJS. No new runtime or project dependency. Tests cover short and excess output, checksum failure and subsequent successful import. The extended [benchmark](PERFORMANCE_AUDIT.md) independently verifies both USD sources through 100k rows (500,005,100,000 cents each). No changes to authoritative calculations, UI strings, entitlement, storage or deployment.

Forced TypeScript, lint, 73/73 Node tests, production build and disposable Pages package passed. Same Chromium synthetic archive journey and eleven axe checks passed. Import, replacement, cancellation, navigation, privacy and refresh passed on Chromium, Firefox, Playwright WebKit, Edge and Chrome. Not physical Safari. See [remaining allocation risk](APPLICATION_SECURITY_AUDIT.md). Phase B remains open; C–I not delivered. No technical or commercial promotion.

## B — local hardening checkpoint

Supersedes the earlier five flags: both npm audits clean after scoped override. See [dependency analysis](DEPENDENCY_SECURITY_AUDIT.md), [allocation budgets](APPLICATION_SECURITY_AUDIT.md) and [measurements](PERFORMANCE_AUDIT.md). Fresh install, forced types, lint, 75/75 tests, build, Pages packaging and Chromium import and archive journeys passed. Stalled parser with shortened test-only watchdog terminated; retry, replacement cancellation and previous dataset retention passed. Eleven axe scans returned no violations. Separate Chromium storage suites passed tamper, conflict, quota, interrupted installation, retry and restore checks. No codec, grant or matching changes. Physical memory, human accessibility, distribution review and external gates remain BLOCKED. NO-GO unchanged.

## C — local website checkpoint

Standalone allowlisted build includes home, 16 destinations, custom 404, local fonts, synthetic review screenshot and CSV pair. Demo compares aligned amounts in memory, not a production match or balance conclusion. No workspace code, activation, checkout or storage. Workspace and preview noindex. Deployment guide covers public-only canonical generation.

Types, lint, 77/77 tests, build, Pages package, Chromium import, Chromium/Firefox/WebKit keyboard checks passed. Standalone Chromium checked 18 pages at 320/390/768/1440 px, demo reset, no storage and same-origin GETs only. Nineteen axe scans returned no violations including dark mobile home. Public publication BLOCKED: domain, support contact, policy approval, distribution review and physical testing not verified.

## D — workspace checkpoint

Latest unlocked revision summaries, searchable client/status/UTC save-date history, outstanding queue, report source navigation, vault destinations, corrected help and unload warning. No account field or report download log exists; neither is inferred. The first browser run caught duplicate React sibling keys during client creation. Namespaced archive keys fixed it. Forced types, lint, 78/78 tests, build, Pages package, Chromium import, full archive journey including dashboard lock redaction, history filters, 12 axe checks and three-engine keyboard checks passed. No archive migration. Dedicated account history, report customization and full workspace theme coverage remain open.

## E — regional starting points

Explicit Nepal, India, US, UK, Germany, Canada and Australia presets reuse existing date-only and exact decimal parsers. Mapped currency keeps priority; default use requires confirmation and direction resets. English catalogue fallback only. No BS conversion, reviewed translations, FX or vendor integration claims. Forced types, lint, 79/79 tests, build, Pages package, Chromium normalization, matching retry, archive journey and 12 axe samples passed. More UI catalogue coverage, audit timezone display and vendor adapters remain open.

## F — advisory settlement checkpoint

whole-reference-v1 explicitly opted-in suggestions compare one unmatched row against 2–20 rows on the opposite side. Equal BigInt magnitudes, normalized reference, date, direction and currency required. Excludes duplicates and reserved rows. No posting, approval mutation, persisted schema or exact engine change. Split posting, fees, partial payments, tolerances and balance reconciliation remain open. Forced types, lint, 80/80 tests on rerun, build, Pages package, matching browser, archive restore and 12 axe checks passed. First suite encountered an intermittent ExcelJS Node streaming-reader missing workbook model at worksheet parse; unchanged isolated and full reruns passed. Browser uses in-memory load, not this test-only stream. Keep reliability follow-up open.

## G — local preparation; remote BLOCKED

Added manifest and app icons, offline warning, asset cache guards, packaging verifier, private-reporting guidance and CI workflow. Untracked four generated Python caches. Types, lint, 80/80 tests, build, import, archive with 12 axe checks, packaged Worker simulation and configured synthetic licensing browser passed. Offline reload and failed refresh preserved access; manifest/icons cached without eager DuckDB. Hosted CI has not run. No approved staging identities, DNS, D1, edge metrics, device matrix or rollback pair; CSP stays Report-Only at HTTP layer.

## H — commercial preparation; external verification BLOCKED

Scoped sandbox destination validation passed negative fixtures. Forced types, lint, 81/81 tests, build, Pages verification, Chromium normalization and synthetic activation/offline/recovery passed. Revoked and suspended synthetic grants each passed draft, finalized and reopened exports, encrypted backup, historical restore, privacy and 12 axe scans. No provider contact, real mail, merchant approval or public checkout. See commercial register.

## D follow-up — session indicators

Backup initiation metadata now survives route changes and clears at lock. Recent report manifests are shown only for a session associated with the unlocked archive list. No persisted vault fields added. Forced types, lint, 81/81 tests, build, Pages, Chromium archive navigation/lock checks, 12 axe checks, normalization and matching passed. Separate timeout, termination, replacement and privacy tests passed Chrome 159, Edge 159, Firefox 157, WebKit 27.2 and Chromium 156.

## C follow-up — repeatable isolated output

Standalone builds accept repeat generation while rejecting unexpected private files without deletion. Preview and configured-origin tests, forced types, lint, 81/81 tests, production build, local Pages verifier, 19 public axe scans, 12 Chromium archive axe scans and full restore journey passed. Both audits clean; npm ls --all passed and npm audit signatures verified 321 registry signatures and 99 attestations.

## I — local assessment complete; release BLOCKED

Clean Git export at f112f35 plus report drafts: npm ci, forced types, lint, 81/81 tests, both builds, 19 site axe scans, Chromium import recovery, Pages packaging and Worker simulation passed. Technical and commercial gates remain NO-GO. See the final readiness report for unmet product scope, rollback, evidence and external requirements.

## Check opening and closing balances by source and currency

Review-only balance panel uses fixed 18-place BigInt arithmetic over confirmed normalized rows, independent of pairing. Invalid rows block source results. Manual balances are temporary, not part of the frozen snapshot. Verified residuals at 100k rows, negative conventions, zero, duplicates, mixed currencies and precision limits. Clean install, forced types, lint, 84/84 tests, build, Pages verification and Chromium archive journey with 13 axe checks passed. Technical and commercial NO-GO unchanged.

## Add private browser diagnostics and matching cache checks

Help now previews and downloads capability flags only. Chromium verified missing, present, then evicted WASM, offline reload and simulated licence recovery. A blocked worker returned unknown. Download matched preview without network traffic after font readiness. Forced types, lint, 85/85 tests, build, Pages, Edge and Chromium archive journeys, three-engine keyboard checks and 15 Chromium axe scans passed. Technical and commercial NO-GO unchanged.

## Support explicit CSV delimiters and BOM-marked UTF-16

Independent next-file settings, strict decoding, malformed record locations and one-column warnings. Forced types, lint, 87/87 tests, production build and Pages passed. Chromium confirmed decimal commas, Unicode, mobile slot isolation, cancellation, replacement, archive restore, diagnostics and 15 clean axe scans. No automatic legacy code page guessing or saved profile migration. Technical and commercial NO-GO unchanged.

## Add workspace color schemes and table density controls

Session-only device, light and dark settings plus compact tables. Tested device preference changes, history, reload, 320px reflow, forced-color current navigation, exact text and spacing. Forced types, lint, 87/87 tests, both production builds, local Pages, full and production audits (zero), simulated licensing, cache eviction, import and encrypted archive restore passed. Chromium axe returned zero violations in 36 samples including dark review. Repeated 100k narrow and wide exact controls passed. CI expanded but hosted run not available. Technical and commercial NO-GO unchanged.

## International staging checkpoint — 2026-12-21

Technical and commercial NO-GO. 97 tests on final run; 38 clean axe scans. Track intermediate streaming-reader failure, benchmark page error, 670 ms review gap, physical-device evidence, protected edge rollback and merchant approval separately. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
