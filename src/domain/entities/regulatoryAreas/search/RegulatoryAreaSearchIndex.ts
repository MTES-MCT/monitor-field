import type { RegulatoryAreaDataset } from '../RegulatoryAreaDataset'
import type { RegulatoryAreaSummary } from '../RegulatoryAreaSummary'

export type RegulatoryAreaSearchHit = {
  id: number
  score: number
  /** The words of the area's texts that the search found, as indexed (« mouillage » for « mouil »). */
  matchedTerms: string[]
}

/** An area, and the words of its texts found by the search: none when there is no search query. */
export type FoundRegulatoryArea = RegulatoryAreaSummary & { matchedTerms?: string[] }

export type RegulatoryAreaSearchIndex = {
  /** The areas matching every word of the query, best first. */
  search: (dataset: RegulatoryAreaDataset, query: string) => Promise<RegulatoryAreaSearchHit[]>
  /** To call once the stored areas of these datasets changed. */
  invalidate: (datasets: RegulatoryAreaDataset[]) => void
}
