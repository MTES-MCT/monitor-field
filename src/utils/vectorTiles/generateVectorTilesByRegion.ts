import turfBbox from '@turf/bbox'
import type { GeoJSONCollection, GeoJSONFeature, Geometry, Position } from '@/types/mapTypes'
import { generateVectorTiles, type GenerateVectorTilesOptions, type VectorTile } from './generateVectorTiles'

export type GenerateVectorTilesByRegionOptions = Omit<GenerateVectorTilesOptions, 'includeTile'> & {
  /** Zoom of the grid the collection is split on. Must be <= `minZoom`. */
  regionZoom: number
}

type LonLatBounds = { minLon: number; minLat: number; maxLon: number; maxLat: number }

const MAX_LATITUDE = 85.0511287798066

function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom
}

function latToTileY(lat: number, zoom: number): number {
  const clamped = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat))
  const radians = (clamped * Math.PI) / 180
  return ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * 2 ** zoom
}

function tileXToLon(x: number, zoom: number): number {
  return (x / 2 ** zoom) * 360 - 180
}

function tileYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** zoom
  return (180 / Math.PI) * Math.atan(Math.sinh(n))
}

function clampTile(value: number, zoom: number): number {
  return Math.max(0, Math.min(2 ** zoom - 1, Math.floor(value)))
}

/** Sutherland–Hodgman against one axis-aligned edge. */
function clipRingEdge(ring: Position[], axis: 0 | 1, limit: number, keepAbove: boolean): Position[] {
  const output: Position[] = []
  const isInside = (point: Position) => (keepAbove ? point[axis]! >= limit : point[axis]! <= limit)
  const intersect = (a: Position, b: Position): Position => {
    const t = (limit - a[axis]!) / (b[axis]! - a[axis]!)
    return [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t]
  }

  for (let i = 0; i < ring.length; i += 1) {
    const current = ring[i]!
    const previous = ring[(i + ring.length - 1) % ring.length]!

    if (isInside(current)) {
      if (!isInside(previous)) {
        output.push(intersect(previous, current))
      }
      output.push(current)
    } else if (isInside(previous)) {
      output.push(intersect(previous, current))
    }
  }

  return output
}

function clipRing(ring: Position[], bounds: LonLatBounds): Position[] | null {
  // Work on the open ring, close it again at the end.
  let points = ring.slice(0, -1)
  points = clipRingEdge(points, 0, bounds.minLon, true)
  points = clipRingEdge(points, 0, bounds.maxLon, false)
  points = clipRingEdge(points, 1, bounds.minLat, true)
  points = clipRingEdge(points, 1, bounds.maxLat, false)

  if (points.length < 3) {
    return null
  }

  return [...points, points[0]!]
}

function clipPolygon(rings: Position[][], bounds: LonLatBounds): Position[][] | null {
  const [outer, ...holes] = rings
  const clippedOuter = outer ? clipRing(outer, bounds) : null

  if (!clippedOuter) {
    return null
  }

  const clippedHoles = holes.map(hole => clipRing(hole, bounds)).filter((hole): hole is Position[] => hole !== null)

  return [clippedOuter, ...clippedHoles]
}

/**
 * Clips a polygon to a rectangle. Edges created along the rectangle are not real borders, so the
 * rectangle must keep a margin around the area whose tiles get emitted.
 */
export function clipGeometryToBounds(geometry: Geometry, bounds: LonLatBounds): Geometry | null {
  if (geometry.type === 'Polygon') {
    const coordinates = clipPolygon(geometry.coordinates, bounds)
    return coordinates ? { coordinates, type: 'Polygon' } : null
  }

  const coordinates = geometry.coordinates
    .map(polygon => clipPolygon(polygon, bounds))
    .filter((polygon): polygon is Position[][] => polygon !== null)

  return coordinates.length > 0 ? { coordinates, type: 'MultiPolygon' } : null
}

/**
 * Same output as `generateVectorTiles`, but the collection is split on a `regionZoom` grid and each
 * region is tiled on its own. geojson-vt keeps every level of its index in memory: on deep, un-simplified
 * levels the whole collection does not fit on low-end devices, one region at a time does.
 */
export function generateVectorTilesByRegion(
  collection: GeoJSONCollection,
  { regionZoom, ...options }: GenerateVectorTilesByRegionOptions,
  onTile: (tile: VectorTile) => void,
  onTotal?: (total: number) => void
): void {
  const minZoom = options.minZoom ?? 0
  const maxZoom = options.maxZoom ?? 14

  if (regionZoom > minZoom) {
    throw new Error(`regionZoom (${regionZoom}) must be <= minZoom (${minZoom})`)
  }

  // One max-zoom tile of margin: far more than the tile buffer, so the clipping edges never show.
  const margin = 2 ** (regionZoom - maxZoom)

  const featuresByRegion = new Map<string, GeoJSONFeature[]>()

  for (const feature of collection.features) {
    const [minLon, minLat, maxLon, maxLat] = turfBbox(feature.geometry)
    const minX = clampTile(lonToTileX(minLon, regionZoom) - margin, regionZoom)
    const maxX = clampTile(lonToTileX(maxLon, regionZoom) + margin, regionZoom)
    const minY = clampTile(latToTileY(maxLat, regionZoom) - margin, regionZoom)
    const maxY = clampTile(latToTileY(minLat, regionZoom) + margin, regionZoom)

    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        const key = `${x}/${y}`
        const regionFeatures = featuresByRegion.get(key)
        if (regionFeatures) {
          regionFeatures.push(feature)
        } else {
          featuresByRegion.set(key, [feature])
        }
      }
    }
  }

  for (const [key, regionFeatures] of featuresByRegion) {
    const [regionX, regionY] = key.split('/').map(Number) as [number, number]
    const bounds: LonLatBounds = {
      maxLat: tileYToLat(regionY - margin, regionZoom),
      maxLon: tileXToLon(regionX + 1 + margin, regionZoom),
      minLat: tileYToLat(regionY + 1 + margin, regionZoom),
      minLon: tileXToLon(regionX - margin, regionZoom)
    }

    const features: GeoJSONFeature[] = []
    for (const feature of regionFeatures) {
      const geometry = clipGeometryToBounds(feature.geometry, bounds)
      if (geometry) {
        features.push({ ...feature, geometry })
      }
    }

    if (features.length === 0) {
      continue
    }

    generateVectorTiles(
      { features, type: 'FeatureCollection' },
      {
        ...options,
        includeTile: (z, x, y) => x >> (z - regionZoom) === regionX && y >> (z - regionZoom) === regionY
      },
      onTile,
      onTotal
    )
  }
}
