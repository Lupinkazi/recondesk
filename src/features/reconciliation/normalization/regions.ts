import type { Settings } from './values.ts'

// Presets are explicit suggestions, not evidence about a statement's currency.
export const regions = {
  NP: ['Nepal', 'NPR', 'YYYY-MM-DD', 'South Asian'],
  IN: ['India', 'INR', 'DD/MM/YYYY', 'South Asian'],
  US: ['United States', 'USD', 'MM/DD/YYYY', 'International'],
  GB: ['United Kingdom', 'GBP', 'DD/MM/YYYY', 'International'],
  DE: ['Germany', 'EUR', 'DD.MM.YYYY', 'European'],
  CA: ['Canada', 'CAD', 'YYYY-MM-DD', 'International'],
  AU: ['Australia', 'AUD', 'DD/MM/YYYY', 'International'],
} as const

export function regionalSettings(region: keyof typeof regions, mapped: boolean): Partial<Settings> {
  const [, currency, format, profile] = regions[region]
  return {
    calendar: 'AD', format, profile,
    fallback: mapped ? '' : currency,
    accepted: false, convention: '',
  }
}
