# Controlled deployment — 1.0.0-rc.1
No Git metadata, branch, remote, verified domain, DNS, Pages project, remote D1 IDs or deployment credentials were present. Do not promote this local build. Use separate projects/origins, D1 databases, keys and accounts or scoped credentials per environment.

## Build and validation
Use Node 24.21.0 and npm 11.12.1. From the root run:
```sh
npm ci
npx tsc -b --force
npm run lint
npm test
node scripts/inventory.mjs
npm run build
node scripts/package.mjs
```
Review the regenerated inventory and public notices, and compare the lock and SBOM against the approved revision. Set SOURCE_DATE_EPOCH to the release commit time in seconds for repeatability; never reuse an ID for changed inputs. Save dist/SHA256SUMS separately with the approved artifact. The manifest is not a signature.

- Development: npm run dev, optional VITE_TEST_EDITION only. Without an API this is an unrestricted preview, not commercial enforcement.
- Test: node tests/licensing-browser.mjs uses mode test, disposable local SQLite, ephemeral keys and mock mail. No production credentials. For the browser matrix use Python Playwright, PyMuPDF and installed Chrome/Edge plus python -m playwright install chromium firefox webkit. Run node node_modules/vite/bin/vite.js --port 5186, python tests/stage.py and python tests/matrix.py in separate terminals, servers first. Set RECON_JOURNEY=1 for python tests/archive_browser.py. Run one matrix at a time.
- Staging: isolate Cloudflare preview settings. Run npx tsc -b && npx vite build --mode staging then node scripts/package.mjs --pages. Only synthetic data. For integration set VITE_LICENSE_API to the verified HTTPS sandbox Worker origin, VITE_LICENSE_KEYS to its public kid-to-P-256 JWK JSON, VITE_CHECKOUT=PADDLE_SANDBOX only after test configuration. No VITE_TEST_EDITION. Follow [sandbox setup](server/licensing/README.md). Serve the provider checkout separately; never load its scripts in the reconciliation app.
- Production: protected approved branch only, automatic production deployment off. Set RELEASE_CHANNEL=commercial, verified production HTTPS Worker origin and public keys. Leave checkout and test edition unset. Standard frontend build is npm run build; Pages requires the additional packaging step below. Never put private signing, email, recovery, webhook or provider secrets in VITE_ variables. Install Worker secrets separately per environment. Live adapter is not approved.

## Pages
Configure root directory at repository root; pin NODE_VERSION=24.21.0. Install with npm ci. Build command **npm run build && node scripts/package.mjs --pages**, output **dist**. Do not publish plain dist from Vite: the WASM exceeds 25 MiB. Packaging validates WASM, compresses it to a .bin, generates an advanced-mode Worker and exact _routes.json entry, and checks file sizes. Rebuild before packaging again. The Worker streams decoded bytes at the original fingerprinted URL; edge transfer compression is separate. Preserve same origin. Static headers come from [public/_headers](public/_headers); the function and API set their own. Query routes use the root SPA. No custom 404.

Local rehearsal: npx wrangler@4.176.0 pages dev dist --port 8788 --compatibility-date 2026-06-01 after Pages packaging. Check root and /?page=new refresh, /product.html (Pages may canonicalize), headers, WASM SHA-256 and MIME, worker download, retries and archive recovery. On remote staging verify TLS certificate, DNS, branch isolation, CSP console, CORS, migration list, API errors, signed activation, offline refresh, sandbox purchase and actual email delivery. Run [rollback](ROLLBACK_RUNBOOK.md) before seeking approval. No automatic promotion.

References: [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/), [build](https://developers.cloudflare.com/pages/configuration/build-configuration/), [limits](https://developers.cloudflare.com/pages/platform/limits/), [headers](https://developers.cloudflare.com/pages/configuration/headers/), [advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/), [Vite](https://vite.dev/guide/static-deploy.html).

## Block 14 — staging preflight supersedes initial credential observation

Wrangler authentication allowed read-only listing. [Redacted discovery](docs/block14/discovery.txt) showed one Pages project and two databases, none matching ReconDesk or licensing-sandbox. No designated staging account, domain, matching project or verified sandbox keys supplied. The Worker config still contains REPLACE_sandbox. No remote changes and no staging URL. Do not repurpose unrelated resources.

Local only: [staging build](docs/block14/stage-build.txt), [Pages package hashes](docs/block14/pages-hashes.txt), [sandbox Worker dry run](docs/block14/worker.txt), [fresh local D1](docs/block14/d1.txt), [loopback HTTP](docs/block14/http.txt), [Edge rehearsal](docs/block14/emulator/journey.txt). Wrangler's generated CF_PAGES_URL is not a deployment. Keep this unrestricted local preview off public hosting.

On the designated staging account create or select isolated resources and bind the verified custom hostname. Confirm DNS ownership and a valid certificate chain. Follow the sandbox setup above, with checkout unset until sandbox verification. Check migration history before applying reviewed additive migrations. Verify origin-specific CORS, no-store, malformed-request rejection and synthetic activation on /device, /recover, /verify, /devices, /remove, /resend and /reset. Restrict /support. Test /checkout and /webhook only against the real sandbox. Verify the cold/warm asset hashes, downloads, offline update and [recovery procedure](ROLLBACK_RUNBOOK.md) on the actual host before approving staging.

## Product site separation

Run npm run build:site. Repeat builds accept only expected output paths; use a clean output directory when switching from public to preview. Unexpected files stop the build without deletion. The allowlist creates a standalone marketing artifact. By default it is noindex. Only an approved public build should set PUBLIC_SITE_ORIGIN to its bare HTTPS origin; that generates canonical links, Open Graph metadata, sitemap and crawler access. Validate links and 404 behavior on that origin. Public distribution is blocked pending legal drafts, verified contact, domain and notices. Never expose the workspace dist or unrestricted preview; noindex is not access control. Use separate authenticated staging with no public origin setting. No browser storage migration is implied.

## Staging preflight checkpoint

The [Pages limit](https://developers.cloudflare.com/pages/platform/limits/) is 25 MiB per asset. The [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) list 128 MB isolate memory and 10 ms CPU per HTTP request on Free. Do not equate local decoding with edge CPU compliance. Confirm the actual plan, routes, billable requests and available resources before provisioning.

Run node scripts/verify-pages.mjs after packaging. It checks the local SHA-256 manifest, Worker route, GET decoding, HEAD, MIME, immutable caching and no-store fallback. These checks are not a signature, edge test or rollback rehearsal. Keep the private build behind access control. Verify overlapping tabs, cache loss, prior grants and backup restoration before promoting an offline-shell version.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) lists 100,000 requests per day on Free. Standard includes 10 million monthly requests and 30 million CPU milliseconds before usage overages. Recheck account plan, D1 usage and mail pricing before launch; this is not a capacity or cost guarantee.

## International staging checkpoint — 2026-12-21

Use [controlled staging setup](STAGING_SETUP.md) and [validation](STAGING_VALIDATION_CHECKLIST.md). Remote changes require explicit authorization. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
