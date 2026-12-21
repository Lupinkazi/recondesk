# Building Block 12 — commercial licensing

**Local verification complete; not a merchant launch.** Paddle Sandbox is the first adapter. No real sandbox account, webhook secret, email credentials, remote D1 or live credentials were supplied. Nepal is not excluded by the supplier list cited in the brief; this is not merchant acceptance or payout approval. No Dodo, Lemon Squeezy, eSewa or Khalti dependency. [Deployment and support runbook](server/licensing/README.md).

## Policy

| Configured edition | One-time USD | Browsers | New client workspaces | New templates |
|---|---:|---:|---|---|
| Free | 0 | No activation | 1 | No |
| Personal | 39 | 2 | 1 | No |
| Professional | 99 | 3 | Multiple | Mapping and normalization |

Both purchases are for one user. Current major v1 is perpetual. Twelve calendar months of update eligibility are separate. Later majors require explicit entitlement; no automatic upgrade or subscription. Support covers licence delivery and verified installation resets, without a promised SLA or vault password recovery. The app displays update eligibility, not a version distribution service. Freeze v1 claim policy; dispatch on entitlement version before changing existing grants.

Core reconciliation, reports, existing profiles/templates, archives, exports, backup and restore remain available without payment. Only new client and template creation are gated. An unconfigured local preview preserves prior unlimited workflows. For dev-only gate testing set VITE_TEST_EDITION to Free, Personal or Professional with npm run dev; no licence is issued. The production bundle strips this override.

## Trust boundaries and data flow

- The React screen and IndexedDB client depend on a shared policy/verifier, not vault data. A separate Worker owns billing, signing and D1. The adapter identifies trusted sales; browser checkout events never issue a licence.
- Import a JSON .recondesk-license file shaped as {"version":1,"token":"compact JWS"} or paste the token. jose verifies ES256 only, P-256/SHA-256, explicit kid, typ license+jwt, issuer recondesk:licensing, audience recondesk:desktop, product, major, schema, grant, dates and perpetual flag. Claims include licence UUID, purchase reference and provider, no email. Signed device+jwt certificates use statusVersion 1 and bind the licence, device key thumbprint, activation, status, count and request nonce.
- One browser installation holds a random UUID and a non-extractable signing CryptoKey in a separate IndexedDB. Device requests prove possession with a signed action, time and one-use nonce. D1 conditionally allocates slots. Local startup rechecks both signatures and key possession. A failed online refresh preserves the last verified record. Offline revocation cannot be instantaneous. Clearing storage loses the key but does not free the slot. Browser key protection is not hardware security; hostile local code or rollback can bypass client gates.
- Configured production builds precache same-origin static app files only, including worker scripts and DuckDB, not API calls, vault records or uploads. First successful installation needs network and sufficient storage. Eviction, private browsing or disabled service workers may prevent offline reload. No background licence refresh, analytics, fingerprinting or hidden payment requests.
- Explicit outbound JSON POSTs: /checkout sends edition; /device sends a public JWK and signed proof including licence token, action, installation UUID, label, time and nonce; /recover sends email and optional purchase reference; /verify sends request ID and OTP; /devices, /resend, /reset and /remove send a recovery session and optionally an activation ID. CORS preflight may precede POST. No financial inputs, keys or passphrases. Do not type sensitive data into labels. Worker uses only Paddle sandbox prices, transactions, customer lookup and Resend email. The separate payment origin loads Paddle.js and processes checkout, never the reconciliation application.
- Webhook authentication uses Web Crypto HMAC-SHA256 verification of timestamp, colon and exact original bytes before JSON parsing, with five-second skew. D1 batches unique event and purchase writes. Pending and partial refunds retain access. Approved full refund permanently revokes. Latest confirmed chargeback or reversal by event time suspends or restores, never overriding full refund. Pre-purchase adjustments are retained. Multiple disputes on one transaction or equal timestamps need review. Failed email stays pending. Provider delivery is not exactly-once across crashes; reconcile uncertain sends before retrying.

## Verification and inventory

Block 12 was already present in this workspace. This audit changed [payment verification](server/licensing/src/provider.ts), [synthetic transactions](tests/licensing-fixture.mjs), [licensing tests](tests/licensing.test.mjs), this report and regenerated screenshots. No new dependencies. The inventory below describes the full block, not a Git diff.

The sandbox adapter now requires exactly one captured payment equal to the allowlisted subtotal plus reported tax. Pending, rejected and retained partial refunds have distinct audit effects. Added checks for unexplained overcharges, duplicate captures, legitimate tax, Professional issuance, unknown purchases and expired recovery codes. Reviewed Paddle’s [transaction example](https://developer.paddle.com/webhooks/transactions/transaction-completed/), [adjustments](https://developer.paddle.com/webhooks/adjustments/adjustment-created/) and [signature guidance](https://developer.paddle.com/webhooks/about/signature-verification/). These checks use synthetic data, not a connected sandbox.

Node 24: 68 tests passed via node --test tests/*.test.mjs. Includes synthetic Paddle and Resend fixtures, Web Crypto, SQL migration against in-memory SQLite, replay, rotation, tamper, device limits, status, adjustments, delivery and recovery. TypeScript, ESLint and production build passed. Wrangler sandbox dry-run and local D1 migration passed. No remote deployment or real payment test.

Edge: import, mapping, normalization, matching, review with exports, vault and archive browser suites passed. Vault and archive storage suites passed, including backup/restore. The node tests/licensing-browser.mjs suite passed with an ephemeral-key build, offline reload, network failure, activation, device management, recovery and request inspection. No external requests in the inspected local workflows. No server secret names or development override found in production JS.

Local benchmark (node tests/licensing-benchmark.mjs, 20 samples, mock provider, SQLite), median / p95 wall ms: webhook with fulfilment 3.86 / 5.55; activation including client proof 3.94 / 5.47; unknown recovery 1.31 / 1.51. Not a Cloudflare CPU or real-network measurement.

Added [licensing UI, client, policy and CSS](src/licensing/), [Worker, provider and service](server/licensing/src/), [migration](server/licensing/migrations/0001.sql), [checkout](server/licensing/checkout/index.html), [Worker config](server/licensing/wrangler.jsonc), [Worker types config](server/licensing/tsconfig.json), [Worker environment example](server/licensing/.dev.vars.example), [app environment example](.env.example), this report, runbook, [fixture](tests/licensing-fixture.mjs), [tests](tests/licensing.test.mjs), [benchmark](tests/licensing-benchmark.mjs), [browser runner](tests/licensing-browser.mjs) and [Edge assertions](tests/licensing_browser.py).

Modified [routing and layout](src/app/), [client creation](src/features/vault/Vault.tsx), [template creation](src/features/vault/Templates.tsx), [startup](src/main.tsx), [Vite](vite.config.ts), [TypeScript](tsconfig.json), [.gitignore](.gitignore), [README](README.md), [manifest](package.json) and [lockfile](package-lock.json). Matching, vault encryption and archive formats unchanged. Added jose 6.3.1 (MIT); dev dependencies @cloudflare/workers-types 5.20261216.1 (MIT OR Apache-2.0) and Prettier 3.10.3 (MIT). Wrangler 4 was run via npx, not bundled.

[Pricing](screenshots/licensing-pricing.png) · [Activation](screenshots/licensing-activation.png) · [Devices](screenshots/licensing-devices.png) · [Recovery](screenshots/licensing-recovery.png)
