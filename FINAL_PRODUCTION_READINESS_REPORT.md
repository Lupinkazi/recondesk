# ReconDesk 1.0.0-rc.1 — Block 14 release decision

18 December 2026 · Windows · Node 24.21.0 · npm 11.12.1

**TECHNICAL: NO-GO. COMMERCIAL: NO-GO.** Keep live checkout disabled. No production deployment, remote migration, payment, real email or promotion occurred. No staging URL exists for this run. Production requires explicit approval after blockers close.

## Changes and evidence

The application retains its existing reconciliation, cryptography, activation and checkout boundaries. Scoped ExcelJS dependency overrides cleared both high flags and removed an obsolete dependency chain. Dialog buttons now establish a return target before opening. Preview tables have named keyboard-scrollable containers. No financial algorithm or product entitlement changed.

Final local preview ID: 1.0.0-rc.1@2026-12-18T12:45:00.000Z (SOURCE_DATE_EPOCH=1797597900, not deployment time). [Artifact and lock digests](docs/block14/integrity.txt), [raw manifest](docs/block14/raw-hashes.txt), [Pages manifest](docs/block14/pages-hashes.txt). Hash comparison passed for 38 raw and 40 packaged files; these are not signatures. No approved Git revision exists in this workspace.

| Requirement | Status | Evidence and limits |
|---|---|---|
| Project and prior audit inspection | PASS | [Prior release record](BLOCK13_READINESS_RECORD.md), [readiness findings](PRODUCTION_READINESS_AUDIT.md), [performance](PERFORMANCE_AUDIT.md), [checklist](RELEASE_CHECKLIST.md), manifest and lock reviewed. Prior performance figures not remeasured. |
| Clean lock install, types, lint and build | PASS | [Isolated npm ci](docs/block14/clean.txt), [tsc](docs/block14/types.txt), [lint](docs/block14/lint.txt), [build](docs/block14/build.txt), [signatures](docs/block14/signatures.txt). |
| Eight original dependency findings investigated | PASS | [Versions, paths, compatibility and reachability](DEPENDENCY_SECURITY_AUDIT.md). Scoped unzipper 0.12.5 and uuid 11.1.1. No known reachable high or critical finding in reviewed paths. |
| All dependency findings cleared | FAIL | [Production audit](docs/block14/prod.json): five moderate flags for one glob advisory, no affected browser operation identified. No waiver. [Notice review](THIRD_PARTY_NOTICES.md) still open. |
| Financial precision, import, mapping, normalization, matching and review | PASS | [70/70 tests](docs/block14/final-unit.txt), [synthetic journey](docs/block14/extended.txt), [financial boundaries](FINANCIAL_ACCURACY_AUDIT.md). No observed corruption. Retain text for high-precision spreadsheet values. |
| Finalization, export, archive, backup and restore | PASS | Draft, finalized and reopened PDF checks, ExcelJS roundtrip, CSV categories, three revisions, clean-profile restore, frozen audit note and client. Vault/storage tests include tampering, wrong keys, interrupted installation and quota failures. |
| Local privacy and licensing regression | PASS | [Observed traffic](PRIVACY_VERIFICATION_REPORT.md), local signed activation, device management, offline reload and recovery. [Refund](docs/block14/revoked.txt) and [chargeback](docs/block14/suspended.txt) fixtures retained data access. Licensing used a separate configured fixture; not a real sale. |
| Desktop browser suites | PASS | [Browser evidence](BROWSER_COMPATIBILITY_REPORT.md): five channels, ten categories each after retest. Local builds only. |
| Actual supported macOS Safari, all requested steps | BLOCKED | No Mac available. [Exact protocol and synthetic files](BROWSER_COMPATIBILITY_REPORT.md). Playwright WebKit does not satisfy this gate. |
| Physical mobile recovery, field performance and actual decompression memory stress | NOT TESTED | Emulation and prior lab measurements only. [Security limits](APPLICATION_SECURITY_AUDIT.md): declared ZIP sizes do not bound actual allocations. Use trusted synthetic inputs only. |
| Automated accessibility and keyboard samples | PASS | [Accessibility report](ACCESSIBILITY_AUDIT.md): 15 axe scans with no returned violations after fixes; Tab and horizontal scroll, dialog focus return and reduced-motion samples. |
| Complete WCAG 2.2 AA assessment | BLOCKED | No human screen-reader run. Full keyboard, zoom, contrast and physical touch walkthroughs outstanding. Integrated-browser Escape discrepancy needs physical verification. |
| Local staging preparation | PASS | [Preflight](DEPLOYMENT_GUIDE.md), [HTTP](docs/block14/http.txt), [Worker dry run](docs/block14/worker.txt), [13 local D1 commands](docs/block14/d1.txt), [Edge workflow](docs/block14/emulator/journey.txt). |
| Remote Pages, custom domain, TLS, worker paths, WASM, cache, CSP, SPA, downloads and browsers | BLOCKED | [Discovery](docs/block14/discovery.txt) succeeded but no designated staging target matched. No public preview published. Candidate HTTP CSP remains Report-Only in packaged assets. |
| Remote D1 migrations and licence Worker endpoints | BLOCKED | Placeholder sandbox ID; no verified isolated environment or sandbox secrets. |
| Staging rollback and cross-version integrity | BLOCKED | [Runbook](ROLLBACK_RUNBOOK.md). No A/B deployments, compatible Worker pair, D1 bookmark or staged restore. Current-build restore is not rollback. |
| Checkout disabled | PASS | Live adapter remains blocked. No production credentials used. |
| Seller approval, Nepal eligibility, payout, product and price setup | BLOCKED | [Commercial register](COMMERCIAL_RELEASE_READINESS.md). No provider confirmation or verified sandbox catalog. |
| Real sandbox purchase, refund, chargeback and duplicate webhook | BLOCKED | Local mock coverage only. No provider transaction or callback evidence. |
| Purchase confirmation, licence mail, deduplication, failure, retry and recovery | BLOCKED | No configured verified sender and controlled inbox. No real delivery evidence. |
| Policy drafts and consistency check | PASS | [Terms](TERMS_OF_SERVICE.md), [EULA](EULA.md), [privacy](PRIVACY_POLICY.md), [refunds](REFUND_POLICY.md), [support](SUPPORT_POLICY.md) checked against [licensing policy](src/licensing/policy.ts): one user, USD 39/99 once, two/three activations, perpetual eligible v1 use, 12 months of updates. |
| Professional review, verified support contact and release authorization | BLOCKED | No qualified sign-off, public contact or approval. Drafts are not published terms. |

## Local screenshots

[Keyboard preview](docs/block14/screenshots/preview-keyboard.png) · [Review](docs/block14/screenshots/review-1440.png) · [Comparison](docs/block14/screenshots/review-comparison.png) · [PDF](docs/block14/screenshots/export-pdf.png) · [Workbook](docs/block14/screenshots/export-workbook.png) · [Backup](docs/block14/screenshots/archive-backup.png) · [Restored audit](docs/block14/screenshots/archive-restored.png). Synthetic local data only.

Stop at Block 14. Reassess against the [release checklist](RELEASE_CHECKLIST.md) only when missing evidence is available. No automatic promotion.

## Global evolution checkpoint — 2026-12-21

[Current baseline and Phase B evidence](RELEASE_GATE_REGISTER.md) supplements this historical decision. Checked XLSX expansion does not close workbook memory risk. **Technical and commercial NO-GO remain in effect.**
