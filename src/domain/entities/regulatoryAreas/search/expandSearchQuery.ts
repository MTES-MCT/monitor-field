import type { RegulatoryAreaDataset } from '../RegulatoryAreaDataset'
import { EXCLUDED_TERMS, SEARCH_CONCEPTS, type SearchConcept } from './searchLexicon'
import { toSearchTerms } from './searchText'

/** One way of matching a part of the query: all its terms must be found. */
export type SearchAlternative = {
  terms: string[]
  /** Comes from the lexicon rather than from what was typed. */
  isSynonym: boolean
}

/** A part of the query: one of its alternatives must be found. */
export type SearchClause = SearchAlternative[]

/** A written form of a lexicon concept, and the other forms it also searches. */
type LexiconEntry = {
  /** e.g. ['coquille', 'saint', 'jacques'] */
  form: string[]
  /** e.g. [['csj'], ['coquilles', 'saint', 'jacques']] */
  synonyms: string[][]
}

function toLexiconEntries(concept: SearchConcept): LexiconEntry[] {
  const equivalents = concept.equivalents.map(toSearchTerms)
  const narrower = (concept.narrower ?? []).map(toSearchTerms)

  return equivalents.map((form, index) => ({
    form,
    synonyms: [...equivalents.filter((_, otherIndex) => otherIndex !== index), ...narrower]
  }))
}

/** Longest first, so that « coquille saint jacques » is found before « saint ». */
function byLongestFormFirst(entryA: LexiconEntry, entryB: LexiconEntry): number {
  return entryB.form.length - entryA.form.length
}

function buildLexiconEntries(dataset: RegulatoryAreaDataset): LexiconEntry[] {
  return SEARCH_CONCEPTS.filter(concept => concept.datasets.includes(dataset))
    .flatMap(toLexiconEntries)
    .filter(entry => entry.form.length > 0)
    .sort(byLongestFormFirst)
}

const LEXICON: Record<RegulatoryAreaDataset, LexiconEntry[]> = {
  env: buildLexiconEntries('env'),
  fish: buildLexiconEntries('fish')
}

function toQueryTerms(query: string | undefined, dataset: RegulatoryAreaDataset): string[] {
  const excludedTerms = EXCLUDED_TERMS[dataset]

  return toSearchTerms(query).filter(term => !excludedTerms.has(term))
}

function isFormAt(form: string[], terms: string[], position: number): boolean {
  return form.every((formTerm, index) => terms[position + index] === formTerm)
}

/**
 * Looks at the query from word number `position`, and returns the lexicon entry written there, if any.
 *
 * @example
 * // terms = ['csj', 'st', 'malo']
 * findLongestEntryAt(LEXICON.fish, terms, 0) // the « csj » entry
 * findLongestEntryAt(LEXICON.fish, terms, 1) // the « st » entry
 * findLongestEntryAt(LEXICON.fish, terms, 2) // undefined: no entry is written « malo »
 *
 * @example
 * // How an entry is tested: all its words must follow each other in the query, from `position`.
 * // terms = ['zone', 'coquille', 'saint', 'jacques'], position = 1
 * // entry ['coquille', 'saint', 'jacques'] → terms[1] coquille ✓, terms[2] saint ✓, terms[3] jacques ✓ → found
 * // entry ['saint']                        → terms[1] coquille ✗                                    → skipped
 *
 * Why « longest »: two entries can start with the same words, say « aire marine » and
 * « aire marine protegee ». Both match at that position. `entries` is sorted longest form first
 * (as `LEXICON` is), so `find` meets « aire marine protegee » first and returns it.
 */
function findLongestEntryAt(entries: LexiconEntry[], terms: string[], position: number): LexiconEntry | undefined {
  return entries.find(entry => isFormAt(entry.form, terms, position))
}

function toSynonymClause({ form, synonyms }: LexiconEntry): SearchClause {
  return [{ isSynonym: false, terms: form }, ...synonyms.map(synonym => ({ isSynonym: true, terms: synonym }))]
}

function toLiteralClause(terms: string[], position: number): SearchClause {
  return [{ isSynonym: false, terms: terms.slice(position, position + 1) }]
}

/**
 * Splits a query into clauses that must all match. A part of the query naming a lexicon concept
 * (« csj ») can also be matched by its equivalents (« coquille saint jacques ») and narrower forms.
 *
 * The query is read left to right. At each position, the longest lexicon form found there becomes
 * one clause and its terms are skipped; a term in no form becomes a clause of its own.
 *
 * @example
 * expandSearchQuery('csj st malo', 'fish')
 * // [
 * //   [csj, coquille saint jacques*, coquilles saint jacques*],  ← « csj » and its equivalents
 * //   [st, saint*],                                             ← « st » and its equivalent
 * //   [malo]                                                    ← in no form: matched as typed
 * // ]
 * // (* = isSynonym: true; each alternative is { terms, isSynonym })
 *
 * @example
 * expandSearchQuery('coquille saint jacques', 'fish')
 * // One clause, not three: [coquille saint jacques, csj*, coquilles saint jacques*]
 * // « saint » is never matched alone, because the 3-term form is found first.
 */
export function expandSearchQuery(query: string | undefined, dataset: RegulatoryAreaDataset): SearchClause[] {
  const terms = toQueryTerms(query, dataset)
  const clauses: SearchClause[] = []

  let position = 0
  while (position < terms.length) {
    const entry = findLongestEntryAt(LEXICON[dataset], terms, position)
    clauses.push(entry ? toSynonymClause(entry) : toLiteralClause(terms, position))
    position += entry ? entry.form.length : 1
  }

  return clauses
}
