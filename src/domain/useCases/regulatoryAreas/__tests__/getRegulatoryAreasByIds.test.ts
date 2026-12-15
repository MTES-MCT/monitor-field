import { createMiniSearchRegulatoryAreaSearchIndex } from '@infrastructure/search/MiniSearchRegulatoryAreaSearchIndex'
import { getRegulatoryAreasByIds } from '../getRegulatoryAreasByIds'
import {
  buildEnvAreaSummary,
  buildFishAreaSummary,
  createInMemoryEnvSummaryRepository,
  createInMemoryFishSummaryRepository
} from './fakes'

const repositories = {
  envRegulatoryAreaSummaryRepository: createInMemoryEnvSummaryRepository([buildEnvAreaSummary(1)]),
  fishRegulatoryAreaSummaryRepository: createInMemoryFishSummaryRepository([
    buildFishAreaSummary(1),
    buildFishAreaSummary(2),
    buildFishAreaSummary(3, { zone: 'Banc de Maërl' })
  ])
}

const dependencies = {
  ...repositories,
  regulatoryAreaSearchIndex: createMiniSearchRegulatoryAreaSearchIndex(repositories)
}

describe('getRegulatoryAreasByIds', () => {
  it('returns the areas in the order the ids were given, once each', async () => {
    const areas = await getRegulatoryAreasByIds(dependencies, 'fish', [3, 1, 3])

    expect(areas.map(area => area.id)).toEqual([3, 1])
  })

  it('skips unknown ids', async () => {
    const areas = await getRegulatoryAreasByIds(dependencies, 'env', [1, 2])

    expect(areas.map(area => area.id)).toEqual([1])
  })

  it('adds the words found by the search query, keeping every area and the order', async () => {
    const areas = await getRegulatoryAreasByIds(dependencies, 'fish', [1, 3], 'maerl')

    expect(areas.map(area => [area.id, area.matchedTerms])).toEqual([
      [1, undefined],
      [3, ['maerl']]
    ])
  })

  it('has no found words without a search query', async () => {
    const [area] = await getRegulatoryAreasByIds(dependencies, 'fish', [3])

    expect(area).not.toHaveProperty('matchedTerms')
  })

  it('returns nothing for no ids', async () => {
    expect(await getRegulatoryAreasByIds(dependencies, 'fish', [])).toEqual([])
  })
})
