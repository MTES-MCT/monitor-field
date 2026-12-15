import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { BoundingBox } from '@/types/mapTypes'
import { appModeConfigs, type AppMode } from '@config/appModes'
import { Colors } from '@constants/theme'
import { useAppContext } from '@contexts/AppContext'
import { useRegulatoryAreasContext } from '@contexts/RegulatoryAreasContext'
import { getSearchQuery, hasActiveRegulatoryAreaFilters } from '@domain/entities/regulatoryAreas/RegulatoryAreaFilters'
import { toRegulatoryAreaDataset } from '../utils/toRegulatoryAreaDataset'
import { getMatchingRegulatoryAreaIds } from '../useCases/getMatchingRegulatoryAreaIds'
import { getRegulatoryAreasInBoundingBox } from '../useCases/getRegulatoryAreasInBoundingBox'
import { getRegulatoryAreaTilesUrlTemplate } from '../useCases/getRegulatoryAreaTilesUrlTemplate'
import { logSentryError } from '@utils/sentryLogger'
import isEqual from 'lodash/isEqual'
import useMatomo from '@matomo/useMatomo'

export type RegulatoryAreasLayerIds = {
  fillLayer: string
  outlineLayer: string
  source: string
}

// One source per mode: the native source ignores a new `tiles` URL once added to the map.
function buildLayerIds(mode: AppMode): RegulatoryAreasLayerIds {
  return {
    fillLayer: `regulatory-areas-fill-${mode}`,
    outlineLayer: `regulatory-areas-outline-${mode}`,
    source: `regulatory-areas-source-${mode}`
  }
}

export const DEFAULT_AREA_COLOR = '#67A9CF'
export const OUTLINE_COLOR = '#05055eb3'

function buildFillColorExpression(): any {
  const paletteKeys = [...new Set(Object.values(appModeConfigs).flatMap(config => config.colors))]
  const cases = paletteKeys.flatMap(key => {
    const color = Colors.light[key as keyof typeof Colors.light]

    return color ? [key, color] : []
  })

  return ['match', ['coalesce', ['get', 'colorKey'], ''], ...cases, DEFAULT_AREA_COLOR]
}

export const fillColorExpression: any = buildFillColorExpression()

function buildMatchingAreasFilter(hasActiveFilter: boolean, matchingAreaIds: number[]): any {
  if (!hasActiveFilter) {
    return undefined
  }

  if (matchingAreaIds.length === 0) {
    // An active filter with no matches: hide every feature (area ids are positive).
    return ['==', ['id'], -1]
  }

  return ['match', ['id'], ...matchingAreaIds.flatMap(id => [id, true]), false]
}

export type RegulatoryAreasLayerProps = {
  filter: any
  ids: RegulatoryAreasLayerIds
  isLoading: boolean
  tilesUrlTemplate: string
}

const LIST_REFRESH_DEBOUNCE_MS = 200

export function useRegulatoryAreasLayer(): RegulatoryAreasLayerProps {
  const [matchingAreaIds, setMatchingAreaIds] = useState<number[]>([])

  const { searchBbox, setRegulatoryAreas, filters, isLoading, setIsLoading } = useRegulatoryAreasContext()
  const { config, activeModal } = useAppContext()

  const hasActiveFilter = hasActiveRegulatoryAreaFilters(filters, config.mode)
  const { trackSiteSearch } = useMatomo()
  const trackSiteSearchRef = useRef(trackSiteSearch)
  trackSiteSearchRef.current = trackSiteSearch

  const lastTrackedQueryRef = useRef<string | undefined>(undefined)

  const requestIdRef = useRef(0)
  const idRequestIdRef = useRef(0)
  const lastFetchParamsRef = useRef<{
    bbox: BoundingBox
    filters: typeof filters
    mode: typeof config.mode
  } | null>(null)

  const fetch = useCallback(async () => {
    const bbox = searchBbox
    if (!bbox) {
      lastFetchParamsRef.current = null
      setRegulatoryAreas([])
      return
    }

    // Zooming on the opened area must not replace the results: « back » returns to the list as it was
    if (activeModal === 'CLICKED_FEATURES_LIST_MODAL' || activeModal === 'REGULATORY_AREA_DETAILS_MODAL') {
      return
    }

    // Only the references may have changed.
    const previous = lastFetchParamsRef.current
    if (
      previous &&
      isEqual(previous.bbox, bbox) &&
      isEqual(previous.filters, filters) &&
      previous.mode === config.mode
    ) {
      return
    }
    lastFetchParamsRef.current = {
      bbox,
      filters,
      mode: config.mode
    }

    const requestId = ++requestIdRef.current

    try {
      if (requestIdRef.current !== requestId) {
        return
      }
      setIsLoading(true)
      const result = await getRegulatoryAreasInBoundingBox(config.mode, bbox, filters)

      if (requestIdRef.current === requestId) {
        setRegulatoryAreas(result)

        const searchQuery = getSearchQuery(filters, toRegulatoryAreaDataset(config.mode))

        if (!searchQuery) {
          // Recherche vidée : on pourra re-tracker la même requête plus tard
          lastTrackedQueryRef.current = undefined
        } else if (searchQuery !== lastTrackedQueryRef.current) {
          lastTrackedQueryRef.current = searchQuery
          trackSiteSearchRef.current({
            category: `Recherche ${config.mode}`,
            count: result.length,
            keyword: searchQuery
          })
        }
      }
    } catch (error) {
      logSentryError(error, 'Failed to load regulatory areas')
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [searchBbox, activeModal, setRegulatoryAreas, filters, config.mode, setIsLoading])

  // The list/search follow the live viewport: debounced so pan/zoom/typing don't hit SQLite every frame.
  useEffect(() => {
    const timer = setTimeout(fetch, LIST_REFRESH_DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [fetch])

  // Not tied to the viewport (the tiles already clip to it): no refetch on pan/zoom.
  useEffect(() => {
    const requestId = ++idRequestIdRef.current

    if (!hasActiveFilter) {
      setMatchingAreaIds([])
      return
    }

    const resolve = async () => {
      try {
        const ids = await getMatchingRegulatoryAreaIds(config.mode, filters)

        if (idRequestIdRef.current === requestId) {
          setMatchingAreaIds(ids)
        }
      } catch (error) {
        logSentryError(error, 'Failed to resolve visible regulatory area ids')
      }
    }

    void resolve()
  }, [hasActiveFilter, filters, config.mode])

  const ids = useMemo(() => buildLayerIds(config.mode), [config.mode])
  const tilesUrlTemplate = useMemo(() => getRegulatoryAreaTilesUrlTemplate(config.mode), [config.mode])

  const filter = useMemo(
    () => buildMatchingAreasFilter(hasActiveFilter, matchingAreaIds),
    [hasActiveFilter, matchingAreaIds]
  )

  return {
    filter,
    ids,
    isLoading,
    tilesUrlTemplate
  }
}
