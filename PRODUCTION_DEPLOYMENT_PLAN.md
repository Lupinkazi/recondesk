# Production deployment plan — blocked

No production authorization. Do not promote a staging package. PADDLE_LIVE is intentionally blocked; no supported live command. A passing build is not a commercial release.

1. Engineering signs immutable commit, lockfile, SBOM, clean CI, archive compatibility and independent financial controls. Resolve long tasks, browser storage, security and physical-device gates in [register](RELEASE_GATE_REGISTER.md).
2. Operations completes two-version protected [staging](STAGING_SETUP.md), including WASM, offline update and [rollback](DISASTER_RECOVERY_PLAN.md). Record agreed recovery objectives, monitoring and named incident owners.
3. Legal, support and finance approve seller, payout, taxes, policies and entitlement lifecycle per [merchant checklist](MERCHANT_ONBOARDING.md). A live adapter requires separate implementation, threat review and authorization. Never remove a build guard to publish.
4. Provision distinct production resources only under a new approved change. Separate marketing, private workspace, licensing API and checkout origins. Review fresh migrations, domain access, key custody and logs. Build from signed source with approved production public keys and no sandbox/test flags. Verify packaged hashes and rollback bytes before restricted canary.
5. Compare control totals, service worker upgrade, errors, activation, delivery and refunds against signed acceptance evidence. Halt on any discrepancy, unprotected route, corruption, cache mismatch or unexpected network data. Expand only after independent technical and commercial sign-off. Publish only reviewed standalone marketing content, never workspace assets on the public site.
