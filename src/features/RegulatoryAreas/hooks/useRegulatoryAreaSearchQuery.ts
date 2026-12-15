import { useAppContext } from '@contexts/AppContext'
import { useRegulatoryAreasContext } from '@contexts/RegulatoryAreasContext'
import { getSearchQuery, withSearchQuery } from '@domain/entities/regulatoryAreas/RegulatoryAreaFilters'
import { useCallback } from 'react'
import { toRegulatoryAreaDataset } from '../utils/toRegulatoryAreaDataset'

/** The search query of the current mode (trimmed, `undefined` when blank) and its setter. */
export function useRegulatoryAreaSearchQuery() {
  const { config } = useAppContext()
  const { filters, setFilters } = useRegulatoryAreasContext()
  const dataset = toRegulatoryAreaDataset(config.mode)

  const setSearchQuery = useCallback(
    (searchQuery: string | undefined) =>
      setFilters(currentFilters => withSearchQuery(currentFilters, dataset, searchQuery)),
    [dataset, setFilters]
  )

  return { dataset, searchQuery: getSearchQuery(filters, dataset), setSearchQuery }
}
