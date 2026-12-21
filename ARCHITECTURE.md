# ReconDesk architecture — Phase A

Existing RC, not a new stack. No boundary changes in Phase A.

~~~text
public/product.html          React shell (/, ?page=new, ?page=license)
                                  |
local CSV/XLSX -> parser worker -> mapping -> confirmed normalization
                                  |
                        lazy local DuckDB-WASM -> review + audit
                                  |                    |
                       frozen report worker      encrypted revisions
                       PDF / XLSX / CSV          IndexedDB <-> portable backup

device proof + signed grants <-> licensing Worker + D1 <-> provider events
                               separate checkout origin (disabled)
~~~

- Vite bundles local assets. The configured offline shell excludes database assets at install; first matching needs online access. Cache eviction is possible. Pages packaging replaces raw WASM with gzip bytes, a scoped route and Worker. Do not upload raw dist.
- Import preserves raw rows and positional headers. Limits: 20 MiB CSV, 10 MiB XLSX, 128 MiB declared expansion, 100,000 rows, 200 columns. Worker termination after 60 seconds cannot cap peak allocations. ExcelJS numeric cells may already have lost precision; use text for exact identifiers and large decimals.
- Explicit calendar, date order, direction and grouping precede exact coefficients and BigInt totals per currency. No guessed BS dates or FX. Keep ambiguous candidates in review. Frozen reports and historical revisions must not depend on later edits.
- Temporary sessions are distinct from encrypted saves. Argon2id worker and AES-GCM protect persisted vault contents, not visible work or downloaded reports. Preserve codec references, audit events and existing backup format. Verify clean-profile restore before any origin change.
- Browser verifies signed device grants. Only new client/template creation is gated; preserve saved-data access. Unconfigured preview is unrestricted and must stay private. Never send statement data to checkout, licensing, support or analytics. Only public verification material belongs in Vite.
- UI debt: three page keys, static recent activity and obsolete help despite working exports. Existing regional profiles are not translated UI. Extend existing vault and review services rather than duplicating data.
The standalone static site uses an explicit asset allowlist. No workspace bundle, financial file input, service worker or licensing API is included. The workspace build remains private.

## International staging checkpoint — 2026-12-21

The archive reader supplies session-scoped period search and report metadata. No index, vault schema change or second storage layer. JSON profile v1 drives file-slot separator and explicit normalization proposal. Settlement control v2 groups whole references, verifies decimal magnitudes and emits non-posting CSV v2 in the existing worker. Monthly check v1 annotates evidence only. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
