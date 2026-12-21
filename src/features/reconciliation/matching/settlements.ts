import type { Results } from "./engine.ts";

export const settlementVersion = "whole-reference-v1";
type Item = Results["bankOnly"][number];
type Group = { bank: Item[]; ledger: Item[]; blocked: boolean };

// Advisory only: no subset search, cross-currency aggregation or review mutations.
export function settlementSuggestions(result: Results) {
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
  for (const { bank, ledger, blocked } of groups.values()) {
    if (
      blocked ||
      Math.min(bank.length, ledger.length) !== 1 ||
      bank.length === ledger.length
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
    const total = sum(bank);
    if (total === 0n || total !== sum(ledger)) continue;
    const digits = total.toString().padStart(scale + 1, "0");
    const value = scale
      ? digits.slice(0, -scale) + "." + digits.slice(-scale)
      : digits;
    suggestions.push({ bank, ledger, value });
  }
  return suggestions;
}
