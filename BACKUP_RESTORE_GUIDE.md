# Backup and restore
1. Save each required revision. Unlock the vault, open Backup Center and download the encrypted backup. Keep a second protected copy off-device. Do not send it to support.
2. In a clean profile with no vault, open Restore Center. Select the encrypted backup and enter the passphrase used when creating it. The format 1 file limit is 1 GiB.
3. Verify backup. Check client, template, archive and revision counts. Stop on errors. Install verified backup; this is not a merge.
4. Unlock, open the client and compare source amounts, audit notes and the finalized historical revision. Keep the original profile and backup until verified. A backup does not transfer device activation.

![Restore preview](screenshots/archive-preview.png)
![Restored revision](screenshots/archive-restored.png)
