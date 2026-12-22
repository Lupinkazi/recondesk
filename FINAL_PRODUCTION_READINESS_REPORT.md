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

## Global evolution — Phase I local assessment, 21 December 2026

**Technical NO-GO. Commercial NO-GO.** Internal synthetic use only. This assessment supersedes the Block 14 dependency count and workspace description, not its unmet gates. No push, deployment, real provider transaction, approval, migration or live activation occurred. No customer data was used.

### Source and architecture

Branch feature/recondesk-global-evolution. Original main 0fb480bd46c2349674d49df67450b1651f3e8b50; resumed cc35052. Initial assessment through f112f35; subsequent local checks below. [Architecture](ARCHITECTURE.md) retains React, TypeScript, Vite, local DuckDB, immutable review snapshots, encrypted IndexedDB and separate device-bound licensing. A standalone static distribution now excludes workspace code. No origin change, vault migration, entitlement change, remote statement processing or new financial persistence.

| Checkpoint | Changed surfaces and purpose |
|---|---|
| 7774c1b | Import structure preflight, scoped package override, inventory, notices, SBOM and deterministic checks. Existing saxes 5.0.1 now direct for streaming XML. glob 15.0.8 restricted to ExcelJS archiver-utils. |
| c5189e2, f112f35 | Product HTML/CSS/JS, site generator, site tests, robots controls, draft policy views, instructions, sample files and isolated comparison. |
| ea29fd3, 29d7413 | App navigation, dashboard, history filters, archive UI, unload guard, session-only backup indication and recent generated reports. |
| be2b85a | Regional starting points and English message catalogue. No browser-locale inference. |
| d94fef1 | Opt-in whole-reference-v1 grouping for investigation only. No automatic or posted grouped matches. |
| 69720af | Install metadata, cache guards, CI definition, local Worker verifier and repository reporting guidance. |
| 7d0a9b1 | Review controls for independent temporary opening and closing balances, split by source and currency. |
| 3778939 | Workspace help, local-only capability export, service-worker cache status and eviction tests. |
| 536f2de | Per-source CSV separators, strict UTF-16 BOM support and row diagnostics. |
| Appearance follow-up | Workspace settings, shared color tokens, compact tables, accessibility and browser CI coverage. No new runtime package. PyMuPDF used only by CI to inspect synthetic PDFs. |
| 5322684 | Isolated sandbox checkout destination and returned transaction validation. No live adapter. |

For the exact path inventory use git diff --name-status cc35052..HEAD. See the [register](RELEASE_GATE_REGISTER.md) for per-checkpoint failures, corrections and scope.

### Evidence and limits

- Clean install after the dependency change, forced TypeScript build, lint, 81/81 Node tests, production build, isolated site and Pages package passed locally. Hosted CI has not run. An intermittent ExcelJS Node streaming failure passed unchanged on isolated and subsequent full runs; investigate ordering before relying on that reader.
- Both npm audits returned zero findings. All 321 audited packages had registry signatures; 99 had verified attestations. No matching private-key headers or selected provider, GitHub or AWS key patterns in the scoped local Git history search. This is not exhaustive secret or data classification. Review embedded code and unresolved licence notices.
- [Financial checks](FINANCIAL_ACCURACY_AUDIT.md) include exact integer controls through 100,000 synthetic rows per source, per-currency report cases, grouped suggestion exclusions, frozen revisions and clean-profile restore. No observed discrepancy. No claim of exhaustive independent verification at every size.
- [Performance](PERFORMANCE_AUDIT.md): 100k narrow XLSX 3025 ms baseline vs 3215 ms with preflight; ten-column 7975 ms. Entry JS 398,038 to 407,091 bytes; parser 968,603 to 997,265. CPU and size trade-offs are not field metrics. Physical memory ceiling, controlled repeated timings, wide report stress and real Core Web Vitals remain open.
- Chrome, Edge, Firefox, Chromium and Playwright WebKit passed synthetic import and recovery. Chromium passed full archive, reports, historical restore, licensing and retained access after simulated refund and chargeback. Keyboard smoke passed Chromium, Firefox and WebKit. Final public site and archive run returned zero violations across 19 and 12 axe samples respectively. No WCAG certification or actual Safari claim.
- Local Worker simulation checked asset hashes, decoded WASM, MIME, caching, HEAD and error responses. Lock SHA-256 11A5B6B87AC3733BB55C255C94C441AFFB817FF739ECAC41BA0BFBFA985CEBB8. Disposable Pages SHA256SUMS digest 73F66448B73738F8C399D50751FC11CCC47A2B5D63B84BBBFBBB4D5284C2DB8C. Not signed, promoted or necessarily reproducible without identical build time.

### Remaining work in order

1. Keep trusted input limits. Stress workbook object allocations, constrained devices, timing variance and failure recovery. Finish account metadata, reporting customization, regional profiles, reviewed translations and validated calendar research. Do not infer missing account fields, BS dates or exchange rates.
2. Design versioned approval and residual accounting for advanced settlements, fees, reversals and partial payments before any mutation. Require independent totals, audit provenance and immutable history. Broader adapters, persisted delimiter profiles and additional report types remain outstanding. Temporary opening and closing checks and local browser diagnostics now supplement the original assessment. See the [register](RELEASE_GATE_REGISTER.md) for follow-up results; these do not certify a release artifact.
3. Assign isolated staging resources and test DNS, HTTPS, worker routing, D1, budgets, cache eviction, interrupted updates, previous releases, rollback and enforced CSP. Run actual Safari, Android, iOS and human assistive-technology walkthroughs. Verify CI on a reviewed PR.
4. Obtain written seller and Nepal payout eligibility, real sandbox IDs and controlled delivery. Verify provider orders, callbacks, duplicate handling, adjustments, email retry and device recovery. Preserve named-user USD 39/99 once, two/three browsers, perpetual eligible v1 and twelve months of updates.
5. Confirm entity, contact, publication domain, processor terms, distribution rights and counsel review. Reassess both decisions against the [checklist](RELEASE_CHECKLIST.md). Require separate explicit approval for publication, deployment and live sales.

### Rollback

No server change to undo. Preserve original storage and verify an encrypted backup in another profile first. Create a separate review branch at cc35052 for comparison, or revert the focused changes newest first on a review branch. Use isolated npm ci, rebuild and repeat synthetic revision, grant and restore checks. Do not clear the original profile or assume a different origin shares storage. Apply the [runbook](ROLLBACK_RUNBOOK.md) for any future hosted rollback.

### Local follow-up validation

With regional CSV, balance checks, diagnostics and appearance changes: forced TypeScript, ESLint, 87/87 tests, workspace and standalone public builds, both npm audits (zero findings), local Pages verifier and simulated activation, cache eviction and offline recovery passed. Disposable SHA256SUMS digest F59B67B18683242F5BF74C076860D19A5085A420798884F61A4EA73B7C91DD4F. Chromium returned zero violations in 36 axe samples (19 site, 13 dark archive journey, two help, two appearance). Forced-color navigation was checked by emulation only. No hosted CI execution, new device certification, merchant evidence or release clearance. Both decisions remain NO-GO.

## International staging checkpoint — 2026-12-21

Historical evidence below earlier headings is not a current release approval. Both decisions remain NO-GO. No hosted rehearsal, live payments or approved commercial build. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
