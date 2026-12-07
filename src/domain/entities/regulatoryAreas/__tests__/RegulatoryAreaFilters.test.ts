import { getSearchQuery, withSearchQuery, type RegulatoryAreaFilters } from '../RegulatoryAreaFilters'

const FILTERS: RegulatoryAreaFilters = {
  recentlyAddedOrModified: false,
  searchQuery: { env: ' zmel ', fish: 'csj' },
  themes: []
}

describe('getSearchQuery', () => {
  it('returns the trimmed query of the dataset', () => {
    expect(getSearchQuery(FILTERS, 'env')).toBe('zmel')
    expect(getSearchQuery(FILTERS, 'fish')).toBe('csj')
  })

  it('returns undefined for a blank query', () => {
    expect(getSearchQuery(withSearchQuery(FILTERS, 'env', '  '), 'env')).toBeUndefined()
    expect(getSearchQuery(withSearchQuery(FILTERS, 'fish', undefined), 'fish')).toBeUndefined()
  })
})

describe('withSearchQuery', () => {
  it('replaces the query of the dataset only, trimmed', () => {
    expect(withSearchQuery(FILTERS, 'fish', ' amp ').searchQuery).toEqual({ env: ' zmel ', fish: 'amp' })
  })

  it('removes a blank query', () => {
    expect(withSearchQuery(FILTERS, 'env', '   ').searchQuery).toEqual({ env: undefined, fish: 'csj' })
  })
})
