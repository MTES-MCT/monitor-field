import type { RegulatoryAreaDataset } from '@domain/entities/regulatoryAreas/RegulatoryAreaDataset'
import {
  expandSearchQuery,
  type SearchAlternative,
  type SearchClause
} from '@domain/entities/regulatoryAreas/search/expandSearchQuery'
import type {
  RegulatoryAreaSearchHit,
  RegulatoryAreaSearchIndex
} from '@domain/entities/regulatoryAreas/search/RegulatoryAreaSearchIndex'
import { EXACT_TERMS, EXCLUDED_TERMS } from '@domain/entities/regulatoryAreas/search/searchLexicon'
import { toIndexedTerms, toSearchTerms } from '@domain/entities/regulatoryAreas/search/searchText'
import {
  SEARCH_FIELD_WEIGHTS,
  toEnvSearchDocument,
  toFishSearchDocument,
  type SearchDocument
} from '@domain/entities/regulatoryAreas/search/toSearchDocument'
import type { EnvRegulatoryAreaSummaryRepository } from '@domain/repositories/EnvRegulatoryAreaSummaryRepository'
import type { FishRegulatoryAreaSummaryRepository } from '@domain/repositories/FishRegulatoryAreaSummaryRepository'
import MiniSearch, { type Query, type SearchOptions, type SearchResult } from 'minisearch'

type Index = MiniSearch<SearchDocument>

/** Score factors of a match, relative to the typed word found as is. */
const SYNONYM_MATCH_WEIGHT = 0.7
const PREFIX_MATCH_WEIGHT = 0.6
const TYPO_MATCH_WEIGHT = 0.3

/** Typo tolerance (1 letter) only from this length: below, too many words are 1 letter apart. */
const MIN_TYPO_TERM_LENGTH = 6
const MIN_PREFIX_TERM_LENGTH = 3

function allowsPrefixMatch(term: string): boolean {
  return term.length >= MIN_PREFIX_TERM_LENGTH && !(EXACT_TERMS.has(term) && term.length <= 3)
}

function allowsTypo(term: string): boolean {
  return term.length >= MIN_TYPO_TERM_LENGTH && !EXACT_TERMS.has(term)
}

const SEARCH_OPTIONS: SearchOptions = {
  fuzzy: term => (allowsTypo(term) ? 1 : false),
  prefix: allowsPrefixMatch,
  // The query terms come out of `expandSearchQuery` already normalized and filtered
  processTerm: term => term,
  tokenize: toSearchTerms,
  weights: { fuzzy: TYPO_MATCH_WEIGHT, prefix: PREFIX_MATCH_WEIGHT }
}

function createIndex(dataset: RegulatoryAreaDataset, documents: SearchDocument[]): Index {
  const fieldWeights = SEARCH_FIELD_WEIGHTS[dataset]
  const excludedTerms = EXCLUDED_TERMS[dataset]
  const index: Index = new MiniSearch<SearchDocument>({
    fields: Object.keys(fieldWeights),
    processTerm: term => (excludedTerms.has(term) ? null : term),
    searchOptions: { ...SEARCH_OPTIONS, boost: fieldWeights },
    tokenize: toIndexedTerms
  })
  index.addAll(documents)

  return index
}

function toAlternativeQuery({ isSynonym, terms }: SearchAlternative): Query {
  const weight = isSynonym ? SYNONYM_MATCH_WEIGHT : 1

  return { boostTerm: () => weight, combineWith: 'AND', queries: terms }
}

function toClauseQuery(alternatives: SearchClause): Query {
  return { combineWith: 'OR', queries: alternatives.map(toAlternativeQuery) }
}

/**
 * Translates the expanded query into a MiniSearch query tree, of the same shape as the clauses.
 * For « csj zone »:
 *
 *   AND  every clause must match
 *    ├ OR  one of its alternatives
 *    │  ├ AND  csj
 *    │  ├ AND  coquille + saint + jacques    (synonym: score × 0.7)
 *    │  └ AND  coquilles + saint + jacques   (synonym: score × 0.7)
 *    └ OR
 *       └ AND  zone
 */
function toMiniSearchQuery(clauses: SearchClause[]): Query {
  return { combineWith: 'AND', queries: clauses.map(toClauseQuery) }
}

/**
 * The found words to highlight. The words found for a multi-word alternative are replaced by the whole
 * phrase: « csj » gives « coquille saint jacques », not « saint », also found in « Saint-Nicolas ».
 */
function toMatchedTerms(foundTerms: string[], clauses: SearchClause[]): string[] {
  const alternatives = clauses.flat().map(({ terms }) => terms)
  const phrases = alternatives.filter(terms => terms.length > 1)
  const phraseWords = phrases.flat()
  const singleWords = alternatives.filter(terms => terms.length === 1).flat()

  const isFoundByOneOf = (foundTerm: string, words: string[]) => words.some(word => foundTerm.startsWith(word))
  const foundWords = foundTerms.filter(term => !isFoundByOneOf(term, phraseWords) || isFoundByOneOf(term, singleWords))
  const foundPhrases = phrases
    .filter(words => words.every(word => foundTerms.some(term => term.startsWith(word))))
    .map(words => words.join(' '))

  return [...foundWords, ...foundPhrases]
}

function toSearchHit({ id, score, terms }: SearchResult, clauses: SearchClause[]): RegulatoryAreaSearchHit {
  return { id: Number(id), matchedTerms: toMatchedTerms(terms, clauses), score }
}

export function createMiniSearchRegulatoryAreaSearchIndex({
  envRegulatoryAreaSummaryRepository,
  fishRegulatoryAreaSummaryRepository
}: {
  envRegulatoryAreaSummaryRepository: EnvRegulatoryAreaSummaryRepository
  fishRegulatoryAreaSummaryRepository: FishRegulatoryAreaSummaryRepository
}): RegulatoryAreaSearchIndex {
  const loadDocuments: Record<RegulatoryAreaDataset, () => Promise<SearchDocument[]>> = {
    env: async () => (await envRegulatoryAreaSummaryRepository.findAll()).map(toEnvSearchDocument),
    fish: async () => (await fishRegulatoryAreaSummaryRepository.findAll()).map(toFishSearchDocument)
  }

  /** Built on the first search of a dataset, then reused until the dataset changes. */
  const indexByDataset = new Map<RegulatoryAreaDataset, Promise<Index>>()

  async function buildIndex(dataset: RegulatoryAreaDataset): Promise<Index> {
    return createIndex(dataset, await loadDocuments[dataset]())
  }

  function getOrBuildIndex(dataset: RegulatoryAreaDataset): Promise<Index> {
    const builtIndex = indexByDataset.get(dataset)
    if (builtIndex) {
      return builtIndex
    }

    const index = buildIndex(dataset)
    indexByDataset.set(dataset, index)
    // A failed build is forgotten, to be retried on the next search
    index.catch(() => indexByDataset.delete(dataset))

    return index
  }

  return {
    invalidate: datasets => {
      for (const dataset of datasets) {
        indexByDataset.delete(dataset)
      }
    },

    search: async (dataset, query) => {
      const clauses = expandSearchQuery(query, dataset)
      if (clauses.length === 0) {
        return []
      }

      const index = await getOrBuildIndex(dataset)

      return index.search(toMiniSearchQuery(clauses)).map(result => toSearchHit(result, clauses))
    }
  }
}
