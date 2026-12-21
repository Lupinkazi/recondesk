# Import and normalization
Choose Bank Statement and Accounting Ledger. Use UTF-8 CSV (20 MiB) or plain XLSX (10 MiB, declared expansion 128 MiB), up to 200 columns and 100,000 rows including headers. Choose a visible worksheet. Do not import untrusted workbooks. Use text cells for exact amounts and identifiers; spreadsheets can round before import. Replace formulas with checked literal values.

![File preview](screenshots/import-ready.png)

For each source, enter the header row or first data row for a headerless file. Choose a single amount or debit and credit. Apply Suggestions, then check column positions independently, especially duplicate names. Map date, amount, currency, reference and description as appropriate. Confirm Mappings.

![Confirmed columns](screenshots/mappings-confirmed.png)

Select AD and the exact input pattern, e.g. DD/MM/YYYY. BS conversion is unavailable. Choose International for 1,234.50, European for 1.234,50, South Asian for 1,23,456.78 or Plain without groups. Confirm default currency only when known. Verify a known receipt and payment against each source. Positive inflow and Debit inflow are different conventions. Set inflow/outflow labels if mapped. Normalize, reconcile row counts and correct errors before confirming each side. Recheck templates against the current columns every time.

![Normalized bank data](screenshots/normalized-bank.png)

## International staging checkpoint — 2026-12-21

Open Reusable import profile before selecting a CSV. Set or import a version 1 profile; separator changes require reimport. Confirm columns separately, apply settings, review currency and direction, then normalize. Exported JSON is unencrypted. Never put customer information in its name. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
