import { toIndexedTerms, toSearchTerms } from './searchText'

export type HighlightSegment = {
  isHighlighted: boolean
  text: string
}

/** A word of the text, hyphenated compounds included (« Saint-Jacques »), accents included. */
const WORD = /([0-9A-Za-zÀ-ɏ]+(?:-[0-9A-Za-zÀ-ɏ]+)*)/

function isPhrase(matchedTerm: string): boolean {
  return matchedTerm.includes(' ')
}

/**
 * The indexes of the parts where a phrase is written: its words must follow each other (stop words
 * aside), each found by its start, so that « titre professionnel » is found in « titres professionnels ».
 */
function getPhrasePartIndexes(parts: string[], phrases: string[]): Set<number> {
  const words = parts.flatMap((part, partIndex) => toSearchTerms(part).map(term => ({ partIndex, term })))
  const partIndexes = new Set<number>()

  for (const phrase of phrases) {
    const phraseTerms = phrase.split(' ')

    words.forEach((_, position) => {
      const candidates = words.slice(position, position + phraseTerms.length)
      if (phraseTerms.every((phraseTerm, index) => candidates[index]?.term.startsWith(phraseTerm))) {
        candidates.forEach(({ partIndex }) => partIndexes.add(partIndex))
      }
    })
  }

  return partIndexes
}

/**
 * Splits `text` into words and separators, flagging the words the search found. `matchedTerms` come
 * from the search itself, so a word found by its start, a typo or a synonym is highlighted alike.
 * A phrase (« coquille saint jacques ») is only highlighted as a whole: not the « Saint » of « Saint-Nicolas ».
 */
export function getHighlightSegments(text: string, matchedTerms: string[] | undefined): HighlightSegment[] {
  if (!matchedTerms?.length) {
    return [{ isHighlighted: false, text }]
  }

  const uniqueTerms = [...new Set(matchedTerms)]
  const matchedWords = new Set(uniqueTerms.filter(term => !isPhrase(term)))
  const parts = text.split(WORD).filter(Boolean)
  const phrasePartIndexes = getPhrasePartIndexes(parts, uniqueTerms.filter(isPhrase))

  return parts.map((part, index) => ({
    isHighlighted: phrasePartIndexes.has(index) || toIndexedTerms(part).some(term => matchedWords.has(term)),
    text: part
  }))
}
