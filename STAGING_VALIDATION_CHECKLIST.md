# Staging validation checklist

Record operator, UTC time, browser/OS, artifact hash, deployment IDs, expected/actual and redacted evidence per step. Any failed or unknown control blocks promotion.

## Before any hosted change

- [ ] Owner names the release operator, Cloudflare account, scoped token custodian, approved testers, protected HTTPS origins, change window and rollback authority. Obtain separate approval for provisioning, remote migrations and publishing. No DNS or live payment authorization implied.
- [ ] Follow [setup](STAGING_SETUP.md) only. Reserve dedicated Pages project `recondesk-international-stage` (branch `staging`), Worker `recondesk-sandbox` and fresh D1 `licensing-sandbox`. Verify sandbox DB UUID, binding, migration hash, environment, cron and Access rules for **all** aliases before exposing any build.
- [ ] Check [bindings](ENVIRONMENT_VARIABLES.md) against the sandbox inventory. Owner supplies isolated API, signing custody, verified sender and test recipients. Include separate Paddle sandbox products, prices, restricted key, webhook and isolated checkout origin only for authorized sandbox exercises. Keep checkout off otherwise. No live bindings or test edition.
- [ ] Require a real staging API origin and matching public key map. Reject local trial builds (no API), placeholder origins, test keys, private keys, debug endpoints and source maps. Confirm version, commit, noindex, CSP and asset hashes. Build cleanly, package once with `--pages`, run `node scripts/verify-pages.mjs` and preserve signed-off SHA256SUMS and the exact package. Never publish local smoke artifacts.
- [ ] Before packaging, serve the configured raw build with `python tests/stage.py` on loopback. In another terminal run `python tests/offline_browser.py` for cold cache, reconnect and warm offline asset checks. Stop the server before packaging. This does not verify hosted updates or offline matching end to end.
- [ ] Prepare synthetic CSV/XLSX, malformed and multilingual fixtures, independent expected financial totals and a disposable encrypted backup. Save prior Pages and Worker IDs, D1 recovery point and [recovery plan](DISASTER_RECOVERY_PLAN.md). For first deployment without a fallback, plan to close access.

## After authorized staging publication

- [ ] Check every hostname including immutable URLs with no cookies. Require valid TLS, expected DNS ownership, and denial or Access challenge, never an app shell. Do not follow redirects blindly. Repeat for each alias.
```powershell
$origin = Read-Host 'Protected HTTPS staging origin'
Resolve-DnsName ([uri]$origin).DnsSafeHost
curl.exe -sSI "$origin/"
curl.exe -sSI "$origin/release.json"
$wasm = (Get-Content dist/_routes.json -Raw | ConvertFrom-Json).include[0]
curl.exe -sSI "$origin$wasm"
```
- [ ] In an authenticated disposable browser on that exact origin, inspect release.json against archived bytes, noindex, CSP, no unexpected requests or service worker scope crossover. In DevTools run:
```js
const sw = await navigator.serviceWorker.ready
console.log(sw.scope, sw.active.scriptURL)
const wasm = prompt('Paste exact /assets/...wasm route from approved package')
const r = await fetch(wasm)
console.log(r.status, r.headers.get('content-type'), r.headers.get('cache-control'), WebAssembly.validate(await r.arrayBuffer()))
```
Expect 200 application/wasm, immutable and true. Confirm HEAD without body. Check missing asset fails visibly, not a cached login page. Check Access expiry and reauthentication; offline caches are not remote revocation.
- [ ] Cold online import synthetic files; confirm signs/currency, exact totals by side and currency, duplicates, residuals, unapproved advisory CSV and draft/final/reopen exports. No external financial payload. Save encrypted revision, back up, verify and install in a clean profile. Inspect old reports, transaction month and vault lock. Confirm lock hides saved data but active records remain until closed.
- [ ] After matching online, close other tabs, reload controlled page, enable DevTools Network Offline, reload and rerun matching and export. Fresh profile without matching cache must recover on reconnect. Repeat with interrupted load, storage pressure, update and rollback. Never clear real site storage.
- [ ] Repeat on actual Safari/iOS, Android and constrained desktop; keyboard, assistive technology, contrast and narrow layouts. Rehearse [recovery](DISASTER_RECOVERY_PLAN.md). Complete [merchant gates](MERCHANT_ONBOARDING.md) separately.
