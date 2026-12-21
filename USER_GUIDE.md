# ReconDesk v1 preview
Use a disposable profile and synthetic data until release approval. Start on Overview, then choose New Reconciliation. Saving is optional; refreshing can discard unsaved work. A downloaded report is not a restorable archive.

1. [Prepare your browser](INSTALLATION_GUIDE.md) and [create a vault and client](VAULT_GUIDE.md).
2. [Import and confirm both datasets](IMPORT_GUIDE.md).
3. [Match, review, finalize and export](RECONCILIATION_GUIDE.md).
4. Save a revision, [back up and test restore](BACKUP_RESTORE_GUIDE.md).
5. [Activation](LICENCE_ACTIVATION_GUIDE.md) and [troubleshooting](TROUBLESHOOTING.md).

![Review with synthetic data](screenshots/review-1440.png)

## Global evolution checkpoint

The local site preview includes sample files under Documentation. On the workspace Overview, unlock to see recent saved revisions. Use Reconciliations to search names and filter latest saved status, client and UTC dates. The Review Queue counts outstanding items, including groups; it is not a monetary balance. A backup download indicator is not proof of recovery.

Regional presets set a Gregorian date order and grouping example. Review the original file, choose direction and explicitly confirm any fallback currency. In matching, Preview grouped settlements compares complete reference groups on one day. Inspect source rows independently. Suggestions never change balances or approve matches.

## Independent balance check

In Reconciliation review, select Check opening and closing balances. Use statements covering one account and period per source. Enter each currency separately, using a minus sign for negatives and a decimal point. No thousands separators. Expected closing equals opening plus normalized inflows minus normalized outflows, including unmatched and duplicate rows. Difference is entered closing minus expected. Investigate nonzero differences. A zero residual does not prove completeness or matching accuracy. Closing the panel clears these entries. They do not modify saved work, finalization or exports.

### Check this browser

Open Help and Documentation and select Check this browser. The preview lists browser capability flags and cache status only. Present means matching files are listed, not that they are intact or will remain available. Missing or unknown? Stay online and retry matching with trusted samples before disconnecting. Download diagnostics saves the displayed JSON locally. Review it before sharing. Never send passwords, tokens, backups or financial data.

### Regional CSV files

Each source has its own CSV options. Automatic checks commas, semicolons and tabs. Choose an explicit separator before selecting or dropping a file, including Pipe for vertical bars. Changes affect the next CSV, never an existing preview. Replace the file to retry. Check identifiers, decimal commas, quoted lines and column boundaries before confirming. Use UTF-8 or UTF-16 with a byte order mark. Other encodings are not inferred. Re-export as UTF-8 if text looks wrong.

### Workspace appearance

Open Settings even while locked. Use device setting follows light and dark changes, or select either mode explicitly. Compact reduces table padding without changing values. Appearance settings last across workspace navigation until reload. They are not stored in the vault, backup or browser storage.
