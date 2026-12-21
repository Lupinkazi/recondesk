# ReconDesk 1.0.0-rc.1 — 18 December 2026
**Technical: NO-GO for production. Commercial: COMMERCIAL NO-GO.** Suitable for controlled local evaluation with synthetic data. No release, payment, remote migration, message or promotion was performed. No authorization to deploy is implied.

## Architecture and changes
React/TypeScript and Vite serve a local-first application. Worker-based Papa Parse/ExcelJS import feeds positional mapping and exact decimal normalization. A dynamically loaded DuckDB-Wasm worker stages Arrow records and generates SQL candidates. Independent coefficient checks, manual review, audit history and frozen revisions feed PDF, XLSX and CSV. The optional Argon2id/AES-GCM vault stores encrypted snapshots and archives in IndexedDB. A separate licensing Worker and D1 handle signed grants, purchase events, recovery and browser activation. They do not need reconciliation records.

This candidate adds Pages asset packaging and headers, deferred database caching, release identifiers, workbook path checks, WebKit PDF fallback, licensing error handling, test harnesses, a product overview and operating guides. [Findings and status](PRODUCTION_READINESS_AUDIT.md) · [changes](CHANGELOG.md) · [release notes](RELEASE_NOTES.md).

## Gates
Gate | Status | Evidence and limits
---|---|---
A Financial calculation correctness | PASS | [Tested boundaries and control totals](FINANCIAL_ACCURACY_AUDIT.md), not every possible workbook
B No known critical financial corruption | PASS | None confirmed in synthetic tests; require text for high-precision spreadsheet inputs
C Encryption and backup integrity | PASS | Tamper, quota failure, interrupted restore, clean profile, historical revision
D Critical security resolved or mitigated | PASS | No known reachable critical finding in reviewed paths; [security limitations](APPLICATION_SECURITY_AUDIT.md) remain
E Browser coverage or documented limits | PASS | [Five desktop engines/channels](BROWSER_COMPATIBILITY_REPORT.md); real Safari NOT TESTED, mobile partial
F Import and export | PASS | Multi-sheet XLSX, CSV, PDF image assertion, CSV categories, workbook readback
G No accidental financial transmission | PASS | [Observed local traffic](PRIVACY_VERIFICATION_REPORT.md); provider production traffic BLOCKED
H Licensing enforcement | PASS | Local signed fixtures only; real entitlement service BLOCKED
I Live payment safety | PASS | Live checkout disabled; real sales BLOCKED
J Deployment and rollback | BLOCKED | No approved Git source, remote projects, DNS, keys or previous recovery targets
K Accessibility assessment | PASS | [Partial audit](ACCESSIBILITY_AUDIT.md), not WCAG conformance
L Product documentation | PASS | [User guide and seven linked guides](USER_GUIDE.md); public support contact missing
M Professional policy review | BLOCKED | Drafts only, no professional clearance

## Verification record
Windows; Node 24.21.0, npm 11.12.1. Local test build ID 1.0.0-rc.1@2026-12-18T12:00:00.000Z uses a fixed SOURCE_DATE_EPOCH=1797595200 for comparison, not a deployment time.

- npm ci: PASS on retry after stopping project Vite processes holding a native module. npm ls --all inspected. npx tsc -b --force, npm run lint, npm test (69 passed, 0 failed, 0 skipped), npm run build: exit 0. npm test is a new wrapper for node --test tests/*.test.mjs.
- npm audit and npm audit --omit=dev: exit 1 each, 6 moderate and 2 high, three underlying advisories. npm audit signatures: 430 verified signatures, 94 attestations. [Exposure and decisions](DEPENDENCY_SECURITY_AUDIT.md) · [254 installed production paths](DEPENDENCY_INVENTORY.md) · [notices](THIRD_PARTY_NOTICES.md) · [SBOM](sbom.json).
- node scripts/inventory.mjs and node scripts/package.mjs: PASS. 38 raw output hashes. Two fixed-time Vite builds matched after limiting CSS source discovery. No proof of byte identity across OS/toolchains. RELEASE_CHANNEL=commercial without API failed closed as intended.
- python tests/matrix.py msedge firefox webkit and python tests/matrix.py chrome chromium plus targeted repeats: all ten suite categories passed per desktop browser after fixes. Use serial execution to avoid shared-port collisions. RECON_JOURNEY=1 with python tests/archive_browser.py passed the mixed-source workflow on all five. RECON_RESTRICTION=revoked and suspended separately with node tests/licensing-browser.mjs passed Edge. Normal offline activation passed all five. No real transaction.
- [Performance](PERFORMANCE_AUDIT.md): 1k, 10k, 100k synthetic rows per side. At 100k: 12.193 s matching, 12.567 s XLSX generation, 23.538 s archive save, 14.628 s backup. Measured long task risk; not customer performance.
- [Local staging](DEPLOYMENT_GUIDE.md): Vite staging build, node scripts/package.mjs --pages --local-copy and Wrangler 4.176.0 Pages emulator. Six static header rules parsed. Same-origin function streamed the oversized binary with correct MIME and SHA-256. Brotli 7,261,668 and gzip 8,779,312 response bytes. Edge mixed-source journey passed against local Wrangler, including exports, vault and clean restore. Local D1 fresh migration 0001.sql applied 13 commands; existing local database reported no pending migrations. No remote environment tested.
- [Product overview](public/product.html) at /product.html preserves dashboard entry. Actual local build screenshots: [overview](screenshots/product.png), [review](screenshots/review-1440.png), [export](screenshots/export-workbook.png), [restore](screenshots/archive-restored.png). No deployed screenshots claimed.

## Before release, in order
1. Put the reviewed source and lock under approved version control. Resolve third-party notice gaps, confirm bounded workbook handling, test physical Safari, assistive technology and mobile recovery. Verify pending CSP directives in staging.
2. Configure isolated staging with synthetic files, verified TLS, Worker secrets, sandbox D1 and known recovery points. Verify headers, offline upgrade, real provider callbacks, delivery and [rollback](ROLLBACK_RUNBOOK.md). Preserve customer data and key continuity.
3. Obtain merchant and Nepal payout approval, test both real sandbox products, verify support contacts and complete [commercial gates](COMMERCIAL_RELEASE_READINESS.md). Obtain professional review of [terms](TERMS_OF_SERVICE.md), [EULA](EULA.md), [privacy](PRIVACY_POLICY.md), [refunds](REFUND_POLICY.md), [support](SUPPORT_POLICY.md) and [licence updates](LICENCE_UPDATE_POLICY.md).
4. Complete the [release checklist](RELEASE_CHECKLIST.md), record deployment IDs and seek explicit approval before any irreversible production action. Keep checkout off.
