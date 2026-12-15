import type { RegulatoryAreaDataset } from '@domain/entities/regulatoryAreas/RegulatoryAreaDataset'
import {
  getSearchQuery,
  matchesEnvRegulatoryAreaFilters,
  type RegulatoryAreaFilters
} from '@domain/entities/regulatoryAreas/RegulatoryAreaFilters'
import type { RegulatoryAreaSearchIndex } from '@domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex'
import type { EnvRegulatoryAreaSummaryRepository } from '@domain/repositories/EnvRegulatoryAreaSummaryRepository'
import type { FishRegulatoryAreaSummaryRepository } from '@domain/repositories/FishRegulatoryAreaSummaryRepository'

export type GetMatchingRegulatoryAreaIdsDependencies = {
  now: () => Date
  envRegulatoryAreaSummaryRepository: EnvRegulatoryAreaSummaryRepository
  fishRegulatoryAreaSummaryRepository: FishRegulatoryAreaSummaryRepository
  regulatoryAreaSearchIndex: RegulatoryAreaSearchIndex
}

async function searchIds(
  { regulatoryAreaSearchIndex }: GetMatchingRegulatoryAreaIdsDependencies,
  dataset: RegulatoryAreaDataset,
  filters: RegulatoryAreaFilters
): Promise<number[] | undefined> {
  const searchQuery = getSearchQuery(filters, dataset)
  if (!searchQuery) {
    return undefined
  }

  return (await regulatoryAreaSearchIndex.search(dataset, searchQuery)).map(({ id }) => id)
}

/** Fish areas have no filter other than the search query. */
async function getMatchingFishAreaIds(
  { fishRegulatoryAreaSummaryRepository }: GetMatchingRegulatoryAreaIdsDependencies,
  searchedIds: number[] | undefined
): Promise<number[]> {
  return searchedIds ?? (await fishRegulatoryAreaSummaryRepository.findAll()).map(area => area.id)
}

async function getMatchingEnvAreaIds(
  { envRegulatoryAreaSummaryRepository, now }: GetMatchingRegulatoryAreaIdsDependencies,
  searchedIds: number[] | undefined,
  filters: RegulatoryAreaFilters
): Promise<number[]> {
  const areas = searchedIds
    ? await envRegulatoryAreaSummaryRepository.findByIds(searchedIds)
    : await envRegulatoryAreaSummaryRepository.findAll()
  const currentDate = now()

  return areas.filter(area => matchesEnvRegulatoryAreaFilters(area, filters, currentDate)).map(area => area.id)
}

/** The ids of all the areas matching the filters, wherever they lie. */
export async function getMatchingRegulatoryAreaIds(
  dependencies: GetMatchingRegulatoryAreaIdsDependencies,
  dataset: RegulatoryAreaDataset,
  filters: RegulatoryAreaFilters
): Promise<number[]> {
  const searchedIds = await searchIds(dependencies, dataset, filters)

  return dataset === 'fish'
    ? getMatchingFishAreaIds(dependencies, searchedIds)
    : getMatchingEnvAreaIds(dependencies, searchedIds, filters)
}
