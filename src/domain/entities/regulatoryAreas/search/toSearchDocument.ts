import type { RegulatedGears, RegulatedSpecies } from '../FishRegulation'
import type { RegulatoryAreaDataset } from '../RegulatoryAreaDataset'
import { parseEnvThemes } from '../envThemes'
import type { EnvRegulatoryAreaSummary, FishRegulatoryAreaSummary } from '../RegulatoryAreaSummary'

/**
 * Searched fields and their weight. The sea front (Env `facade`, Fish `type` « Reg. MED ») is
 * not searched: its codes (MED, SA) are one letter away from common words (mer, la).
 */
export const FISH_SEARCH_FIELDS = {
  gears: 1.5,
  references: 1,
  remarks: 0.5,
  species: 1.5,
  theme: 2,
  zone: 3
}

export const ENV_SEARCH_FIELDS = {
  layerName: 2.5,
  location: 2,
  plan: 1,
  polyName: 3,
  refReg: 1.5,
  resume: 1,
  themes: 1.5,
  type: 1
}

export const SEARCH_FIELD_WEIGHTS: Record<RegulatoryAreaDataset, Record<string, number>> = {
  env: ENV_SEARCH_FIELDS,
  fish: FISH_SEARCH_FIELDS
}

type EnvSearchDocument = { id: number } & Record<keyof typeof ENV_SEARCH_FIELDS, string>
type FishSearchDocument = { id: number } & Record<keyof typeof FISH_SEARCH_FIELDS, string>
export type SearchDocument = EnvSearchDocument | FishSearchDocument

function join(values: (string | null | undefined)[]): string {
  return values.filter(Boolean).join(' ; ')
}

function getGearTexts(gears: RegulatedGears | undefined): (string | null | undefined)[] {
  if (!gears) {
    return []
  }

  return [
    ...Object.values(gears.regulatedGears).flatMap(gear => [gear.code, gear.name, gear.category, gear.remarks]),
    ...Object.entries(gears.regulatedGearCategories).flatMap(([key, category]) => [
      key,
      category.name,
      category.remarks
    ])
  ]
}

function getSpeciesTexts(species: RegulatedSpecies | undefined): (string | null | undefined)[] {
  if (!species) {
    return []
  }

  return [...species.species.flatMap(detail => [detail.code, detail.name, detail.remarks]), ...species.speciesGroups]
}

export function toFishSearchDocument({ id, regulation, theme, zone }: FishRegulatoryAreaSummary): FishSearchDocument {
  const { fishingPeriod, gearRegulation, generalRemarks, regulatoryReferences, speciesRegulation } = regulation

  return {
    gears: join([
      ...getGearTexts(gearRegulation?.authorized),
      ...getGearTexts(gearRegulation?.unauthorized),
      gearRegulation?.otherInfo
    ]),
    id,
    references: join(regulatoryReferences.map(reference => reference.reference)),
    remarks: join([generalRemarks, fishingPeriod?.otherInfo]),
    species: join([
      ...getSpeciesTexts(speciesRegulation?.authorized),
      ...getSpeciesTexts(speciesRegulation?.unauthorized),
      speciesRegulation?.otherInfo
    ]),
    theme,
    zone
  }
}

function getThemeTexts(themes: string | null | undefined): string[] {
  return Object.entries(parseEnvThemes(themes)).flatMap(([theme, subThemes]) => [theme, ...subThemes])
}

export function toEnvSearchDocument(area: EnvRegulatoryAreaSummary): EnvSearchDocument {
  return {
    id: area.id,
    layerName: area.layerName ?? '',
    location: area.location ?? '',
    plan: area.plan ?? '',
    polyName: area.polyName ?? '',
    refReg: join([area.refReg, area.additionalRefReg]),
    resume: area.resume ?? '',
    themes: join(getThemeTexts(area.themes)),
    type: area.type ?? ''
  }
}
