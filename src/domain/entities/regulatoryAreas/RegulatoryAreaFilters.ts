import dayjs from 'dayjs'
import { normalizeText } from '@/utils/normalizeText'
import type { EnvRegulatoryAreaSummary } from './RegulatoryAreaSummary'
import type { AppMode } from '@config/appModes'
import type { RegulatoryAreaDataset } from './RegulatoryAreaDataset'
import { parseEnvThemes } from './envThemes'

const RECENTLY_ADDED_OR_MODIFIED_IN_DAYS = 30

type ThemesFilters = {
  name: string
  subThemes: string[]
}
export type RegulatoryAreaFilters = {
  /** Each dataset keeps its own query, so that switching mode keeps both searches. */
  searchQuery: Record<RegulatoryAreaDataset, string | undefined>
  recentlyAddedOrModified: boolean
  themes: ThemesFilters[]
}

export function hasActiveRegulatoryAreaFilters(filters: RegulatoryAreaFilters, mode: AppMode): boolean {
  if (mode === 'MONITORFISH') {
    return !!getSearchQuery(filters, 'fish')
  }

  return !!getSearchQuery(filters, 'env') || filters.recentlyAddedOrModified || filters.themes.length > 0
}

export function getSearchQuery(filters: RegulatoryAreaFilters, dataset: RegulatoryAreaDataset): string | undefined {
  return filters.searchQuery[dataset]?.trim() || undefined
}

/** The filters with the query of the given dataset replaced: a blank query removes it. */
export function withSearchQuery(
  filters: RegulatoryAreaFilters,
  dataset: RegulatoryAreaDataset,
  searchQuery: string | undefined
): RegulatoryAreaFilters {
  return { ...filters, searchQuery: { ...filters.searchQuery, [dataset]: searchQuery?.trim() || undefined } }
}

function matchesThemesAndSubThemes(area: EnvRegulatoryAreaSummary, themesFilter: ThemesFilters[]): boolean {
  if (themesFilter.length === 0) {
    return true
  }

  const areaSubThemes = new Set(Object.values(parseEnvThemes(area.themes)).flat().map(normalizeText))

  return themesFilter.some(theme => theme.subThemes.some(subTheme => areaSubThemes.has(normalizeText(subTheme))))
}

/** The Env filters other than the search query, which is run by the search index. */
export function matchesEnvRegulatoryAreaFilters(
  area: EnvRegulatoryAreaSummary,
  filters: RegulatoryAreaFilters,
  now: Date
): boolean {
  if (!matchesThemesAndSubThemes(area, filters.themes)) {
    return false
  }

  if (!filters.recentlyAddedOrModified) {
    return true
  }

  return dayjs(area.edition).isAfter(dayjs(now).subtract(RECENTLY_ADDED_OR_MODIFIED_IN_DAYS, 'day'))
}
