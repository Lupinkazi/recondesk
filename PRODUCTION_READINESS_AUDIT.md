# Production readiness audit — 2026-12-18
Scope: current Windows workspace, lock, frontend, licensing Worker and migrations, browser fixtures, docs and build output. No Git history. Blocks 1–8 assessed through current UI, import, mapping, normalization, matching and review modules and tests; 9–10 through reporting and vault plus README; 11–12 through archive and licensing notes and tests. Separate historical specifications were not available for every block. Block 13 evidence is linked in the [decision](FINAL_PRODUCTION_READINESS_REPORT.md).

| Severity / component | Evidence and reproduction | Impact and action | Fix / verification |
|---|---|---|---|
| Critical | No confirmed critical finding in tested scope | Any verified financial discrepancy stops release | Not a guarantee |
| High — hosting | Build and inspect dist/assets: 39,362,651-byte WASM exceeds 25 MiB | Plain Pages upload cannot ship matching. Package and route compressed asset | Implemented; local Wrangler hash and review pass, edge pending |
| High — environment | git status fails; Wrangler database IDs are placeholders. Unconfigured client grants preview access | No traceable promotion, rollback or commercial gate. Bind approved project and require commercial channel | Missing API rejected locally; operational gate open |
| High — dependencies | npm audit identifies unzipper and inherited ExcelJS high flags | Filesystem extraction not used; retain browser-only boundary and re-audit upgrades | Mitigated for inspected path, advisory unresolved |
| Medium — workbook | Inspect checkArchive and load: declared sizes precede full materialization | Memory pressure from misleading metadata. Limit to trusted sources, add bounded expansion | Path rejection tested; actual expansion bound outstanding |
| Medium — PDF | Run WebKit review with Nepali filename: initial missing image assertion | Source name omitted from summary. Render validated summary using document canvas | Fixed; unchanged image assertion and export rerun passed |
| Medium — offline caching | Inspect configured install cache for duckdb assets before matching | Unnecessary transfer on startup. Cache on first use | Fixed; five engine cache checks passed |
| Medium — CSP | Run WebKit against staging headers; no report-to collector | Candidate cannot be signed off from console silence. Test enforced staging | Existing meta enforced; HTTP rollout pending |
| Medium — durability | Lock with open reconciliation or clear disposable profile | Visible session and possible browser data loss. Close views and verify off-device backup | Documented; clean restore tested |
| Low — offline errors | Disconnect Firefox and refresh device status | Native timeout wording inconsistent. Use actionable error | Fixed; Firefox fixture passed |
| Low — release determinism | Compare fixed-time builds as Markdown files change | CSS discovery changed asset hashes. Scope Tailwind to source | Fixed; two local Vite builds matched |
| Informational — coverage | Compare matrix with physical Safari and screen-reader targets | Avoid unsupported compatibility claims | Gaps documented, not verified |

No remote operations or live release. Reproduction details and limitations in linked reports.

## Block 14 superseding findings

The table above records Block 13. The installed high dependency flags are resolved in [the updated audit](DEPENDENCY_SECURITY_AUDIT.md); five moderate flags remain. The [accessibility review](ACCESSIBILITY_AUDIT.md) documents keyboard fixes, not certification. Wrangler could list resources but no designated matching staging target was identified. Physical Safari, human assistive technology, remote deployment and rollback, payment, delivery and professional review remain blocked. See [current decision](FINAL_PRODUCTION_READINESS_REPORT.md).
