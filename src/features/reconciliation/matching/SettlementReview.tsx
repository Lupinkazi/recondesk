import { useMemo, useState } from "react";
import { settlementChecks, checkVersion } from "./settlements";
import type { Results } from "./engine";

export function SettlementReview({ result }: { result: Results }) {
  const [enabled, enable] = useState(false);
  return (
    <section aria-label="Settlement checks">
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => enable(e.target.checked)}
        />{" "}
        Preview grouped settlements
      </label>
      {enabled && <Suggestions result={result} />}
    </section>
  );
}

function Suggestions({ result }: { result: Results }) {
  const [page, move] = useState(0);
  const suggestions = useMemo(() => settlementChecks(result), [result]);
  const start = page * 10;
  return (
    <>
      <p>
        {checkVersion} · {suggestions.length} suggestions. Same normalized
        reference, date, currency and direction. One entry against 1–20 entries.
        Review required. These checks do not change matches or balances.
        Export the advisory CSV separately from the review workspace.
      </p>
      {suggestions.slice(start, start + 10).map((check) => {
        const { bank, ledger, value } = check;
        const row = bank[0].row;
        return (
          <details key={row.id}>
            <summary>
              {row.reference} · {row.transactionDate?.date} · {row.currencyCode}{" "}
              {value} {row.direction} · {bank.length} bank / {ledger.length}{" "}
              ledger
            </summary>
            <p>{check.approval} · {check.explanation}. Bank {value} · Ledger {check.ledgerValue} ·
              Difference {check.residual} · Larger side: {check.larger}. Magnitudes verified against source decimals.</p>
            {[...bank, ...ledger].map((x) => (
              <p key={x.side + x.row.id}>
                {x.side} row {x.row.sourceRowNumber} · {x.row.id} ·{" "}
                {x.row.reference} · {x.row.transactionDate?.date} ·{" "}
                {x.row.currencyCode} {x.row.amount?.canonical}
              </p>
            ))}
          </details>
        );
      })}
      {page > 0 && (
        <button onClick={() => move(page - 1)}>Previous suggestions</button>
      )}
      {start + 10 < suggestions.length && (
        <button onClick={() => move(page + 1)}>Next suggestions</button>
      )}
    </>
  );
}
