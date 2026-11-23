export const MIN_REGULATORY_TILE_ZOOM = 0
/**
 * Deep enough that the max zoom tiles hold ~0.6 m per unit (8192 extent): precision comes from the
 * depth of the pyramid, not from a huge extent (which MapLibre has to decode and tessellate at every
 * overzoomed level, freezing low-end devices).
 */
export const MAX_REGULATORY_TILE_ZOOM = 13

// Levels below the max zoom are Douglas-Peucker simplified.
export const OVERVIEW_TILE_EXTENT = 4096
export const OVERVIEW_TILE_TOLERANCE = 3
export const OVERVIEW_TILE_BUFFER = 64

// The max zoom level: worst-case error ≈ (tolerance + 0.5) units ≈ 0.9 m at z13.
export const MAX_ZOOM_TILE_EXTENT = 8192
export const MAX_ZOOM_TILE_TOLERANCE = 1
/** 1/64 of the extent: otherwise tile seams show. */
export const MAX_ZOOM_TILE_BUFFER = 128

/**
 * From this zoom on, tiles are generated one region (tile of this zoom) at a time: geojson-vt keeps
 * every level of its index in memory, and the whole dataset at detailed zooms doesn't fit on low-end
 * devices. Same tiles, up to tiny simplification differences near region edges.
 */
export const TILE_REGION_ZOOM = 8

/** The `source-layer` of the map style. */
export const REGULATORY_AREAS_TILE_LAYER = 'regulatory-areas'

/** Changes whenever the generated tiles would, so that they get rebuilt. */
export function buildTileGenerationFingerprint(): string {
  return [
    `z${MIN_REGULATORY_TILE_ZOOM}-${MAX_REGULATORY_TILE_ZOOM}`,
    `ext${OVERVIEW_TILE_EXTENT}`,
    `sim${OVERVIEW_TILE_TOLERANCE}`,
    `buf${OVERVIEW_TILE_BUFFER}`,
    `maxExt${MAX_ZOOM_TILE_EXTENT}`,
    `maxBuf${MAX_ZOOM_TILE_BUFFER}`,
    `maxSim${MAX_ZOOM_TILE_TOLERANCE}`,
    'props:colorKey'
  ].join(':')
}
