# Release checklist
- [ ] Link reviewed source commit, release ID, Node/npm pins, lock, build timestamp and approval record. Verify clean install and repeat build hashes.
- [ ] Run [build and browser commands](DEPLOYMENT_GUIDE.md), npm audit, npm audit --omit=dev, npm audit signatures, npm ls --all and npm sbom --omit=dev --sbom-format cyclonedx. Review notices including vendored code.
- [ ] Compare per-currency control totals, negative/zero cases, report counts, restored revision and audit trail. Stop on differences.
- [ ] Check mobile workflows, physical Safari, keyboard, assistive technology, CSP violations and storage pressure. Confirm customer access after revocation.
- [ ] Review public variables and generated assets for debug flags, secrets, loopback and sandbox references. Require commercial channel and HTTPS API. Reject any checkout override.
- [ ] On staging verify Pages routes, HTTPS, custom domain, MIME, headers, transfer size, hashes, offline upgrade, Worker secrets and D1 migration history. Rehearse [rollback](ROLLBACK_RUNBOOK.md).
- [ ] Obtain legal, privacy, merchant, payout, sandbox receipt, email, support and security sign-offs. Keep payments disabled.
- [ ] Record explicit release authorization, deploy approved artifact only, smoke test and record rollback IDs. No production action authorized here.

## Block 14 review

Local dependency and browser evidence does not close the combined release items above. [Current gate record](FINAL_PRODUCTION_READINESS_REPORT.md). Do not mark release, payment or remote checks complete from local tests. Unresolved checks retain their original acceptance conditions.

## International staging checkpoint — 2026-12-21

Do not promote on local checks alone. Require protected host checks, approved D1 migration, offline version transition, rollback drill, financial review and independent commercial approval. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
