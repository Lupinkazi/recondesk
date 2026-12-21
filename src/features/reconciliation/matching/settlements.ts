import type { Results } from "./engine.ts";

export const settlementVersion = "whole-reference-v1";
type Item = Results["bankOnly"][number];
type Group = { bank: Item[]; ledger: Item[]; blocked: boolean };

// Advisory only: no subset search, cross-currency aggregation or review mutations.
export function settlementSuggestions(result: Results) {
  return settlementChecks(result).filter(x => x.exact && x.bank.length !== x.ledger.length)
}

export const checkVersion = "settlement-control-v2";

function display(n: bigint, scale: number) {
  const digits = n.toString().padStart(scale + 1, "0");
  return scale ? digits.slice(0, -scale) + "." + digits.slice(-scale) : digits;
}

// Reconstruct each magnitude from its displayed decimal, independently of coefficient arithmetic.
function verified(items: Item[], scale: number) {
  return items.every(({ row }) => {
    const a = row.amount!;
    const parts = /^(-?)([0-9]+)(?:[.]([0-9]+))?$/.exec(a.canonical);
    if (!parts || (parts[3] ?? "").length !== a.scale) return false;
    const units = BigInt(parts[1] + parts[2] + (parts[3] ?? "").padEnd(scale, "0"));
    return units !== 0n && units === BigInt(a.coefficient) * 10n ** BigInt(scale - a.scale);
  });
}

export function settlementChecks(result: Results) {
  const groups = new Map<string, Group>();
  for (const side of ["bank", "ledger"] as const) {
    const source = result.input[side];
    const singles = side === "bank" ? result.bankOnly : result.ledgerOnly;
    const remaining = new Map(singles.map((item) => [item.i, item]));
    for (const [i, { row, date, ref }] of source.rows.entries()) {
      if (!ref || !date || !row.currencyCode) continue;
      const key = JSON.stringify([ref, date, row.currencyCode, row.direction]);
      let group = groups.get(key);
      if (!group) {
        group = { bank: [], ledger: [], blocked: false };
        groups.set(key, group);
      }
      const item = remaining.get(i);
      if (
        !item?.eligible ||
        item.duplicate ||
        !row.amount ||
        group[side].length >= 20
      )
        group.blocked = true;
      else group[side].push(item);
    }
  }
  const suggestions = [];
  const months = new Map<string, Map<number, number>>();
  for (const { bank, ledger, blocked } of groups.values()) {
    if (
      blocked ||
      Math.min(bank.length, ledger.length) !== 1
    )
      continue;
    const scale = Math.max(
      ...bank.concat(ledger).map((x) => x.row.amount!.scale),
    );
    const sum = (items: Item[]) =>
      items.reduce((total, { row }) => {
        const amount = row.amount!;
        return (
          total +
          BigInt(amount.coefficient.replace(/^-/, "")) *
            10n ** BigInt(scale - amount.scale)
        );
      }, 0n);
    if (!verified(bank, scale) || !verified(ledger, scale)) continue;
    const left = sum(bank), right = sum(ledger);
    const exact = left === right;
    if (exact && bank.length === ledger.length) continue;
    const first = bank[0];
    const row = first.row;
    const date = row.transactionDate?.date;
    const [year, month, day] = date?.split("-").map(Number) ?? [];
    const monthIndex = year * 12 + month - 1;
    const series = JSON.stringify([result.input.bank.rows[first.i].ref, row.currencyCode,
      row.direction, day, display(left, scale), display(right, scale), bank.length, ledger.length]);
    if (date && row.transactionDate?.calendar === "AD") {
      let seen = months.get(series);
      if (!seen) months.set(series, seen = new Map());
      seen.set(monthIndex, first.i);
    }
    suggestions.push({
      series, monthIndex,
      version: checkVersion, approval: "Unapproved", bank, ledger, exact,
      value: display(left, scale), ledgerValue: display(right, scale),
      residual: display(left > right ? left - right : right - left, scale),
      larger: exact ? "Neither" : left > right ? "Bank" : "Ledger",
      explanation: exact ? "Equal grouped totals" : "Unequal totals: check for a partial payment, fee or missing entry",
    });
  }
  // Monthly advisory v1: no tolerance, date rolling, inferred fees or automatic approval.
  return suggestions.map(({ series, monthIndex, ...check }) => {
    const previous = months.get(series)?.get(monthIndex - 1);
    if (previous === undefined) return check;
    const prior = result.input.bank.rows[previous].row;
    return { ...check, explanation: check.explanation +
      ". Monthly check v1: same reference, direction, currency, day, group size and totals as prior month (bank row " +
      prior.sourceRowNumber + ", " + prior.transactionDate!.date + ")" };
  });
}
