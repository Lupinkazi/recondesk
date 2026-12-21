# Dependency security audit — Block 14, 2026-12-18

Node 24.21.0, npm 11.12.1. [Original audit](docs/block14/before.json), [original paths](docs/block14/tree-before.txt), [current tree](docs/block14/tree.txt), [full](docs/block14/after.json) and [production](docs/block14/prod.json) audits. Both current audits report **five moderate, zero high, zero critical**. The original eight package flags represented three advisories, not eight independent defects.

Paths below start at the application. E = ExcelJS 4.4.0; A = E / archiver 5.3.2. A slash denotes a dependency edge, not a disk path.

| Original package and version | Path | Advisory, compatibility and result |
|---|---|---|
| unzipper 0.10.14 high | E / unzipper | [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464), through 0.12.4. Sibling-prefix path check affects filesystem extraction. Browser never extracts to disk. **PASS** scoped 0.12.5 override; Node reader still supports Parse with forceStream. |
| uuid 8.3.2 moderate | E / uuid | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq), before 11.1.1. Caller-buffer v3/v5/v6 bounds issue; ExcelJS extension formatting uses v4 without buffer. **PASS** scoped 11.1.1 override retains CommonJS v4. |
| rimraf 2.7.1 moderate | E / old unzipper / fstream 1.0.12 / rimraf | Inherited glob; no browser deletion. **PASS** old chain removed, no rimraf API substitution. |
| glob 7.2.3 moderate | Both archiver-utils paths below; formerly also rimraf | [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), through 14.0.5. Absolute ignore patterns under brace-containing roots can fail. 15.0.8 outside range; incompatible legacy callback/API contract. **FAIL** unresolved. |
| archiver-utils 2.1.0 and 3.0.4 moderate | A / archiver-utils and A / zip-stream 4.1.1 / archiver-utils | Inherited glob in both installations. No browser path traversal via filesystem enumeration. **FAIL** no verified compatible fixed chain. |
| zip-stream 4.1.1 moderate | A / zip-stream | Inherited through utils 3.0.4. No filesystem ignore operation in workbook buffers. **FAIL** no effective nonbreaking fix in dry run. |
| archiver 5.3.2 moderate | A | Inherited through both utils paths. No directory archive input in browser. **FAIL** no compatible patched tree established. |
| exceljs 4.4.0 high | E | Inherited unzipper high cleared; **FAIL** remaining moderate via archiver. Registry latest 4.4.0. Reject proposed breaking 0.3.0 downgrade. |

One atomic lock update, scoped to ExcelJS. Both overrides cross upstream declared ranges. [Non-forced dry run](docs/block14/dryrun.txt) retained glob. No forced fix. [Clean isolated install](docs/block14/clean.txt), [signature verification](docs/block14/signatures.txt) (327 signatures, 96 attestations), [70 tests](docs/block14/final-unit.txt), including [Node reader and extension compatibility](tests/exceljs-compat.test.mjs), CSV, XLSX, ExcelJS readback, PDF and export regression. [Browser journey](docs/block14/journey-final.txt). [Inventory](DEPENDENCY_INVENTORY.md), [SBOM](sbom.json), [notices](public/THIRD_PARTY_NOTICES.md).

Browser uses dist/exceljs.min.js with in-memory load/writeBuffer. Overrides update installed packages, **not** code already embedded in that distribution. Module inventory cannot rule out embedded copies. No affected operation identified in this browser workflow or licensing Worker. This is not approval for Node filesystem workflows or a risk waiver. Recheck on any entry-point change and replace overrides when upstream supports fixes. Block release on credible reachable high/critical exposure absent approved mitigation. Declared ZIP size checks remain separate from actual allocation limits.

## Global Phase B — supersedes the five outstanding package flags

The earlier callback concern did not hold for the installed callers. Both archiver-utils 2.1.0 and 3.0.4 use the CommonJS glob.sync API in file.expand. The archiver streaming API uses readdir-glob separately. A scoped override under ExcelJS now installs glob 15.0.8. Kept ExcelJS 4.4.0 rather than accepting the audit suggestion to downgrade to 0.3.0. Verified both inclusion/exclusion callers, Node streaming reader and browser workbook workflows. No claim of general API equivalence.

Fresh npm ci, npm audit and npm audit --omit=dev reported zero findings. Updated inventory, notices and CycloneDX (130 production components; 307 including development in separate local check). Direct saxes 5.0.1 reuses ExcelJS's installed XML parser for streaming preflight. Package scanning cannot attest embedded code or settle redistribution rights.
