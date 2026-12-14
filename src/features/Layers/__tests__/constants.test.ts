import { BASE_LAYER_ID, BaseMap, getBaseMapStyle, isBaseMapKey } from '@features/Layers/constants'

const getTiles = (baseMap: keyof typeof BaseMap) => {
  const source = getBaseMapStyle(baseMap).sources[BASE_LAYER_ID]

  return source && 'tiles' in source ? (source.tiles ?? []) : []
}

describe('getBaseMapStyle', () => {
  it.each(Object.values(BaseMap))('builds a raster style with the stable base layer id for %s', baseMap => {
    const style = getBaseMapStyle(baseMap)

    expect(style.version).toBe(8)
    expect(style.layers).toEqual([{ id: BASE_LAYER_ID, source: BASE_LAYER_ID, type: 'raster' }])
    expect(style.sources[BASE_LAYER_ID]).toMatchObject({ tileSize: 256, type: 'raster' })
    expect(getTiles(baseMap)).toHaveLength(1)
  })

  it('uses a different tile URL for each base map', () => {
    const urls = Object.values(BaseMap).map(baseMap => getTiles(baseMap)[0])

    expect(new Set(urls).size).toBe(urls.length)
  })

  it('requests SHOM tiles through WMS with a EPSG:3857 bbox', () => {
    const [url] = getTiles(BaseMap.SHOM)

    expect(url).toContain('https://services.data.shom.fr/')
    expect(url).toContain('REQUEST=GetMap')
    expect(url).toContain('LAYERS=RASTER_MARINE_3857_WMSR')
    expect(url).toContain('CRS=EPSG:3857')
    expect(url).toContain('BBOX={bbox-epsg-3857}')
  })

  it('requests SHOM images at 2x resolution to stay sharp on high-density screens', () => {
    expect(getTiles(BaseMap.SHOM)[0]).toContain('WIDTH=512&HEIGHT=512')
  })

  it('uses XYZ placeholders for tiled base maps', () => {
    for (const baseMap of [BaseMap.LIGHT, BaseMap.OSM, BaseMap.SATELLITE]) {
      expect(getTiles(baseMap)[0]).toContain('{z}/{x}/{y}')
    }
  })
})

describe('isBaseMapKey', () => {
  it.each(Object.values(BaseMap))('accepts %s', baseMap => {
    expect(isBaseMapKey(baseMap)).toBe(true)
  })

  it.each([undefined, '', 'cartoLight', 'light', 'toString'])('rejects %p', value => {
    expect(isBaseMapKey(value)).toBe(false)
  })
})
