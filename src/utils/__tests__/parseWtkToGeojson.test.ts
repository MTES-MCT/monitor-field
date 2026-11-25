/// <reference types="jest" />

import { parseWktToGeojson } from '@utils/parseWktToGeojson'

describe('parseWktToGeojson', () => {
  it('parses a multipolygon into a GeoJSON Feature', () => {
    const input =
      'MULTIPOLYGON(((-3.43414 48.83543,-3.41475 48.83543,-3.41475 48.83016,-3.43414 48.83016,-3.43414 48.83543)))'

    const feature = parseWktToGeojson(input)

    expect(feature).toBeDefined()
    expect(feature?.type).toBe('Feature')
    expect(feature?.geometry.type).toBe('MultiPolygon')
  })

  it('returns undefined on invalid WKT', () => {
    const input = 'POLYGON((0 0, 10))'

    expect(parseWktToGeojson(input)).toBeUndefined()
  })

  it('rounds coordinates to the requested number of decimals', () => {
    const input =
      'POLYGON((-3.123456789012345 48.987654321098765,-3.1 48.9,-3.2 48.8,-3.123456789012345 48.987654321098765))'

    const feature = parseWktToGeojson(input, 8)

    expect(JSON.stringify(feature?.geometry.coordinates)).toBe(
      '[[[-3.12345679,48.98765432],[-3.1,48.9],[-3.2,48.8],[-3.12345679,48.98765432]]]'
    )
  })
})
