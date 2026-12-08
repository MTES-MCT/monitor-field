import type {
  EnvRegulatoryAreaSummary,
  FishRegulatoryAreaSummary
} from '@domain/entities/regulatoryAreas/RegulatoryAreaSummary'
import { createMiniSearchRegulatoryAreaSearchIndex } from '@infrastructure/search/MiniSearchRegulatoryAreaSearchIndex'
import { getMatchingRegulatoryAreaIds } from '../getMatchingRegulatoryAreaIds'
import {
  buildEnvAreaSummary,
  buildFishAreaSummary,
  createInMemoryEnvSummaryRepository,
  createInMemoryFishSummaryRepository
} from './fakes'

const NOW = new Date('2026-09-16T10:00:00Z')
const NO_FILTERS = {
  recentlyAddedOrModified: false,
  searchQuery: { env: undefined, fish: undefined },
  themes: []
}

function setup({ env = [], fish = [] }: { env?: EnvRegulatoryAreaSummary[]; fish?: FishRegulatoryAreaSummary[] }) {
  const envRegulatoryAreaSummaryRepository = createInMemoryEnvSummaryRepository(env)
  const fishRegulatoryAreaSummaryRepository = createInMemoryFishSummaryRepository(fish)

  return {
    envRegulatoryAreaSummaryRepository,
    fishRegulatoryAreaSummaryRepository,
    now: () => NOW,
    regulatoryAreaSearchIndex: createMiniSearchRegulatoryAreaSearchIndex({
      envRegulatoryAreaSummaryRepository,
      fishRegulatoryAreaSummaryRepository
    })
  }
}

describe('getMatchingRegulatoryAreaIds', () => {
  it('matches areas wherever they lie, not only in the viewport', async () => {
    const dependencies = setup({
      fish: [
        buildFishAreaSummary(1, { bbox: { maxLat: 44, maxLon: 8, minLat: 43, minLon: 7 }, zone: 'Corse' }),
        buildFishAreaSummary(2, { zone: 'Iroise' })
      ]
    })

    const ids = await getMatchingRegulatoryAreaIds(dependencies, 'fish', {
      ...NO_FILTERS,
      searchQuery: { env: undefined, fish: 'corse' }
    })

    expect(ids).toEqual([1])
  })

  it('applies the env-only "recently added or modified" filter', async () => {
    const dependencies = setup({
      env: [buildEnvAreaSummary(1, { edition: '2026-09-10' }), buildEnvAreaSummary(2, { edition: null })]
    })

    const ids = await getMatchingRegulatoryAreaIds(dependencies, 'env', {
      ...NO_FILTERS,
      recentlyAddedOrModified: true
    })

    expect(ids).toEqual([1])
  })

  it('combines the env search query with the other filters', async () => {
    const dependencies = setup({
      env: [
        buildEnvAreaSummary(1, { edition: '2026-09-10', polyName: 'ZMEL de Couleau' }),
        buildEnvAreaSummary(2, { edition: null, polyName: 'ZMEL du Vincin' }),
        buildEnvAreaSummary(3, { edition: '2026-09-10', polyName: 'Cantonnement' })
      ]
    })

    const ids = await getMatchingRegulatoryAreaIds(dependencies, 'env', {
      ...NO_FILTERS,
      recentlyAddedOrModified: true,
      searchQuery: { env: 'zmel', fish: undefined }
    })

    expect(ids).toEqual([1])
  })
})
