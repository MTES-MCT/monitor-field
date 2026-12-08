import type { RegulatoryAreaDataset } from '../RegulatoryAreaDataset'

/**
 * Domain vocabulary used by the regulatory area search.
 *
 * Source: the « Env - Dictionnaire » corpus analysis of both datasets (Env: 1 318 regulations,
 * Fish: the Géoplateforme layer). Only the concepts flagged « MVP » are expanded for now.
 */
export type SearchConcept = {
  /** Equivalent forms: a query containing any of them also searches the others. */
  equivalents: string[]
  /** More specific forms, searched when the query has an equivalent, but never the reverse. */
  narrower?: string[]
  datasets: RegulatoryAreaDataset[]
}

export const SEARCH_CONCEPTS: SearchConcept[] = [
  {
    datasets: ['env', 'fish'],
    equivalents: ['csj', 'coquille saint jacques', 'coquilles saint jacques']
  },
  {
    // « tonnes » is a mass, never a tonnage: it is not an equivalent.
    datasets: ['env', 'fish'],
    equivalents: ['tx', 'tonneaux']
  },
  {
    datasets: ['env', 'fish'],
    equivalents: ['st', 'saint']
  },
  {
    datasets: ['env', 'fish'],
    equivalents: ['ste', 'sainte']
  },
  {
    datasets: ['env'],
    equivalents: ['pro', 'peche professionnelle', 'titre professionnel']
  },
  {
    datasets: ['env'],
    equivalents: ['survol', 'survoler'],
    narrower: [
      'aeronef',
      'aeronefs',
      'drone',
      'drones',
      'ulm',
      'paramoteur',
      'helisurface',
      'aeromodelisme',
      'helicoptere',
      'telepilote'
    ]
  },
  {
    // Not on Env: 14 of its 21 « AMP » read « NB : pas une AMP ».
    datasets: ['fish'],
    equivalents: ['amp', 'aire marine protegee', 'aires marines protegees', 'mpa', 'marine protected area']
  }
]

/**
 * Codes and words with no typo tolerance (and no prefix search for codes of 3 letters or less): one letter away from
 * a word with another meaning (VTM/VNM, AMP/ARP, senne/Seine, flet/filet, merlu/mérou, croc/Cros…).
 */
export const EXACT_TERMS = new Set([
  'amp',
  'ap',
  'aot',
  'arp',
  'bc',
  'cm',
  'croc',
  'cros',
  'eoa',
  'eos',
  'filet',
  'flet',
  'med',
  'merlu',
  'merou',
  'mn',
  'nq',
  'otb',
  'otm',
  'rn',
  'sa',
  'seine',
  'senne',
  'vnm',
  'vtm',
  'zpb',
  'zpf',
  'zpi',
  'zpr'
])

/** Words left out of the index, as they are misleading in the data. */
export const EXCLUDED_TERMS: Record<RegulatoryAreaDataset, Set<string>> = {
  // « PAP » only appears in negations: « Pêche de loisir (autre que PAP) », « hors PAP ».
  env: new Set(['pap']),
  fish: new Set()
}
