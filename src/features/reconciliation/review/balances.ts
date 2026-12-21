import type { NormalizedDataset } from '../normalization/engine.ts'
import { code } from '../normalization/values.ts'

// Fixed 18-place units cover the full normalized precision without rounding.
const factor = 10n ** 18n
export function balanceUnits(text: string) {
  if (!/^-?\d{1,60}(?:\.\d{1,18})?$/.test(text)) return null
  const [whole, fraction = ''] = text.replace(/^-/, '').split('.')
  const units = BigInt(whole) * factor + BigInt(fraction.padEnd(18, '0'))
  return text.startsWith('-') ? -units : units
}

export function balanceText(value: bigint) {
  const abs = value < 0n ? -value : value
  const fraction = String(abs % factor)
    .padStart(18, '0')
    .replace(/0+$/, '')
  return (
    (value < 0n ? '-' : '') +
    String(abs / factor) +
    (fraction ? '.' + fraction : '')
  )
}

export function movements(data: NormalizedDataset) {
  const groups = new Map<
    string,
    { count: number; incoming: bigint; outgoing: bigint }
  >()
  let empty = 0
  let unresolved = 0
  for (const row of data.rows) {
    if (row.rowStatus === 'empty') {
      empty++
      continue
    }
    const { currencyCode, direction, amount } = row
    const units = amount && balanceUnits(amount.canonical)
    if (
      !data.confirmed ||
      row.rowStatus !== 'ready' ||
      !currencyCode ||
      code(currencyCode) !== currencyCode ||
      units === null ||
      !amount ||
      !Number.isInteger(amount.scale) ||
      amount.scale < 0 ||
      amount.scale > 18 ||
      !/^-?\d{1,78}$/.test(amount.coefficient) ||
      units !== BigInt(amount.coefficient) * 10n ** BigInt(18 - amount.scale) ||
      (units === 0n
        ? direction !== 'zero'
        : direction !== 'inflow' && direction !== 'outflow')
    ) {
      unresolved++
      continue
    }
    const group = groups.get(currencyCode) ?? {
      count: 0,
      incoming: 0n,
      outgoing: 0n,
    }
    const magnitude = units < 0n ? -units : units
    if (direction === 'inflow') group.incoming += magnitude
    else if (direction === 'outflow') group.outgoing += magnitude
    group.count++
    groups.set(currencyCode, group)
  }
  return { groups, empty, unresolved }
}

export function compareBalances(
  opening: string,
  closing: string,
  movement: bigint,
) {
  const start = balanceUnits(opening)
  const end = balanceUnits(closing)
  if (start === null || end === null) return null
  const expected = start + movement
  return { expected, difference: end - expected }
}
