const en = {
  preset: 'Regional starting point',
  manual: 'Choose settings manually',
  confirm: 'Check the source before confirming. Presets use Gregorian dates. Choose direction separately.',
  direction: 'Direction rule',
  date: 'Input date format',
  profile: 'Number profile',
  currency: 'Default currency',
}
export type Catalogue = typeof en
// Only reviewed catalogues can be shipped. Fall back to English, not a guessed translation.
const reviewed: Record<string, Catalogue> = { en }
export function messages(language = 'en'): Catalogue {
  return Object.hasOwn(reviewed, language) ? reviewed[language] : en
}
