# Building Block 11 — encrypted archives and portable recovery

## Using the workspace

1. Use HTTPS or localhost. Unlock the vault, select a client before importing or explicitly choose **Save unassigned**, and complete a matching run. Without saving, reconciliation still works in memory.
2. Open **Saved Reconciliations**, name the archive and save. **Save New Revision** appends a full snapshot. Open any historical revision to review it. Opening requires confirmation before replacing the workspace. Saving from an older revision appends a new head; it does not merge decisions from later revisions. Those revisions remain available.
3. **Backup Center** downloads only committed vault data. Keep a separate trusted copy and retain the passphrase in use at export. A later passphrase change cannot change an existing backup. Download initiation does not prove that a file was retained.
4. In a clean browser profile, expand **Restore Center**, choose the file, enter that original passphrase and verify the inventory. Installation is explicit. Unlock again after installation. Existing vaults block restoration, even for identical backups. Prefer another clean profile to deleting anything. There is no merge or password reset.
5. **Storage Management** estimates encrypted payload and logical category sizes, shows archive/revision counts, session download status, origin quota and persistence. Estimates exclude database overhead. Request persistence explicitly in Vault Settings; denial, eviction and device failure remain possible.
6. Rename changes the encrypted display catalog, not historical snapshots. Deletion names the archive, client and all revisions. One transaction removes the catalog entries and every associated chunk range; a subsequent count checks removal. Profiles and templates stay intact. A linked client cannot be deleted first. This is not physical disk wiping.

## Data model and integrity

IndexedDB ReconDesk v2 adds only **chunks** through an additive versionchange. The original vaultMetadata/current and encryptedRecords/workspace remain readable. The optional encrypted workspace catalog describes committed revisions; each has a unique random token. Public chunk keys are [token, index]. Index -1 means preparing, 0 is a separate encrypted manifest, 1 through N are encrypted snapshot pages. Public storage reveals approximate sizes, page grouping and existing vault metadata, not client names, reconciliation names, notes or amounts.

Archive schema 1 stores both parsed ImportedDatasets (including file and worksheet metadata, source row numbers, cell order, warnings, formulas and cached values), confirmed mapping states, normalization settings and revisions, exact decimal strings and scales, all matching inputs and result views, candidates, decisions, duplicate groups, acknowledgments, audit sequence, prior and current finalizations, reopening events, generated report manifests and report reconstruction metadata. File workers release uploaded files after parsing. No byte-identical originals or generated report binaries are claimed. Reports can be generated again; new IDs and timestamps may differ.

The postorder graph codec preserves shared row and mapping references. It uses UTF-8 newline-delimited JSON node pages with tagged references, dates, maps, sets, BigInt, binary values, undefined, negative zero and the ineligible-day NaN sentinel. Collection pages contain up to 750 entries. Physical chunk target is 500,000 UTF-16 code units, not a fixed transaction count. Single node pages above 2 million code units fail rather than truncate. No formula evaluation. The reader restores mapping identities, checks source roles, positions, mapping and normalization versions, matching consistency, audit references and finalization boundaries using the existing review and reporting validators.

Existing hash-wasm Argon2id (19,456 KiB, two iterations, one lane, 16-byte salt) protects the wrapped random 256-bit data key. Web Crypto AES-256-GCM uses fresh random 96-bit IVs and 128-bit tags. Chunk AAD uses the existing ReconDesk/version namespace plus vault ID, archive ID, revision, random token, page number, purpose and schema. No plaintext key or passphrase is persisted. As before, random nonce uniqueness is probabilistic.

Web Locks serialize archive writers, recovery, backup and installation. Crypto runs outside write transactions. Each staged envelope is written separately, then read back and authenticated. A short strict-durability transaction compares the previous vault envelope, activates the encrypted catalog and removes staging markers. Strict durability is a hint. Failed saves discard only their staging range. Interrupted restores are cleaned on startup in an empty database. Existing vaults defer cleanup until unlock so committed tokens can be excluded. Cleanup is reported. Quota failures require freeing space and retrying.

## Portable format 1

Extension **.recondesk-backup**, MIME **application/vnd.recondesk.backup**. ASCII magic `ReconDesk/1\n`, then frames: canonical UTF-8 JSON header, encrypted manifest, encrypted workspace and ordered encrypted archive envelopes. Frame length is unsigned 32-bit big-endian, excluding the prefix. Encrypted frames concatenate 12-byte IV and ciphertext including tag. File limit 1 GiB, header 4 KiB, frames 32 MiB, inventory 50,000 records. Larger vaults cannot currently be exported. The bounded, uncompressed format avoids ZIP filenames, duplicate paths, decompression and central-directory ambiguity. ZIP input is unsupported. Installed fflate 0.8.4 remains unchanged.

Header contains product/version, package UUID, creation time and vault metadata including public KDF settings and wrapped key. The encrypted inventory binds the exact header SHA-256 digest in GCM AAD. Each entry gives token, index, category, version, revision, length and SHA-256 over the encrypted envelope. Count and total length are authenticated. Export checks the workspace before and after capture and authenticates the archive material being packaged. Restore checks header and KDF before deriving a key, authenticates the workspace and manifest, compares every expected entry in order, rejects trailing data, and reconstructs one revision at a time. Installation rechecks emptiness, stages and verifies archive material, then activates the original workspace and metadata together. No live key is installed. Unknown schemas fail closed; no migration beyond additive database v1 to v2.

## Verification and limitations

- TypeScript project build, ESLint, Vite production build and 60 Node tests passed. No dependencies added or licenses changed. Existing hash-wasm and fflate are MIT. No matching or monetary calculation changes.
- Disposable Edge contexts: import, mapping, normalization, matching, review, client/template UI and archive browser suites passed. Both storage suites passed, including a two-store v1 upgrade and encrypted chunk inspection. Exercised draft/final/reopened saves, historical finalization, clean-profile download/restore/unlock, wrong keys and passphrases, rotation, changed source IDs, missing/corrupt chunks, damaged header/manifest/payload, invalid KDF, unsupported versions, extras, stale vault, duplicate install, simulated interruption, injected quota failures, retry and deletion.
- Review browser workflow passed draft/final/reopened PDF, Excel and CSV checks. Responsive review widths 320–1440 px; archive widths 320, 390, 768 and 1440 px. Request inspection found no financial uploads or unexpected remote application requests during tested flows. Synthetic plaintext probes checked vault and backup data; not a forensic guarantee.
- Security assumes trusted origin code and browser. This does not prevent offline guessing, whole-vault rollback, malware, compromised extensions, or access to an unlocked session. Locking hides the vault, not an already opened working reconciliation. Close the page to clear that session. Garbage collection is not guaranteed memory erasure.
- Modern browser APIs required, including Web Locks for archive operations. Recovery scanning uses IndexedDB database enumeration. Only Edge tested. Failure injection is not a real power-loss test. Large revisions require enough RAM for a full review graph during verification; encryption is paged, not constant-memory. Benchmarks use synthetic minimal rows, not worst-case spreadsheets.

## Files

Added [archive service](src/features/vault/archive.ts), [graph codec](src/features/vault/codec.ts), [portable backup](src/features/vault/backup.ts), [workspace](src/features/vault/ArchiveCenter.tsx), [codec tests](tests/archive.test.mjs), [storage tests](tests/archive_storage.py), [browser workflow](tests/archive_browser.py), [benchmark](tests/archive_benchmark.py), this guide and four captures below.

Updated [layout](src/app/AppLayout.tsx), [vault storage](src/features/vault/storage.ts), [vault hook](src/features/vault/useVault.ts), [vault UI](src/features/vault/Vault.tsx), [styles](src/features/vault/vault.css), [import hook](src/features/reconciliation/import/useFileImport.ts), [normalization hook](src/features/reconciliation/normalization/useNormalization.ts), [matching hook](src/features/reconciliation/matching/useMatching.ts), [review history](src/features/reconciliation/review/service.ts), [report manifests](src/features/reconciliation/reporting/ExportCenter.tsx), [review fixture](tests/review_browser.py), [schema regression](tests/vault_storage.py) and [README](README.md). Browser regressions also refresh existing screenshots.

[Archive management](screenshots/archive-management.png) · [Backup download](screenshots/archive-backup.png) · [Restore preview](screenshots/archive-preview.png) · [Restored workspace](screenshots/archive-restored.png)

## Benchmark

One local Edge 159 run, one finalized revision with exact matches. Timings in milliseconds; sizes in bytes. Browser regressions ran concurrently during part of the largest sample. These are observations, not guarantees.

| Rows per side | Prepare | Serialize | Encrypt | IDB add | Save overall | Backup | Verify | Install |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 5 | 77 | 2.2 | 12.5 | 197 | 120 | 173 | 83 |
| 10,000 | 26 | 604 | 19.6 | 149.5 | 1,441 | 913 | 864 | 828 |
| 100,000 | 312 | 5,751 | 196.2 | 1,353 | 16,871 | 11,604 | 9,492 | 10,703 |

| Rows per side | Encrypted payload | Backup | Sampled peak JS heap |
|---:|---:|---:|---:|
| 1,000 | 1,831,417 | 1,833,308 | 46,186,539 |
| 10,000 | 18,822,481 | 18,831,029 | 162,488,430 |
| 100,000 | 193,862,800 | 193,940,439 | 735,001,129 |

Preparation includes synthetic source assembly and finalization after matching. Serialization is a separate pass. Encrypt measures Web Crypto encrypt calls. IDB add measures staging adds through transaction completion, not database opening or final activation. Overall save includes validation, serialization, encryption, staging, readback and activation. Verify includes passphrase unlock. Install includes staged readback, not subsequent manual unlock. Payload excludes key metadata and database overhead. Heap samples include the fixture, not total process, native or WASM memory.

Reproduce with Node 24 and Python Playwright with Edge: run npm run build, npm run lint and node --test tests/*.test.mjs. Serve Vite dev on localhost:5186 for vault_storage.py, archive_storage.py and archive_benchmark.py. Use production preview on localhost:4186 with RECON_URL=http://localhost:4186 for browser scripts under tests. Use disposable profiles only.
