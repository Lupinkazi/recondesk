export const dates = [
  'YYYY-MM-DD',
  'DD/MM/YYYY',
  'DD-MM-YYYY',
  'DD.MM.YYYY',
  'MM/DD/YYYY',
  'MM-DD-YYYY',
  'YYYY/MM/DD',
]
export const profiles = {
  International: ['.', ','],
  European: [',', '.'],
  'South Asian': ['.', ','],
  Plain: ['.', ''],
} as const
export const currencies = Intl.supportedValuesOf('currency')
export function code(input: string) {
  const value = input.toUpperCase()
  return /^[a-z]{3}$/i.test(input) && currencies.includes(value) ? value : null
}
export const defaults = {
  calendar: '',
  format: '',
  profile: '',
  decimal: '.',
  group: ',',
  negative: 'Both',
  markers: 'Validate',
  convention: '',
  inflow: '',
  outflow: '',
  fallback: '',
  accepted: false,
}
export type Settings = typeof defaults
export type ExactDecimal = { canonical: string; coefficient: string; scale: number }
export function dateOnly(value: string | Date, s: Settings) {
  if (s.calendar === 'BS')
    throw Error('BS month lengths unverified. No conversion or cross-calendar comparison.')
  if (s.calendar !== 'AD') throw Error('Choose calendar')
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime()) || value.getUTCFullYear() < 1 || value.getUTCFullYear() > 9999)
      throw Error('Invalid Excel date')
    return value.toISOString().slice(0, 10)
  }
  if (!dates.includes(s.format)) throw Error('Choose date format; day and month may be ambiguous')
  const sep = s.format.match(/[^YMD]/)![0]
  const parts = value.split(sep)
  const keys = s.format.split(sep)
  if (parts.length !== 3 || parts.some((p, i) => p.length !== keys[i].length || !/^\d+$/.test(p)))
    throw Error('Expected ' + s.format)
  const [y, m, d] = ['YYYY', 'MM', 'DD'].map((k) => parts[keys.indexOf(k)])
  const year = +y
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  if (!year) throw Error('Invalid year')
  if (+m < 1 || +m > 12) throw Error('Invalid month')
  if (+d < 1 || +d > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+m - 1])
    throw Error('Invalid day')
  return [y, m, d].join('-')
}
const symbols: Record<string, string[]> = {
  '€': ['EUR'],
  '£': ['GBP'],
  '₹': ['INR'],
  $: [
    'USD',
    'CAD',
    'AUD',
    'NZD',
    'SGD',
    'HKD',
    'MXN',
    'TWD',
    'BSD',
    'BBD',
    'BMD',
    'BND',
    'BZD',
    'FJD',
    'GYD',
    'JMD',
    'KYD',
    'LRD',
    'NAD',
    'SBD',
    'SRD',
    'TTD',
    'XCD',
  ],
  '¥': ['JPY', 'CNY'],
}
export function decimal(
  input: string | number,
  s: Settings,
  currency: string | null,
  limits = { integer: 60, fraction: 18 },
): ExactDecimal | null {
  let raw = String(input).trim()
  if (!raw) return null
  if (raw.length > limits.integer * 2 + limits.fraction + 32) throw Error('Unsupported precision or length')
  if (!s.profile) throw Error('Choose number profile; separators may be ambiguous')
  const numeric = typeof input === 'number'
  if (numeric && (!Number.isFinite(input) || raw.replace(/[^0-9]/g, '').replace(/^0+/, '').length > 15))
    throw Error('Unsafe Excel precision. Import as text.')
  if (!Object.hasOwn(profiles, s.profile) && s.profile !== 'Custom') throw Error('Unknown number profile')
  const [point, group] = numeric
    ? profiles.Plain
    : s.profile === 'Custom'
      ? [s.decimal, s.group]
      : profiles[s.profile as keyof typeof profiles]
  if (!['.', ','].includes(point) || !['.', ',', ' ', "'", ''].includes(group))
    throw Error('Unsupported separator')
  if (group === point) throw Error('Separators must differ')
  const match = /^(\()?(-)?([€£₹$¥])?\s*(-)?([0-9][0-9., ']*?)\s*([a-zA-Z]{3})?(\))?$/.exec(raw)
  if (!match) throw Error('Invalid decimal')
  const [, open, minus, symbol, after, digits, suffix, close] = match
  if (
    !!open !== !!close ||
    (open && (minus || after)) ||
    (minus && after) ||
    (after && !symbol) ||
    (!numeric && ((open && s.negative === 'Minus') || ((minus || after) && s.negative === 'Parentheses')))
  )
    throw Error('Invalid negative format')
  if ((symbol || suffix) && s.markers === 'Reject') throw Error('Currency marker not allowed')
  if (
    (symbol && (!currency || !symbols[symbol].includes(currency))) ||
    (suffix && (!currency || code(suffix) !== currency))
  )
    throw Error('Unresolved or conflicting currency marker')
  const pieces = digits.split(point)
  const [whole, fraction = ''] = pieces
  if (pieces.length > 2 || (pieces.length === 2 && !/^\d+$/.test(fraction))) throw Error('Invalid fraction')
  const groups = group ? whole.split(group) : [whole]
  const asian = s.profile === 'South Asian'
  if (
    groups.some(
      (g, i) =>
        !/^\d+$/.test(g) ||
        (groups.length > 1 &&
          (i === 0 ? g.length > (asian ? 2 : 3) : g.length !== (asian && i < groups.length - 1 ? 2 : 3))),
    )
  )
    throw Error('Invalid grouping')
  raw = groups.join('')
  if (raw.length > limits.integer || fraction.length > limits.fraction) throw Error('Unsupported precision')
  const integer = raw.replace(/^0+(?=\d)/, '')
  const magnitude = (integer + fraction).replace(/^0+(?=\d)/, '')
  const sign = (open || minus || after) && magnitude !== '0' ? '-' : ''
  return {
    canonical: sign + integer + (fraction ? '.' + fraction : ''),
    coefficient: sign + magnitude,
    scale: fraction.length,
  }
}
