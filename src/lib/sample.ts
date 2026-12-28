import medicine from '../data/sample.json'
import type { Language } from './preferences'

// This exercise accepts only the single name printed on the sample.
// No spelling correction or inference from partial matches is safe here.
export function matchesSample(input: string, language: Language = 'en') {
  const typed = input.trim().normalize('NFC').toLowerCase()
  return [medicine.generic, medicine[language].ingredient].some(
    printed => typed === printed.normalize('NFC').toLowerCase(),
  )
}

export function checkedDate(language: Language) {
  return new Intl.DateTimeFormat(language + '-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(medicine.lastChecked))
}
