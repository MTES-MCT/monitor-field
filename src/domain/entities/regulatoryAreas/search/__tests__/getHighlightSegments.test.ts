import { getHighlightSegments } from '../getHighlightSegments'

function getHighlightedWords(text: string, matchedTerms: string[]): string[] {
  return getHighlightSegments(text, matchedTerms)
    .filter(segment => segment.isHighlighted)
    .map(segment => segment.text)
}

describe('getHighlightSegments', () => {
  it('returns the whole text when nothing was found', () => {
    expect(getHighlightSegments('Zone de mouillage', undefined)).toEqual([
      { isHighlighted: false, text: 'Zone de mouillage' }
    ])
    expect(getHighlightSegments('Zone de mouillage', [])).toEqual([{ isHighlighted: false, text: 'Zone de mouillage' }])
  })

  it('keeps the whole text, split into words and separators', () => {
    expect(getHighlightSegments('Réserve de Pêche', ['peche'])).toEqual([
      { isHighlighted: false, text: 'Réserve' },
      { isHighlighted: false, text: ' ' },
      { isHighlighted: false, text: 'de' },
      { isHighlighted: false, text: ' ' },
      { isHighlighted: true, text: 'Pêche' }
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

  it('highlights a phrase only where its words follow each other', () => {
    const phrase = ['coquille saint jacques']
    expect(getHighlightedWords('ARP Coquilles Saint-Jacques - Saint-Nicolas, Saint-Malo', phrase)).toEqual([
      'Coquilles',
      'Saint-Jacques'
    ])
    expect(getHighlightedWords('Glénan – Saint-Nicolas', phrase)).toEqual([])
    expect(getHighlightedWords('Coquille Saint', phrase)).toEqual([])
  })

  it('highlights a phrase across stop words', () => {
    expect(getHighlightedWords('Titres de professionnels', ['titre professionnel'])).toEqual([
      'Titres',
      'professionnels'
    ])
  })

  it('highlights a number stuck to its unit', () => {
    expect(getHighlightedWords('Bande des 3MN', ['3', 'mn'])).toEqual(['3MN'])
  })

  it('highlights words with ligatures and macrons', () => {
    expect(getHighlightedWords('Rāhui des Œufs', ['rahui', 'oeufs'])).toEqual(['Rāhui', 'Œufs'])
  })
})
