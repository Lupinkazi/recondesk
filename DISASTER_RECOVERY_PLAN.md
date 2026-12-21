# Disaster recovery and rollback

Release operator freezes rollout, disables acquisition at the isolated payment origin, preserves delivery retries and records incident timeline. Restrict access immediately on exposure. Do not delete browser data, reset pepper or replay entitlement writes manually. Preserve sealed evidence; no raw tokens, financial files or email in logs. Owner must approve recovery point, downtime and each hosted action.

## Authorized staging rehearsal

1. Save a synthetic vault backup, prove restoration and retain the last known-good packaged directory and digest. Capture current Worker version and Pages deployment. Before migration, export D1 to encrypted restricted storage outside the repo. Treat SQL as sensitive.
```powershell
$project = 'recondesk-international-stage'
npx wrangler@4.176.0 pages deployment list --project-name $project
Push-Location server/licensing
npx wrangler@4.176.0 deployments list --env sandbox
$out = Read-Host 'New absolute protected SQL export path'
npx wrangler@4.176.0 d1 export licensing-sandbox --env sandbox --remote --output $out
Get-FileHash $out
Pop-Location
```
2. Verify prior package SHA256SUMS against approved digest and individual files. Republish those exact bytes, not a rebuild. Roll Worker back only if compatible with current DB, bindings and keys.
```powershell
$previous = Read-Host 'Verified previous package directory'
npx wrangler@4.176.0 pages deploy $previous --project-name $project --branch staging
Push-Location server/licensing
$version = Read-Host 'Approved compatible Worker version ID'
npx wrangler@4.176.0 rollback $version --env sandbox
Pop-Location
```
3. If data repair is needed, prefer a reviewed forward fix. For an approved restore, create a fresh isolated DB, never import over the source. From server/licensing:
```powershell
npx wrangler@4.176.0 d1 create licensing-sandbox-recovery
npx wrangler@4.176.0 d1 execute licensing-sandbox-recovery --remote --file $out
npx wrangler@4.176.0 d1 execute licensing-sandbox-recovery --remote --command "PRAGMA foreign_key_check"
```
Compare schema, migration ledger, counts, duplicate event IDs, grants, refunds and activation caps against trusted provider records. Reconcile post-backup events before switching the sandbox DB binding by reviewed redeployment. Retain original read-only. Revalidate status, recovery and replay safety.
4. Close controlled tabs, check offline.js activation, release ID and cached matching assets. Repeat [checks](STAGING_VALIDATION_CHECKLIST.md) including prior archive readability. Record actual recovery time and lost interval. If rollback fails keep access closed. For local data use [backup guide](BACKUP_RESTORE_GUIDE.md); no server vault copy or passphrase reset.
