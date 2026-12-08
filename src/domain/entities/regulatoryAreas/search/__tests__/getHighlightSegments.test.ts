import { getHighlightSegments } from '../getHighlightSegments'

function getHighlightedWords(text: string, matchedTerms: string[]): string[] {
  return getHighlightSegments(text, matchedTerms)
    .filter(segment => segment.highlighted)
    .map(segment => segment.text)
}

describe('getHighlightSegments', () => {
  it('returns the whole text when nothing was found', () => {
    expect(getHighlightSegments('Zone de mouillage', undefined)).toEqual([
      { highlighted: false, text: 'Zone de mouillage' }
    ])
    expect(getHighlightSegments('Zone de mouillage', [])).toEqual([{ highlighted: false, text: 'Zone de mouillage' }])
  })

  it('keeps the whole text, split into words and separators', () => {
    expect(getHighlightSegments('Réserve de Pêche', ['peche'])).toEqual([
      { highlighted: false, text: 'Réserve' },
      { highlighted: false, text: ' ' },
      { highlighted: false, text: 'de' },
      { highlighted: false, text: ' ' },
      { highlighted: true, text: 'Pêche' }
    ])
  })

  it('highlights every occurrence of the found words, ignoring case and accents', () => {
    expect(getHighlightedWords('Mer et mer, Pêche', ['mer', 'peche'])).toEqual(['Mer', 'mer', 'Pêche'])
  })

  it('highlights a compound when one of its words, or its joined form, was found', () => {
    expect(getHighlightedWords('Coquille Saint-Jacques', ['coquille', 'saint', 'jacques'])).toEqual([
      'Coquille',
      'Saint-Jacques'
    ])
    expect(getHighlightedWords('Arrêté inter-préfectoral', ['interprefectoral'])).toEqual(['inter-préfectoral'])
  })

  it('highlights a number stuck to its unit', () => {
    expect(getHighlightedWords('Bande des 3MN', ['3', 'mn'])).toEqual(['3MN'])
  })

  it('highlights words with ligatures and macrons', () => {
    expect(getHighlightedWords('Rāhui des Œufs', ['rahui', 'oeufs'])).toEqual(['Rāhui', 'Œufs'])
  })
})
