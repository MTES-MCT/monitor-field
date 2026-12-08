import { normalizeText } from '@utils/normalizeText'

// Short French words that carry no meaning for a search ("zone de mouillage" = "zone mouillage").
const STOP_WORDS = new Set([
  'a',
  'au',
  'aux',
  'd',
  'de',
  'des',
  'du',
  'en',
  'et',
  'l',
  'la',
  'le',
  'les',
  'sur',
  'un',
  'une'
])

/**
 * Lowercase, without accents nor macrons (rāhui → rahui), with ligatures expanded (œ → oe),
 * and with numbers split from their unit (3MN → 3 mn, 15tx → 15 tx).
 */
export function normalizeSearchText(value: string): string {
  return normalizeText(value)
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/(\d)([a-z])/g, '$1 $2')
}

/** Splits a query or a field into normalized words, dropping stop words. */
export function toSearchTerms(value: string | null | undefined): string[] {
  if (!value) {
    return []
  }

  return normalizeSearchText(value)
    .split(/[^a-z0-9]+/)
    .filter(term => term && !STOP_WORDS.has(term))
}

/**
 * Like `toSearchTerms`, plus the joined form of hyphenated words, so that a field reading
 * « inter-préfectoral » is also found by « interpréfectoral ».
 */
export function toIndexedTerms(value: string | null | undefined): string[] {
  if (!value) {
    return []
  }

  const joinedCompounds = (normalizeSearchText(value).match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) ?? []).map(compound =>
    compound.replace(/-/g, '')
  )

  return [...toSearchTerms(value), ...joinedCompounds]
}
