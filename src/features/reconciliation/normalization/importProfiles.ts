import { regions } from './regions.ts'
import { code, dates, profiles } from './values.ts'
import { csvDelimiters, type CsvDelimiter } from '../import/model.ts'

export const rules = ['', 'Positive inflow', 'Positive outflow', 'Debit inflow', 'Debit outflow']
export type Profile = {
  version: 1
  name: string
  format: string
  profile: keyof typeof profiles
  currency: string
  convention: string
  delimiter: CsvDelimiter
  encoding: 'UTF-8 or BOM UTF-16'
}
export const international: Profile = {
  version: 1, name: 'International', format: 'YYYY-MM-DD', profile: 'International',
  currency: '', convention: '', delimiter: 'comma', encoding: 'UTF-8 or BOM UTF-16',
}
export const presets: Profile[] = [international, ...Object.entries(regions).map(
  ([key, [name, currency, format, profile]]): Profile => ({
    ...international, name: key === 'DE' ? 'European' : name, currency, format, profile,
    delimiter: key === 'DE' ? 'semicolon' : 'comma',
  }),
)]

export function parseProfile(raw: string): Profile {
  const p = JSON.parse(raw)
  if (p?.version !== 1 || Object.keys(p).length !== Object.keys(international).length ||
      !Object.keys(international).every(k => Object.hasOwn(p,k) && typeof p[k] === typeof international[k as keyof Profile]) ||
      !p.name.trim() || p.name.length > 64 || !dates.includes(p.format) ||
      !Object.hasOwn(profiles,p.profile) || !rules.includes(p.convention) ||
      !Object.hasOwn(csvDelimiters,p.delimiter) || p.encoding !== international.encoding ||
      (p.currency && code(p.currency) !== p.currency)) throw Error('Invalid import profile')
  return p
}

export function proposal(p: Profile, split: boolean, mapped: boolean) {
  if (p.convention && split !== p.convention.startsWith('Debit')) return
  return { calendar: 'AD', format: p.format, profile: p.profile,
    convention: p.convention, fallback: mapped ? '' : p.currency, accepted: false }
}
