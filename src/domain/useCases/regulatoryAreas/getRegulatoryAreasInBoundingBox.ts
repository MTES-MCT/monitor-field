import type { RegulatoryAreaDataset } from '@domain/entities/regulatoryAreas/RegulatoryAreaDataset'
import {
  getSearchQuery,
  matchesEnvRegulatoryAreaFilters,
  type RegulatoryAreaFilters
} from '@domain/entities/regulatoryAreas/RegulatoryAreaFilters'
import { type RegulatoryAreaSummary } from '@domain/entities/regulatoryAreas/RegulatoryAreaSummary'
import type {
  FoundRegulatoryArea,
  RegulatoryAreaSearchHit,
  RegulatoryAreaSearchIndex
} from '@domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex'
import type { EnvRegulatoryAreaSummaryRepository } from '@domain/repositories/EnvRegulatoryAreaSummaryRepository'
import type { FishRegulatoryAreaSummaryRepository } from '@domain/repositories/FishRegulatoryAreaSummaryRepository'
import type { BoundingBox } from '@/types/mapTypes'

export type GetRegulatoryAreasInBoundingBoxDependencies = {
  now: () => Date
  envRegulatoryAreaSummaryRepository: EnvRegulatoryAreaSummaryRepository
  fishRegulatoryAreaSummaryRepository: FishRegulatoryAreaSummaryRepository
  regulatoryAreaSearchIndex: RegulatoryAreaSearchIndex
}

async function findAreasMatchingOtherFilters(
  {
    now,
    envRegulatoryAreaSummaryRepository,
    fishRegulatoryAreaSummaryRepository
  }: GetRegulatoryAreasInBoundingBoxDependencies,
  dataset: RegulatoryAreaDataset,
  boundingBox: BoundingBox,
  filters: RegulatoryAreaFilters
): Promise<RegulatoryAreaSummary[]> {
  if (dataset === 'fish') {
    return fishRegulatoryAreaSummaryRepository.findOverlapping(boundingBox)
  }

  const areas = await envRegulatoryAreaSummaryRepository.findOverlapping(boundingBox)
  const currentDate = now()

  return areas.filter(area => matchesEnvRegulatoryAreaFilters(area, filters, currentDate))
}

/** In the order of the hits: best first. */
function keepSearchHits(areas: RegulatoryAreaSummary[], hits: RegulatoryAreaSearchHit[]): FoundRegulatoryArea[] {
  const areaById = new Map(areas.map(area => [area.id, area]))

  return hits.flatMap(({ id, matchedTerms }) => {
    const area = areaById.get(id)

    return area ? [{ ...area, matchedTerms }] : []
  })
}

/** The areas in the bounding box matching the filters: best search matches first when searching. */
export async function getRegulatoryAreasInBoundingBox(
  dependencies: GetRegulatoryAreasInBoundingBoxDependencies,
  dataset: RegulatoryAreaDataset,
  boundingBox: BoundingBox,
  filters: RegulatoryAreaFilters
): Promise<FoundRegulatoryArea[]> {
  const searchQuery = getSearchQuery(filters, dataset)
  const [areas, hits] = await Promise.all([
    findAreasMatchingOtherFilters(dependencies, dataset, boundingBox, filters),
    searchQuery ? dependencies.regulatoryAreaSearchIndex.search(dataset, searchQuery) : undefined
  ])

  return hits ? keepSearchHits(areas, hits) : areas
}
