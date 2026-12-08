import { expandSearchQuery } from '../expandSearchQuery'

const typed = (terms: string[]) => ({ isSynonym: false, terms })
const synonym = (terms: string[]) => ({ isSynonym: true, terms })

describe('expandSearchQuery', () => {
  it('has a clause per typed word, without stop words', () => {
    expect(expandSearchQuery('Zone de mouillage', 'env')).toEqual([[typed(['zone'])], [typed(['mouillage'])]])
  })

  it('has no clause for a blank query', () => {
    expect(expandSearchQuery('  ', 'env')).toEqual([])
    expect(expandSearchQuery(undefined, 'env')).toEqual([])
  })

  it('also searches the equivalents of a lexicon concept', () => {
    expect(expandSearchQuery('csj zone', 'fish')).toEqual([
      [typed(['csj']), synonym(['coquille', 'saint', 'jacques']), synonym(['coquilles', 'saint', 'jacques'])],
      [typed(['zone'])]
    ])
  })

  it('reads the longest form of the lexicon, not one of its words', () => {
    expect(expandSearchQuery('coquille saint jacques', 'fish')).toEqual([
      [typed(['coquille', 'saint', 'jacques']), synonym(['csj']), synonym(['coquilles', 'saint', 'jacques'])]
    ])
  })

  it('searches the narrower forms of a concept, never the reverse', () => {
    expect(expandSearchQuery('survol', 'env')[0]).toContainEqual(synonym(['drone']))
    expect(expandSearchQuery('drone', 'env')).toEqual([[typed(['drone'])]])
  })

  it('only uses the lexicon of the dataset', () => {
    expect(expandSearchQuery('amp', 'env')).toEqual([[typed(['amp'])]])
    expect(expandSearchQuery('amp', 'fish')[0]).toContainEqual(synonym(['aire', 'marine', 'protegee']))
  })

  it('drops the excluded words of the dataset', () => {
    expect(expandSearchQuery('pap zone', 'env')).toEqual([[typed(['zone'])]])
  })
})
