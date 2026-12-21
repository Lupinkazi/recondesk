# Staging validation checklist

Record operator, UTC time, browser/OS, artifact hash, deployment IDs, expected/actual and redacted evidence per step. Any failed or unknown control blocks promotion.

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
