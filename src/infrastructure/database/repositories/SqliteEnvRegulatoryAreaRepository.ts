import type { DB, Scalar } from '@op-engineering/op-sqlite'
import { monitorEnvConfig } from '@config/appModes/monitorenv.config'
import { ENV_REGULATORY_AREAS_TABLE } from '@database/db.schema'
import type { EnvRegulatoryArea } from '@domain/entities/regulatoryAreas/EnvRegulatoryArea'
import type { LocalEnvRegulatoryAreaRepository } from '@domain/repositories/LocalEnvRegulatoryAreaRepository'
import { normalizeFeatureProperty, stringToArrayItem } from '@utils/layersStyle'
import { logSentryError } from '@utils/sentryLogger'

const INSERT_AREA = `
  INSERT OR REPLACE INTO ${ENV_REGULATORY_AREAS_TABLE} (
    id, url, layer_name, facade, ref_reg, date, date_fin, type, geojson,
    resume, plan, poly_name, authorization_periods, prohibition_periods,
    additional_ref_reg, themes, location, fill_color, edition,
    bbox_min_lon, bbox_min_lat, bbox_max_lon, bbox_max_lat,
    total_by_group
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`

function buildFeatureColorKey(area: EnvRegulatoryArea): string {
  return [
    normalizeFeatureProperty(area.id),
    normalizeFeatureProperty(area.polyName ?? area.resume),
    normalizeFeatureProperty(area.themes)
  ].join('-')
}

/** The list groups env areas by layer name and location, and shows "shown / total" against this. */
function buildGroupKey(area: EnvRegulatoryArea): string {
  return `${area.layerName} - ${area.location}`
}

function countByGroup(areas: EnvRegulatoryArea[]): Map<string, number> {
  const totals = new Map<string, number>()

  for (const area of areas) {
    const key = buildGroupKey(area)
    totals.set(key, (totals.get(key) ?? 0) + 1)
  }

  return totals
}

function parsePythonDict(str: string): Record<string, unknown> {
  return JSON.parse(
    str.replace(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g, (_, single, double) =>
      JSON.stringify(single !== undefined ? single.replace(/\\'/g, "'") : double)
    )
  )
}

/** Small transactions: a failure only costs one chunk, which the retry pass then fills in. */
const INSERT_CHUNK_SIZE = 100

/** Built just before each insert, so the whole dataset never exists twice in memory. */
function toRow(area: EnvRegulatoryArea, palette: string[], totalsByGroup: Map<string, number>): Scalar[] {
  const fillColor = stringToArrayItem(buildFeatureColorKey(area), palette) ?? palette[0]

  return [
    area.id,
    area.url,
    area.layerName,
    area.facade,
    area.refReg,
    area.date,
    area.dateFin,
    area.type,
    area.geometry ?? null,
    area.resume,
    area.plan,
    area.polyName,
    area.authorizationPeriods,
    area.prohibitionPeriods,
    area.additionalRefReg,
    JSON.stringify(parsePythonDict(area.themes)),
    area.location,
    fillColor ?? null,
    area.edition ?? null,
    area.boundingBox?.minLon ?? null,
    area.boundingBox?.minLat ?? null,
    area.boundingBox?.maxLon ?? null,
    area.boundingBox?.maxLat ?? null,
    totalsByGroup.get(buildGroupKey(area)) ?? 0
  ]
}

async function findStoredIds(db: DB): Promise<Set<number>> {
  const result = await db.execute(`SELECT id FROM ${ENV_REGULATORY_AREAS_TABLE}`)

  return new Set((result.rows ?? []).map(row => Number(row.id)))
}

export function createSqliteEnvRegulatoryAreaRepository(db: DB): LocalEnvRegulatoryAreaRepository {
  return {
    countAll: async () => {
      const result = await db.execute(`SELECT COUNT(*) AS count FROM ${ENV_REGULATORY_AREAS_TABLE}`)

      return Number(result.rows?.[0]?.count ?? 0)
    },

    deleteAll: async () => {
      await db.execute(`DELETE FROM ${ENV_REGULATORY_AREAS_TABLE}`)
    },

    replaceAll: async (areas: EnvRegulatoryArea[]) => {
      const palette = monitorEnvConfig?.colors
      const totalsByGroup = countByGroup(areas)

      try {
        await db.execute(`DELETE FROM ${ENV_REGULATORY_AREAS_TABLE}`)
      } catch (error) {
        logSentryError(error, 'Failed to clear env regulatory areas before sync')
        throw error
      }

      for (let start = 0; start < areas.length; start += INSERT_CHUNK_SIZE) {
        const chunk = areas.slice(start, start + INSERT_CHUNK_SIZE)

        try {
          await db.transaction(async tx => {
            for (const area of chunk) {
              try {
                await tx.execute(INSERT_AREA, toRow(area, palette, totalsByGroup))
              } catch (error) {
                logSentryError(error, `Failed to insert env regulatory area ${area.id} during sync`)
              }
            }
          })
        } catch (error) {
          logSentryError(error, `Transaction failed during env sync for chunk starting at ${start}`)
        }
      }

      // What failed cannot be tracked from the errors: when SQLite aborts a transaction (e.g. on a
      // disk I/O error) it silently rolls back the rows already inserted, and op-sqlite does not
      // surface the failed COMMIT to the caller. So ask the database what is actually there.
      const storedIds = await findStoredIds(db)
      const missingAreas = areas.filter(area => !storedIds.has(Number(area.id)))

      // Second chance, one autocommitted insert at a time.
      for (const area of missingAreas) {
        try {
          await db.execute(INSERT_AREA, toRow(area, palette, totalsByGroup))
        } catch (error) {
          logSentryError(error, `Retry failed for env regulatory area ${area.id} during sync`)
        }
      }
    }
  }
}
