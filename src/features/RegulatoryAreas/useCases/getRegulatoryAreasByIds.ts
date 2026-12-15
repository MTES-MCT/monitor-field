import type { AppMode } from '@config/appModes'
import type { FoundRegulatoryArea } from '@domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex'
import { getRegulatoryAreasByIds as runGetRegulatoryAreasByIds } from '@domain/useCases/regulatoryAreas/getRegulatoryAreasByIds'
import { getRegulatoryAreasDependencies } from '@infrastructure/di/regulatoryAreas'
import { toRegulatoryAreaDataset } from '../utils/toRegulatoryAreaDataset'

export async function getRegulatoryAreasByIds(
  mode: AppMode,
  ids: number[],
  searchQuery?: string
): Promise<FoundRegulatoryArea[]> {
  const dependencies = await getRegulatoryAreasDependencies()

  return runGetRegulatoryAreasByIds(dependencies, toRegulatoryAreaDataset(mode), ids, searchQuery)
}
