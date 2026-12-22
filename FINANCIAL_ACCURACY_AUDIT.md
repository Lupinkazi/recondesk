# Financial correctness
**Pass for tested cases. No confirmed discrepancy.** Not an independent certification or proof for arbitrary spreadsheets.

- Parser tests preserve CSV source lines, blanks, quoted delimiters, uneven rows, typed workbook cells and zero caches. Duplicate headers use position. ExcelJS supplies numeric cells as JS numbers, not original XML lexemes. Values may already be rounded by the source or reader. Normalization rejects unsupported formula cells and unsafe numeric precision. Require text for exact high-precision inputs.
- Date tests cover 1900, 2000 and 2024 leap boundaries, invalid dates, ambiguous inputs and unsupported BS conversion. Decimal tests include simultaneous 60 integer and 18 fractional digits, overflow rejection, parentheses, South Asian and European groups, negative zero and signs.
- Canonical text, signed digit coefficient and scale remain separate. SQL generates candidates; JS aligns exact coefficients as strings before acceptance. Automatic matching excludes zero and invalid rows. Manual zero/conflict cases require explicit confirmation. Tests cover collisions in both directions, rejected suggestions, stale revisions, duplicate acknowledgment, atomic reassignment and reopening history.
- BigInt reporting aligns scales and separates side, direction and currency. Independent expected totals include bank-only USD inflow 10^60 with 18 zero fractional digits after carry, NPR inflow 100 and ledger-only USD outflow 10.10. Workbook tests read back literal text, including streamed sheets. CSV guards formula-like and decimal fields; PDF is a summary, not a lossless transaction file.
- Mixed journey: 6 synthetic bank rows and 4 ledger rows, mapping, normalization, DuckDB, review, finalization, PDF plus draft category CSVs/XLSX, three archived revisions, lock/unlock, backup and clean restoration. Restored client label, historical read-only revision, exception note and reopened state checked. Storage fixture independently checks coefficient 12345678 after recovery. Full per-cell comparison of every PDF, every currency and every restored row at maximum scale was not performed.

Reproduce with npm test, node tests/import-benchmark.mjs and [browser steps](DEPLOYMENT_GUIDE.md). Stop release on any confirmed financial mismatch.

## Global evolution — independent local controls

The narrow and ten-column import harnesses checked 1,000 / 10,000 / 50,000 / 100,000 transactions. For each CSV and XLSX source separately, i = 1 through n contributes 100i + 1 cents. Expected USD cents = 50n(n + 1) + n. Both 100k results were 500,005,100,000 cents. No FX or cross-currency summation. Grouped suggestions tested both directions above safe Number precision and excluded date, currency, sign, amount, reference and duplicate conflicts. These do not authorize settlement posting or certify end-to-end 100k report rendering.

## International staging checkpoint — 2026-12-21

Independent series totals verified for import, both matched sides, balances and synthetic residuals. Advisory checks are not allocations or posted financial results. [Evidence and open gates](INTERNATIONAL_HANDOVER.md).
