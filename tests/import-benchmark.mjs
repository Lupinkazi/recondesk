import ExcelJS from "exceljs";
import { parseCsv } from "../src/features/reconciliation/import/csv.ts";
import {
  openWorkbook,
  readSheet,
} from "../src/features/reconciliation/import/xlsx.ts";
import { normalize } from "../src/features/reconciliation/normalization/engine.ts";
import { defaults } from "../src/features/reconciliation/normalization/values.ts";
import assert from "node:assert/strict";
for (const n of [1000, 10000, 50000, 100000]) {
  const book = new ExcelJS.Workbook();
  const rows = Array.from({ length: n }, (_, i) => [
    "2024-02-29",
    String(i + 1) + ".01",
    "USD",
    ...(process.argv.includes("--wide") ? ["INV-001", "Synthetic supplier", "Transfer", "Branch", "REF", "Cleared", "A"] : []),
  ]);
  book.addWorksheet("Ledger").addRows(rows);
  const bytes = Uint8Array.from(await book.xlsx.writeBuffer()).buffer;
  const text = new TextEncoder().encode(rows.join("\n")).buffer;
  let at = performance.now();
  const csv = parseCsv(text);
  const csvMs = performance.now() - at;
  at = performance.now();
  const xlsx = readSheet(await openWorkbook(bytes), 1);
  const xlsxMs = performance.now() - at;
  at = performance.now();
  for (const [id, data] of Object.entries({ csv, xlsx })) {
    const r = normalize(
      {
        ...data,
        id,
        role: id === "csv" ? "bank-statement" : "accounting-ledger",
      },
      {
        confirmed: true,
        mapping: {
          version: 1,
          datasetId: id,
          header: { kind: "none", sourceRow: 1 },
          core: { transactionDate: "column-0", currency: "column-2" },
          amount: { kind: "single", amount: "column-1" },
        },
      },
      {
        ...defaults,
        calendar: "AD",
        format: "YYYY-MM-DD",
        profile: "Plain",
        convention: "Positive inflow",
      },
      1,
    );
    assert.equal(r.rows.length, n);
    assert(
      r.rows.every(
        (row, i) =>
          row.amount?.coefficient === String(i + 1) + "01" &&
          row.amount.scale === 2 &&
          row.currencyCode === "USD" &&
          row.direction === "inflow",
      ),
    );
    // USD 1.01 through n.01, independently summed in cents for each source.
    const count = BigInt(n);
    const expected = 50n * count * (count + 1n) + count;
    assert.equal(r.rows.reduce((sum, row) => sum + BigInt(row.amount.coefficient), 0n), expected);
  }
  console.log(
    n,
    Math.round(csvMs),
    Math.round(xlsxMs),
    Math.round(performance.now() - at),
    bytes.byteLength,
  );
}
