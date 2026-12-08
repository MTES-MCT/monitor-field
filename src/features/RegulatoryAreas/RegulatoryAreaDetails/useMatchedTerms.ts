import { useRegulatoryAreasContext } from '@contexts/RegulatoryAreasContext'

/** The words of the opened area's texts found by the search, to highlight them: none without a search. */
export function useMatchedTerms() {
  const { selectedRegulatoryArea } = useRegulatoryAreasContext()

  return selectedRegulatoryArea?.matchedTerms
}
