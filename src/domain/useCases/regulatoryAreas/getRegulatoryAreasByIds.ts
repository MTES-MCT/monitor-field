import type { RegulatoryAreaDataset } from '@domain/entities/regulatoryAreas/RegulatoryAreaDataset'
import type { RegulatoryAreaSummary } from '@domain/entities/regulatoryAreas/RegulatoryAreaSummary'
import type {
  FoundRegulatoryArea,
  RegulatoryAreaSearchIndex
} from '@domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex'
import type { EnvRegulatoryAreaSummaryRepository } from '@domain/repositories/EnvRegulatoryAreaSummaryRepository'
import type { FishRegulatoryAreaSummaryRepository } from '@domain/repositories/FishRegulatoryAreaSummaryRepository'

export type GetRegulatoryAreasByIdsDependencies = {
  envRegulatoryAreaSummaryRepository: EnvRegulatoryAreaSummaryRepository
  fishRegulatoryAreaSummaryRepository: FishRegulatoryAreaSummaryRepository
  regulatoryAreaSearchIndex: RegulatoryAreaSearchIndex
}

/**
 * Keeps the order of `ids`: the first tapped area is the topmost one. `searchQuery` filters nothing:
 * it only adds the words it finds in each area, to highlight them.
 */
export async function getRegulatoryAreasByIds(
  {
    envRegulatoryAreaSummaryRepository,
    fishRegulatoryAreaSummaryRepository,
    regulatoryAreaSearchIndex
  }: GetRegulatoryAreasByIdsDependencies,
  dataset: RegulatoryAreaDataset,
  ids: number[],
  searchQuery?: string
): Promise<FoundRegulatoryArea[]> {
  const uniqueIds = [...new Set(ids)]

  if (uniqueIds.length === 0) {
    return []
  }

  const areas: RegulatoryAreaSummary[] =
    dataset === 'fish'
      ? await fishRegulatoryAreaSummaryRepository.findByIds(uniqueIds)
      : await envRegulatoryAreaSummaryRepository.findByIds(uniqueIds)

  const areasById = new Map(areas.map(area => [area.id, area]))
  const hits = searchQuery ? await regulatoryAreaSearchIndex.search(dataset, searchQuery) : []
  const matchedTermsById = new Map(hits.map(({ id, matchedTerms }) => [id, matchedTerms]))

  return uniqueIds.flatMap(id => {
    const area = areasById.get(id)
    const matchedTerms = matchedTermsById.get(id)
    if (!area) {
      return []
    }

    return [matchedTerms ? { ...area, matchedTerms } : area]
  })
}
