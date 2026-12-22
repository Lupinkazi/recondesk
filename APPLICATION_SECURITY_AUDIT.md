# Application security review
Scope: local source, production browser builds and synthetic fixtures. Not a penetration test, certification or review of deployed infrastructure.

## Controls and tests
- Imported text is rendered as React text, not raw HTML. No dangerouslySetInnerHTML use found. PDF previews use local blob frames. CSV tests exercise controls, format prefixes, NFKC trigger detection, quotations and decimal preservation. ExcelJS writes literal strings; large-sheet XML is escaped. CSV spreadsheet interpretation after re-saving remains outside the serializer.
- Import checks file type, name, size, dimensions and worksheet visibility. XLSX central-directory checks reject encrypted entries, VBA, unsupported expansion and now parent, absolute and backslash paths. Synthetic malformed, oversized and traversal cases tested. Central-directory sizes are declarations, **not** a hard bound on actual decompression or ExcelJS allocations. Workers and 60-second timeout cannot guarantee process survival. Accept trusted inputs only until bounded expansion and memory stress testing are complete.
- Vault uses worker Argon2id (19,456 KiB, two passes, one lane), random salt, AES-GCM with fresh 12-byte random IVs and contextual authenticated data. Nonextractable runtime AES keys; raw buffers cleared where practical. Lock invalidates session and pending work, not displayed reconciliation. No guaranteed JS memory erasure. Archive codec and backup validation reject unknown types, invalid references, authentication failures, altered/truncated/trailing content and conflicting installation. Storage tests inject quota failures and retry. Valid snapshot rollback and compromised origin remain threats.
- Browser licensing verifies ES256 with public P-256 keys, schema and device binding. Worker tests cover HMAC, catalog, replay, event ordering, proof reuse, activation caps, recovery expiry and rate limits. Generic API errors and no-store responses; platform logs and production rate-limit behavior unverified.

## Headers
[Pages rules](public/_headers) add nosniff, DENY, no-referrer, restricted device/payment capabilities, immutable fingerprinted assets and revalidation of mutable entry points. [Vite](vite.config.ts) substitutes only the configured API origin. Existing enforced meta policy remains. Candidate HTTP policy is **Report-Only**, not a completed rollout. Restrict scripts to same origin plus wasm-unsafe-eval for local crypto/database, style attributes for existing UI, local fonts and workers, data/blob images and blob previews. No unrestricted JS eval. The existing meta policy allows blob workers; the candidate tests self only. Checkout is a separate origin, not a script in this application.

Local Wrangler parsed six rules and returned expected root headers. WASM route supplies its own MIME, same-origin resource policy, immutable cache and nosniff. Licensing responses have independent CSP, referrer policy and nosniff. WebKit warned that Report-Only lacks a reporting endpoint. No remote collector added because URLs may be sensitive. Do not infer a clean CSP from silence. Rehearse an enforced candidate on isolated staging, inspect violations including real sandbox return, then promote only reviewed directives.

[Dependency risk](DEPENDENCY_SECURITY_AUDIT.md) and [privacy](PRIVACY_VERIFICATION_REPORT.md).

## Block 14 delta

[Installed dependency review](DEPENDENCY_SECURITY_AUDIT.md): high flags cleared; inherited moderate findings remain. The [local WebKit rehearsal](docs/block14/csp/run.txt) substituted Content-Security-Policy for the Report-Only header name on the loopback test server, without changing distributed headers. Mixed import, database, reports and restoration worked. This is functional evidence, not a zero-violation claim or a sandbox-origin test. [Pages emulation](docs/block14/http.txt) retained Report-Only. Real CSP enforcement, provider logs, edge behavior and actual workbook memory bounds remain open.

## Phase B checkpoint — 2026-12-21

The original declaration-only finding above describes Block 14. The parser now limits ZIP directories to 4,096 entries, checks local names and methods against the directory, and accepts stored or raw DEFLATE data. It feeds 1 KiB compressed slices to the existing fflate inflater and rejects output beyond each declared allocation. Checked payloads total at most 128 MiB. Exact byte counts and CRC-32 must agree before repacking stored entries for ExcelJS. CRC detects corruption, not authenticity.

This is **not** a process memory ceiling. Inflater scratch space, repacking, XML strings, shared strings, sparse coordinates, merges and the ExcelJS object graph can consume more. Keep trusted-source restrictions until pre-materialization limits and constrained-device tests pass. Existing file sizes, worker timeout, matching, licensing and vault formats are unchanged.

## Phase B structural preflight

Before ExcelJS, stream UTF-8 XML in 64 KiB slices, reject DTDs and enforce aggregate limits across hidden and visible sheets: 128 worksheets, 250k rows, 1.2M cells, 500k shared strings, 4M elements, depth 64, 2,048 merges, 250k expanded range addresses and 100k column spans. Existing 100k row and 200 column limits apply to checked coordinates. Reject the whole import rather than silently dropping records. Wide or heavily formatted files may need a smaller export. These conservative budgets do not guarantee a browser RSS ceiling; retain trusted-input guidance pending physical stress tests.
