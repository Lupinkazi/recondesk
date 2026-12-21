# ReconDesk

ReconDesk is a local-first workspace for professional financial reconciliation. Imports, matching, review and reporting run locally. An optional encrypted vault stores clients, templates and explicitly saved reconciliation revisions.

**1.0.0-rc.1 — internal preview.** [Release decision](FINAL_PRODUCTION_READINESS_REPORT.md) · [User guide](USER_GUIDE.md) · [Deployment](DEPLOYMENT_GUIDE.md) · [Rollback](ROLLBACK_RUNBOOK.md). The product overview is served at /product.html. Live checkout is disabled.

[Architecture and data flow](ARCHITECTURE.md) · [Current release gates](RELEASE_GATE_REGISTER.md) · [Security reports](SECURITY.md) · [Roadmap](GLOBAL_PRODUCT_ROADMAP.md)

![Synthetic review workspace](public/review.png)

The product site and the private workspace are separate distributions. Run npm run build:site in a clean checkout for a standalone noindex preview. No public demo URL or sales channel is approved. Never publish the unrestricted workspace build.

## Technology stack

- React and TypeScript
- Vite
- Tailwind CSS v4 with its official Vite plugin
- ESLint

## Prerequisites

- Node.js `24.21.0` (release pin)
- npm

## Installation

```sh
npm ci
```

## Development

```sh
npm run dev
```

## Production build

```sh
npm run build
```

## Project structure

```text
src/
  app/         Application shell
  components/  Shared interface components
  features/    Product feature areas
  hooks/       Reusable React hooks
  lib/         Shared utilities
  services/    Local processing and integrations
  types/       Shared TypeScript types
  styles/      Global styles and Tailwind import
  assets/      Local application assets
```

## Building Block 9: local reporting

Open **Reconciliation review > Export Center**. Generation and download are separate actions. Leaving the tab cancels work and discards the preview. Refresh clears the session. Downloads use a session ID, status, UTC timestamp and random report UUID. The browser controls where a file is saved.

### Data contract

[Reporting](src/features/reconciliation/reporting/) reads the current review, not filtered table rows. The main thread checks mapping identity before and after sending batches of 2,000 records. A dedicated module worker reconstructs the existing result views from the supplied pairs, checks counts, revisions, audit sequence and source references, then generates a Blob. No new matches are sought. A session/revision change unmounts the job. The preview URL is revoked on replacement or unmount. Report generation does not persist files. A subsequent explicit archive save retains generated report manifests.

Manifest v1 uses bank then ledger order for source, mapping and normalization arrays. The review revision is the result version within a matching session. Draft and reopened statements are working copies. A finalized statement requires the current frozen snapshot, its finalization event UUID, timestamp, counts, acknowledgments, revisions and audit boundary. Reopening removes that binding but keeps historical events. The local actor label is not an authenticated identity or signature.

Counts distinguish pairs, groups and records. Open tasks count pending pairs, undecided groups and unacknowledged exceptions, not unique transactions. Pending pairs can overlap. Duplicate groups are an overlay. Totals use normalized absolute integer coefficients scaled with powers of ten using BigInt. Eligible, matched and side-only are separate views, not additive. Each view separates side, currency and direction. Unknown flows, zero and ineligible records do not contribute. Source and normalized signs are preserved in detail exports. No report can restore precision already lost before import.

### Files

- **PDF**: A4 summary only. The browser builds of jsPDF 4.2.1, pdfmake 0.3.16 and pdf-lib 1.17.1 were considered (MIT). jsPDF provides direct page, text, wrapping and image APIs without a table plugin, HTML or a virtual font filesystem. The lazy production PDF chunk measured 405,685 bytes (130,952 gzip), excluding ancillary chunks and the 49,840-byte local font. It ran inside an Edge module worker. Inter lacks Devanagari. FontTools verified U+0900–U+097F in Noto Sans Devanagari 5.3.2 (OFL 1.1). Worker canvas shapes supported Nepali filenames as raster text, not searchable PDF text. Unsupported scripts or unavailable font rendering produce a visible warning. Use XLSX for original Unicode strings.
- **XLSX**: ExcelJS 4.4.0 (MIT) creates an in-memory workbook with text cells and writes a buffer. Above 10,000 data rows per category, fflate 0.8.4 (MIT) inserts batched, XML-escaped inline text into ExcelJS worksheet templates. No Node streams, formulas, macros or source hyperlinks. Recheck the template contract on ExcelJS upgrades. The order is Summary, Matched, Needs Review, Bank Only, Ledger Only, Duplicate Candidates, Ineligible, Exceptions, Audit Trail, Manifest & Methodology. Empty categories are omitted. Each sheet allows 1,048,575 data rows plus a header; overflow sheets have numbered suffixes. Side-only and ineligible sheets include original cells in column order and normalized JSON. Fields beyond Excel's 32,767 UTF-16 unit limit or incompatible controls fail explicitly; use CSV instead.
- **CSV**: Matched, Needs Review, Bank Only, Ledger Only, Duplicate Candidates, Ineligible and Audit Trail. Every field is quoted, internal quotes doubled, records CRLF-delimited, UTF-8 BOM included. Provenance travels in columns rather than a second download. Empty files have no data rows and carry the provenance JSON in a final header field. The serializer tests an NFKC copy for formula triggers, controls and whitespace/format prefixes. It prepends a literal apostrophe to risky or decimal-looking fields, including leading zeros and negative amounts. It does not normalize the original string. This changes CSV representation; prefer XLSX for exact spreadsheet use. No CSV protection is universal across import settings or save/reopen cycles. See [OWASP CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection).
- **Audit**: sequence and event IDs, session, ISO timestamp, actor, action, affected transaction and match ID arrays, group, previous/new state, note, algorithm, dataset IDs and configuration revisions. Includes compensating actions in sequence order. Sequence endpoints and report status are in the manifest or CSV provenance.

[Dependency notices](public/report-licenses.txt). Browser tests use synthetic data, Python Playwright, Edge and PyMuPDF for PDF inspection. Run Node 24 with `node --test tests/*.test.mjs`, then `npm run build`, serve the production preview on port 4174 and run `python tests/review_browser.py`. Run `python tests/export_benchmark.py` against Vite on port 5174. Both scripts accept RECON_URL.

Synthetic Edge run (100,000 records per side, excluding matching, including transfer): summary 2.289 s / 3 pages, matched CSV 3.481 s / 100,000 rows, audit CSV 4.475 s / 100,000 synthetic events, XLSX 9.215 s / 100,000 pairs. Sampled page JS heap peaked at 191,753,069 bytes across the run, not total worker or process memory. Largest sampled export timer gap was 254 ms. Wide inputs, long notes, device limits and browser differences can change results considerably. A browser process killed by memory exhaustion cannot guarantee recovery. Prefer category CSVs on constrained devices.


## Building Block 10: optional local vault

Use localhost or HTTPS. Choose **Continue Without Saving** to reconcile temporarily. Creating a vault requires a confirmed passphrase of at least 12 characters. Use several unrelated words. There is no password reset, recovery key, automatic backup or sync. Losing the passphrase or clearing site data can permanently destroy access.

Choose **Clients**, create a business alias, then select it before importing. Use the active/archived filter and search to find profiles. Deselect before archiving or deleting. Deletion also removes that client's templates. Do not paste financial records or identifying details into free text.

Client selection freezes while importing or holding either file. After confirming mappings or normalization, save each configuration explicitly. Only the selected client's same-role templates are offered. SHA-256 fingerprints cover file format, role, header configuration and ordered normalized names, not samples. Only recognized labels and position-based assignments are retained alongside the digest. Check assignments even for matching headers. Normalization requires identical confirmed fields and explicit direction review. Reconfirm fallback currency if used, run Normalize and confirm fresh results. Template saves do not include source rows, matches, audit trails or reports. To save a complete reconciliation, use Saved Reconciliations.

**Vault Settings** controls client/review page size, highlighted export action, vault timestamp display, landing page and inactivity (15 minutes initially). Usage and remaining quota are estimates for the whole origin. Persistent storage requires an explicit browser request and may be denied. Neither persistence nor encryption prevents eviction, browser data deletion or disk failure.

### Security and storage design

- Native IndexedDB database ReconDesk v2. vaultMetadata/current holds opaque vault UUID, timestamps, revision, versions, KDF parameters, salt, key IV and wrapped key. encryptedRecords/workspace holds one versioned configuration envelope (IV and ciphertext with tag). This keeps client associations and counts private and makes cascading deletes atomic. All profiles, templates and preferences load and rewrite together; intended for small configurations only.
- The [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) recommends Argon2id. Compared hash-wasm 4.13.0 (MIT, npm metadata modified November 2026) with @noble/hashes 2.5.1 (MIT, JS). Chose pinned hash-wasm for its browser WASM implementation, local Vite bundling and worker performance. No remote runtime or fallback. Argon2id uses 19,456 KiB, two iterations, one lane, 16 random salt bytes and 32 output bytes in a disposable module worker.
- Web Crypto AES-256-GCM uses independent random 12-byte IVs and 128-bit tags. A nonextractable passphrase-derived key wraps a random 32-byte data key. Authenticated data binds namespace, format, vault and purpose; the key binds creation and KDF configuration, the workspace binds identity, revision and update time. Changing the passphrase authenticates the old one, replaces salt and wrapping, and atomically reseals the workspace. No plaintext verifier. Deletion requires reauthentication, typing DELETE and confirmation.
- Lock Now, page exit, refresh or inactivity remove access to the session key and decrypted profile UI. Trusted input resets the timer; visibility changes recheck the deadline. Other tabs lock on change notifications where BroadcastChannel works. Locking the vault does **not** hide the separate temporary reconciliation or undo settings already applied there. Close the page to clear that session. JavaScript, browser timers and garbage collection cannot guarantee immediate execution or physical memory erasure. Clearing stores is not secure disk wiping.
- Encryption finishes before a read/write transaction. A stale or substituted prior snapshot fails comparison. Success waits for transaction completion. Abort or quota failure leaves the prior snapshot intact; free space and retry. Version upgrades run in order within versionchange, starting with empty database to v1. No prior encrypted version existed. Validate stores, envelopes, authenticated payload fields and client references. Reject unknown versions or malformed records. Do not clear site data or overwrite a damaged vault. Keep any independent encrypted backup and use a compatible release; see the [archive and backup guide](BLOCK11.md).
- Protects against casual database inspection, not weak passphrases, offline guessing, rollback of an entire valid snapshot, malicious extensions, malware, keyloggers, compromised browser/origin scripts or unlocked access. Metadata reveals times, revisions and ciphertext length. CSP limits scripts to local resources and WASM; inline styles and local blob previews are allowed. Arrow staging uses a string builder without dynamically compiled null checks. No matching, exact-decimal or report generation rules changed.

### Verification

Run the existing Node suites with Node 24 and node --experimental-strip-types --test tests/*.test.mjs. Run Vite dev on localhost:5186 for python tests/vault_storage.py and production preview on localhost:4186 for python tests/vault_browser.py. Both use fresh Playwright Edge contexts and synthetic inputs. Storage tests exercise authentication, mutation, conflict, injected quota failure after the first write, rollback, deletion and version refusal. Browser tests inspect configuration before encryption, client isolation, template review, passphrase change, refresh, simulated idle time, responsive width and network requests.

One local Edge 159 sample (milliseconds, one synthetic profile and template): create 135.1, unlock 114.5, encrypt 0.2, decrypt 0.2, save 1.6, read 1.3, combined profile/template parsing below timer resolution, origin estimate 1.0. Standalone Argon2id measured 77.8 ms with 20,119,552 bytes observed WASM linear memory, not total process memory. Cold worker startup can cost more. Other hardware and browser engines remain unmeasured.

Screenshots: [setup](screenshots/vault-setup.png), [unlocked](screenshots/vault-workspace.png), [profiles](screenshots/vault-clients.png), [templates](screenshots/vault-templates.png).

## Building Block 12: Licensing & Activation

Open **Licensing & Activation** from the sidebar. Unconfigured builds retain local workflows. Checkout is disabled by default. See the [licensing report](BLOCK12.md) for policies, verification, screenshots and privacy, and the [sandbox runbook](server/licensing/README.md) for deployment and recovery.
