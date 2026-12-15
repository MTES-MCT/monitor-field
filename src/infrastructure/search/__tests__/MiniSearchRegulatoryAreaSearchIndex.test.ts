import type { FishRegulation } from '@domain/entities/regulatoryAreas/FishRegulation'
import {
  buildEnvAreaSummary,
  buildFishAreaSummary,
  createInMemoryEnvSummaryRepository,
  createInMemoryFishSummaryRepository
} from '@domain/useCases/regulatoryAreas/__tests__/fakes'
import { createMiniSearchRegulatoryAreaSearchIndex } from '../MiniSearchRegulatoryAreaSearchIndex'

const EMPTY_REGULATION: FishRegulation = {
  fishingPeriod: undefined,
  gearRegulation: undefined,
  generalRemarks: undefined,
  regulatoryReferences: [],
  speciesRegulation: undefined
}

const FISH_AREAS = [
  buildFishAreaSummary(1, {
    regulation: {
      ...EMPTY_REGULATION,
      gearRegulation: {
        authorized: undefined,
        unauthorized: {
          regulatedGearCategories: { Dragues: { name: 'Dragues' } },
          regulatedGears: {}
        }
      },
      regulatoryReferences: [
        {
          reference: 'Arrêté Préfectoral R53-2024-03-07-00006 - délib 2024-005 / NAMO',
          textType: ['regulation'],
          url: ''
        }
      ],
      speciesRegulation: {
        authorized: { species: [{ code: 'SCE', name: 'Coquille St-Jacques atlantique' }], speciesGroups: [] },
        unauthorized: undefined
      }
    },
    theme: "Côtes d'Armor - CSJ",
    zone: 'Gisement Rance de St-Malo soumis à licence spéciale'
  }),
  buildFishAreaSummary(2, {
    theme: "Côtes d'Armor - CSJ - Plongée",
    zone: 'Banc de Maërl - Zone interdite à la pêche'
  }),
  buildFishAreaSummary(3, { theme: 'Chaluts 3 MN', zone: 'Manche Est - chalutage > 15tx' }),
  buildFishAreaSummary(4, { theme: 'Sennes', zone: 'Baie de Seine' }),
  buildFishAreaSummary(5, { theme: 'Polynésie', zone: 'AMP de Tiahura - rāhui' }),
  buildFishAreaSummary(6, { theme: 'Filets', zone: 'Bilvaves de Douarnenez' }),
  buildFishAreaSummary(7, {
    regulation: { ...EMPTY_REGULATION, generalRemarks: 'Présence de maërl' },
    theme: 'Divers',
    zone: 'Iroise'
  })
]

const ENV_AREAS = [
  buildEnvAreaSummary(11, {
    layerName: 'ZMEL',
    polyName: 'ZMEL de Couleau - le Vincin',
    refReg: "Arrêté inter-préfectoral portant autorisation d'occupation temporaire pour une zone de mouillages",
    themes: JSON.stringify({ Mouillage: ["Zone de mouillage et d'équipement léger (ZMEL)"] })
  }),
  buildEnvAreaSummary(12, {
    layerName: 'Pêche de loisir',
    polyName: 'Pêche de loisir (autre que PAP)',
    resume: 'Réglementation de la pêche de loisir'
  }),
  buildEnvAreaSummary(13, {
    layerName: 'Pêche à pied',
    polyName: 'Gisement de coques',
    resume: 'Pêche à pied réglementée'
  }),
  buildEnvAreaSummary(14, { layerName: 'Navigation', polyName: 'VTM interdits sur la plage', resume: '' }),
  buildEnvAreaSummary(15, { layerName: 'Navigation', polyName: 'VNM : scooter des mers, jet-ski', resume: '' }),
  buildEnvAreaSummary(16, { layerName: 'Drones', polyName: 'Interdiction des drones', resume: 'Aéronefs télépilotés' }),
  buildEnvAreaSummary(17, { layerName: 'Réserve naturelle', polyName: 'Réserve', resume: 'NB : pas une AMP' }),
  buildEnvAreaSummary(18, {
    layerName: 'Pêche professionnelle',
    polyName: 'Coquilles Saint-Jacques de la baie',
    resume: 'Œuvre de protection'
  }),
  buildEnvAreaSummary(19, { layerName: 'Survol', polyName: 'Survol à basse altitude', resume: '' }),
  buildEnvAreaSummary(20, { layerName: 'CSJ', polyName: 'Gisement', resume: '' })
]

function createIndex() {
  return createMiniSearchRegulatoryAreaSearchIndex({
    envRegulatoryAreaSummaryRepository: createInMemoryEnvSummaryRepository(ENV_AREAS),
    fishRegulatoryAreaSummaryRepository: createInMemoryFishSummaryRepository(FISH_AREAS)
  })
}

const index = createIndex()

async function searchFish(query: string) {
  return (await index.search('fish', query)).map(({ id }) => id)
}

async function searchEnv(query: string) {
  return (await index.search('env', query)).map(({ id }) => id)
}

describe('MiniSearchRegulatoryAreaSearchIndex', () => {
  it('returns nothing for a blank query or stop words only', async () => {
    expect(await searchFish('  ')).toEqual([])
    expect(await searchFish('de la')).toEqual([])
  })

  it('ignores case, accents, macrons and ligatures', async () => {
    expect(await searchFish('MAERL')).toContain(2)
    expect(await searchFish('rahui')).toEqual([5])
    expect(await searchEnv('oeuvre')).toEqual([18])
  })

  it('finds words from their beginning', async () => {
    expect(await searchFish('dragu')).toEqual([1])
    expect(await searchEnv('mouill')).toEqual([11])
  })

  it('returns the words of the area found by the search, for the highlight', async () => {
    const [prefixHit] = await index.search('fish', 'dragu')
    expect(prefixHit?.matchedTerms).toEqual(['dragues'])

    const [typoHit] = await index.search('fish', 'douardenez')
    expect(typoHit?.matchedTerms).toEqual(['douarnenez'])
  })

  it('returns a multi-word synonym as one phrase, and its words alone only when searched', async () => {
    const getMatchedTerms = async (query: string) =>
      (await index.search('env', query)).find(({ id }) => id === 18)?.matchedTerms

    const synonymTerms = await getMatchedTerms('csj')
    expect(synonymTerms).toContain('coquilles saint jacques')
    expect(synonymTerms).not.toContain('saint')
    expect(synonymTerms).not.toContain('jacques')

    expect(await getMatchedTerms('csj saint')).toEqual(expect.arrayContaining(['coquilles saint jacques', 'saint']))
  })

  it('requires every word, in any field', async () => {
    expect(await searchFish('cotes armor plongee')).toEqual([2])
    expect(await searchFish('chaluts manche')).toEqual([3])
    expect(await searchFish('chaluts iroise')).toEqual([])
  })

  it('searches the gears, species and references of fish regulations', async () => {
    expect(await searchFish('SCE')).toEqual([1])
    expect(await searchFish('dragues')).toEqual([1])
    expect(await searchFish('R53')).toEqual([1])
    expect(await searchFish('object')).toEqual([])
  })

  it('ranks a match in the zone above a match in the remarks', async () => {
    expect(await searchFish('maerl')).toEqual([2, 7])
  })

  it('tolerates one typo in words of 6 letters or more', async () => {
    expect(await searchFish('chalutt')).toEqual([3])
    expect(await searchFish('douardenez')).toEqual([6])
    expect(await searchEnv('mouilllage')).toEqual([11])
  })

  it('has no typo tolerance on short words and risky codes', async () => {
    expect(await searchFish('senne')).toEqual([4])
    expect(await searchFish('seine')).toEqual([4])
    expect(await searchFish('flet')).toEqual([])
    expect(await searchEnv('vtm')).toEqual([14])
    expect(await searchEnv('vnm')).toEqual([15])
  })

  it('splits numbers from their unit', async () => {
    expect(await searchFish('3mn')).toEqual([3])
    expect(await searchFish('15 tx')).toEqual([3])
  })

  it('finds hyphenated words written in one word', async () => {
    expect(await searchEnv('interprefectoral')).toEqual([11])
    expect(await searchEnv('inter prefectoral')).toEqual([11])
  })

  describe('lexicon', () => {
    it('expands an acronym to its long form and back', async () => {
      expect(await searchFish('csj')).toEqual(expect.arrayContaining([1, 2]))
      expect(await searchEnv('csj')).toEqual(expect.arrayContaining([18, 20]))
      expect(await searchFish('coquille saint jacques')).toEqual(expect.arrayContaining([1, 2]))
    })

    it('ranks the typed word above its synonyms', async () => {
      expect(await searchEnv('coquille saint jacques')).toEqual([18, 20])
    })

    it('expands units and abbreviations', async () => {
      expect(await searchFish('15 tonneaux')).toEqual([3])
      expect(await searchFish('saint malo')).toEqual([1])
      expect(await searchEnv('pro')).toEqual([18])
    })

    it('expands to narrower forms only one way', async () => {
      expect(await searchEnv('survol')).toEqual(expect.arrayContaining([16, 19]))
      expect(await searchEnv('drone')).toEqual([16])
    })

    it('expands « aire marine protégée » to AMP for fish only', async () => {
      expect(await searchFish('aire marine protegee')).toEqual([5])
      expect(await searchEnv('aire marine protegee')).toEqual([])
    })

    it('leaves out the misleading PAP on env', async () => {
      expect(await searchEnv('peche pied')).toEqual([13])
      expect(await searchEnv('pap')).toEqual([])
    })

    it('does not expand concepts outside the MVP', async () => {
      // « jet ski » ↔ VNM is in the dictionary but not flagged MVP
      expect(await searchEnv('vnm')).toEqual([15])
      expect(await searchEnv('scooter vnm')).toEqual([15])
      expect(await searchEnv('jet ski')).toEqual([15])
      expect(await searchEnv('motomarine')).toEqual([])
    })
  })

  it('rebuilds the index once invalidated', async () => {
    const fishAreas = [buildFishAreaSummary(1, { zone: 'Iroise' })]
    const searchIndex = createMiniSearchRegulatoryAreaSearchIndex({
      envRegulatoryAreaSummaryRepository: createInMemoryEnvSummaryRepository(),
      fishRegulatoryAreaSummaryRepository: {
        ...createInMemoryFishSummaryRepository(),
        findAll: async () => fishAreas
      }
    })
    expect(await searchIndex.search('fish', 'iroise')).toHaveLength(1)

    fishAreas.push(buildFishAreaSummary(2, { zone: 'Iroise Sud' }))
    expect(await searchIndex.search('fish', 'iroise')).toHaveLength(1)

    searchIndex.invalidate(['fish'])
    expect(await searchIndex.search('fish', 'iroise')).toHaveLength(2)
  })
})
