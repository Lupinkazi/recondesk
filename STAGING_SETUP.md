# Controlled staging setup

Instructions only. No resources provisioned. Synthetic data only. Stop before any external mutation without explicit approval. PowerShell, repository root, Node 24, approved Cloudflare account scoped to ReconDesk. Use a dedicated staging checkout. Confirm names are unused; never adopt an existing project. Record account, owner, commit, resource IDs and rollback deployment IDs in restricted change evidence.

## Isolation first

Obtain scoped credentials from the release administrator. Secure all app hostnames with an identity allowlist, including pages.dev, branch aliases, immutable deployment URLs and custom hosts. Pages preview protection alone does not protect the default production hostname. If coverage cannot be guaranteed, keep the application local. No DNS changes in this procedure. Use distinct sandbox API, payment and app origins. Keep support behind additional Access; allow only the signed provider endpoint through the webhook boundary.

Approved creation only:

```powershell
$env:CLOUDFLARE_ACCOUNT_ID = Read-Host 'Approved account ID'
$project = 'recondesk-international-stage'
npx wrangler@4.176.0 whoami
npx wrangler@4.176.0 pages project create $project --production-branch staging
Push-Location server/licensing
npx wrangler@4.176.0 d1 create licensing-sandbox
Get-FileHash migrations/0001.sql
Get-Content migrations/0001.sql
```

Insert returned UUID only in env.sandbox.d1_databases[0].database_id in the staging copy of wrangler.jsonc. Verify binding DB, Worker recondesk-sandbox, MODE=PADDLE_SANDBOX and cleanup schedule. Leave production untouched. Compare migration hash to approved checkout. Use a new empty local state. Review SQL and outstanding migrations before remote apply; export any nonempty database first.

```powershell
npx wrangler@4.176.0 d1 migrations apply licensing-sandbox --env sandbox --local
npx wrangler@4.176.0 d1 migrations list licensing-sandbox --env sandbox --remote
npx wrangler@4.176.0 d1 migrations apply licensing-sandbox --env sandbox --remote
npx wrangler@4.176.0 d1 execute licensing-sandbox --env sandbox --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
npx wrangler@4.176.0 deploy --env sandbox --dry-run
```

Confirm payment_events, licenses, activations, proofs, recovery_requests, limits and support. No financial rows. Follow [bindings](ENVIRONMENT_VARIABLES.md) from this directory; secret put can publish a version. After approval:

```powershell
npx wrangler@4.176.0 deploy --env sandbox
npx wrangler@4.176.0 deployments list --env sandbox
Pop-Location
```

## Package and authorized publish

Set public environment from the bindings guide. Stop on any nonzero exit. No VITE_TEST_EDITION. Do not use the standalone marketing artifact as the application or expose the workspace as the marketing site.

```powershell
git rev-parse HEAD
npm ci
npm run lint
npm test
npm audit
npx tsc -b
node scripts/site.mjs
npx vite build --mode staging
node scripts/package.mjs --pages
node scripts/verify-pages.mjs
Get-FileHash dist/SHA256SUMS
Get-Content dist/release.json
```

Archive this exact packaged tree, hashes, signed approval and previous known-good package privately. Packaging replaces the raw WASM with gzip .bin and a single-route Pages Worker; rebuild before repackaging. Do not serve the packaged directory with a plain file server. After explicit publish approval and verified perimeter only:

```powershell
npx wrangler@4.176.0 pages deploy dist --project-name $project --branch staging
npx wrangler@4.176.0 pages deployment list --project-name $project
```

This is the primary branch of the staging-only project. Run [validation](STAGING_VALIDATION_CHECKLIST.md) and [rollback](DISASTER_RECOVERY_PLAN.md). No automatic promotion.
