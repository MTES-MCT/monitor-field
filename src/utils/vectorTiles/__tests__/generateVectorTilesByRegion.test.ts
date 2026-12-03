import { VectorTile as DecodedVectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'
import type { GeoJSONCollection } from '@/types/mapTypes'
import { generateVectorTiles, type VectorTile } from '../generateVectorTiles'
import { clipGeometryToBounds, generateVectorTilesByRegion } from '../generateVectorTilesByRegion'

function polygonRing(centerLon: number, centerLat: number, radius: number, points: number): number[][] {
  const ring: number[][] = []
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * 2 * Math.PI
    // Star shape: concave, the hard case for clipping.
    const r = i % 2 === 0 ? radius : radius / 2
    ring.push([centerLon + r * Math.cos(angle), centerLat + r * Math.sin(angle)])
  }
  ring.push(ring[0]!)
  return ring
}

/** Order-independent fingerprint of every tile: key -> sorted decoded points per feature id. */
function decode(tiles: VectorTile[]): Record<string, string> {
  const result: Record<string, string> = {}

  for (const tile of tiles) {
    const layer = new DecodedVectorTile(new Pbf(tile.data)).layers['regulatory-areas']!
    const features: string[] = []

    for (let i = 0; i < layer.length; i += 1) {
      const feature = layer.feature(i)
      const points = feature
        .loadGeometry()
        .flat()
        .map(({ x, y }) => `${x},${y}`)
        .sort()
      const { id } = feature as unknown as { id?: number }
      features.push(`${id}:${[...new Set(points)].join(' ')}`)
    }

    result[`${tile.z}/${tile.x}/${tile.y}`] = features.sort().join('|')
  }

  return result
}

const OPTIONS = { buffer: 64, extent: 4096, maxZoom: 6, minZoom: 6, tolerance: 0 }

describe('generateVectorTilesByRegion', () => {
  it('emits the same tiles as a single pass', () => {
    const collection: GeoJSONCollection = {
      features: [
        // Spans several regions.
        {
          geometry: { coordinates: [polygonRing(0, 45, 20, 400), polygonRing(0, 45, 3, 40)], type: 'Polygon' },
          properties: { id: 1 },
          type: 'Feature'
        },
        {
          geometry: {
            coordinates: [[polygonRing(-60, -20, 4, 60)], [polygonRing(100, 10, 6, 80)]],
            type: 'MultiPolygon'
          },
          properties: { id: 2 },
          type: 'Feature'
        }
      ],
      type: 'FeatureCollection'
    }

    const expected = generateVectorTiles(collection, OPTIONS)
    const actual: VectorTile[] = []
    generateVectorTilesByRegion(collection, { ...OPTIONS, regionZoom: 3 }, tile => actual.push(tile))

    expect(actual.length).toBe(expected.length)
    expect(decode(actual)).toEqual(decode(expected))
  })

  it('reports the total of the emitted tiles', () => {
    const collection: GeoJSONCollection = {
      features: [
        {
          geometry: { coordinates: [polygonRing(0, 45, 20, 100)], type: 'Polygon' },
          properties: { id: 1 },
          type: 'Feature'
        }
      ],
      type: 'FeatureCollection'
    }

    let total = 0
    let count = 0
    generateVectorTilesByRegion(
      collection,
      { ...OPTIONS, regionZoom: 3 },
      () => (count += 1),
      reported => (total += reported)
    )

    expect(count).toBeGreaterThan(0)
    expect(total).toBe(count)
  })

  it('rejects a region zoom deeper than the emitted zooms', () => {
    const collection: GeoJSONCollection = { features: [], type: 'FeatureCollection' }

    expect(() => generateVectorTilesByRegion(collection, { ...OPTIONS, regionZoom: 7 }, () => undefined)).toThrow()
  })
})

describe('clipGeometryToBounds', () => {
  const bounds = { maxLat: 10, maxLon: 10, minLat: 0, minLon: 0 }

  it('clips a polygon to the bounds', () => {
    const clipped = clipGeometryToBounds(
      {
        coordinates: [
          [
            [-5, -5],
            [5, -5],
            [5, 5],
            [-5, 5],
            [-5, -5]
          ]
        ],
        type: 'Polygon'
      },
      bounds
    )

    expect(clipped?.type).toBe('Polygon')
    for (const [lon, lat] of clipped!.coordinates[0]! as number[][]) {
      expect(lon).toBeGreaterThanOrEqual(0)
      expect(lat).toBeGreaterThanOrEqual(0)
    }
  })

  it('drops a polygon outside the bounds', () => {
    const outside = {
      coordinates: [
        [
          [20, 20],
          [30, 20],
          [30, 30],
          [20, 20]
        ]
      ],
      type: 'Polygon' as const
    }

    expect(clipGeometryToBounds(outside, bounds)).toBeNull()
    expect(clipGeometryToBounds({ coordinates: [outside.coordinates], type: 'MultiPolygon' }, bounds)).toBeNull()
  })
})
