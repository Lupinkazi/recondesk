# Environment variables

Use a clean shell and checkout. Audit local env files before building. Never paste secrets in command arguments, tickets, screenshots, logs or VITE variables.

## Browser (root, PowerShell)

For offline-only tests leave API and checkout unset and keys {}. For approved sandbox tests only:

```powershell
Remove-Item Env:VITE_TEST_EDITION -ErrorAction SilentlyContinue
$env:VITE_LICENSE_API = Read-Host 'Dedicated HTTPS sandbox API origin without trailing slash'
$env:VITE_LICENSE_KEYS = Get-Content -Raw (Read-Host 'Path to reviewed PUBLIC EC key map')
$env:VITE_CHECKOUT = 'PADDLE_SANDBOX'
Remove-Item Env:PUBLIC_SITE_ORIGIN -ErrorAction SilentlyContinue
```

Public key JSON maps kid to P-256 kty, crv, x, y; never d. API origin is built into CSP. Leave PUBLIC_SITE_ORIGIN unset for noindex previews. Only approved public standalone builds set it. CLOUDFLARE_ACCOUNT_ID selects the CLI account; CLOUDFLARE_API_TOKEN belongs in the protected operator environment only.

## Licensing Worker (server/licensing, sandbox only)

MODE and DB come from Wrangler. Use interactive secret prompts, including for public Worker configuration. Check every exit. Each write needs deployment authorization.

```powershell
$names = (Get-Content .dev.vars.example | Where-Object { $_ -match '^[A-Z_]+=' -and $_ -notmatch '^MODE=' }) -replace '=.*',''
foreach ($name in $names) {
  npx wrangler@4.176.0 secret put $name --env sandbox
  if ($LASTEXITCODE) { throw "Binding failed: $name" }
}
npx wrangler@4.176.0 secret list --env sandbox
```

APP_ORIGIN: exact protected HTTPS origin, no trailing slash. CHECKOUT_URL: isolated approved sandbox payment page, not the app. PERSONAL_PRODUCT, PERSONAL_PRICE, PROFESSIONAL_PRODUCT, PROFESSIONAL_PRICE: separate sandbox IDs. PADDLE_API_KEY: restricted sandbox API key. WEBHOOK_SECRET: matching notification destination secret. KID selects PUBLIC_KEYS matching the browser; SIGNING_KEY is private EC JWK, generated and backed up in controlled custody. PEPPER and SUPPORT_KEY: independent random secrets of at least 32 bytes. Preserve pepper for lookup continuity. EMAIL_PROVIDER=resend, EMAIL_API_KEY send-only, LICENSE_FROM_EMAIL verified sender, SUPPORT_EMAIL monitored. Use test recipients only. See [Worker runbook](server/licensing/README.md) for key rotation, checkout token and notification setup.
