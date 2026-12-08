import { toIndexedTerms } from './searchText'

export type HighlightSegment = {
  highlighted: boolean
  text: string
}

/** A word of the text, hyphenated compounds included (« Saint-Jacques »), accents included. */
const WORD = /([0-9A-Za-zÀ-ɏ]+(?:-[0-9A-Za-zÀ-ɏ]+)*)/

/**
 * Splits `text` into words and separators, flagging the words the search found. `matchedTerms` come
 * from the search itself, so a word found by its start, a typo or a synonym is highlighted alike.
 */
export function getHighlightSegments(text: string, matchedTerms: string[] | undefined): HighlightSegment[] {
  if (!matchedTerms?.length) {
    return [{ highlighted: false, text }]
  }

  const matched = new Set(matchedTerms)

  return text
    .split(WORD)
    .filter(Boolean)
    .map(part => ({ highlighted: toIndexedTerms(part).some(term => matched.has(term)), text: part }))
}
