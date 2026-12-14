import type { RasterSourceSpecification, StyleSpecification } from '@maplibre/maplibre-react-native'

const MAPBOX_KEY = process.env.EXPO_PUBLIC_MAPBOX_KEY
const CARTO_KEY = process.env.EXPO_PUBLIC_CARTO_KEY
const SHOM_KEY = process.env.EXPO_PUBLIC_SHOM_KEY

const TILE_SIZE = 256
const HIGH_DENSITY_IMAGE_SIZE = TILE_SIZE * 2

export const BaseMap = {
  LIGHT: 'LIGHT',
  OSM: 'OSM',
  SATELLITE: 'SATELLITE',
  SHOM: 'SHOM'
} as const

export type BaseMapKey = keyof typeof BaseMap

export const BASE_MAP_STORAGE_KEY = 'baseMap'
// Same layer id whatever the selected base map, so other layers can be placed with `afterId={BASE_LAYER_ID}`
export const BASE_LAYER_ID = 'baseMap'

export const BASE_MAP_SOURCES: Record<BaseMapKey, RasterSourceSpecification> = {
  LIGHT: {
    attribution: '&copy OpenStreetMap contributors &copy CARTO',
    tileSize: TILE_SIZE,
    tiles: [`https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png?key=${CARTO_KEY}`],
    type: 'raster'
  },
  OSM: {
    attribution: '&copy OpenStreetMap contributors',
    maxzoom: 19,
    tileSize: TILE_SIZE,
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    type: 'raster'
  },
  SATELLITE: {
    attribution: '&copy Mapbox &copy OpenStreetMap contributors',
    maxzoom: 19,
    tileSize: TILE_SIZE,
    tiles: [`https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}.jpg90?access_token=${MAPBOX_KEY}`],
    type: 'raster'
  },
  // WMS layer (same as MonitorFish), MapLibre fills {bbox-epsg-3857} for each tile
  SHOM: {
    attribution: '&copy SHOM',
    tileSize: TILE_SIZE,
    tiles: [
      `https://services.data.shom.fr/${SHOM_KEY}/wms/r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=RASTER_MARINE_3857_WMSR&STYLES=&FORMAT=image/png&TRANSPARENT=true&CRS=EPSG:3857&WIDTH=${HIGH_DENSITY_IMAGE_SIZE}&HEIGHT=${HIGH_DENSITY_IMAGE_SIZE}&BBOX={bbox-epsg-3857}`
    ],
    type: 'raster'
  }
}

export const isBaseMapKey = (value: string | undefined): value is BaseMapKey => !!value && Object.hasOwn(BaseMap, value)

export const getBaseMapStyle = (baseMap: BaseMapKey): StyleSpecification => ({
  layers: [
    {
      id: BASE_LAYER_ID,
      source: BASE_LAYER_ID,
      type: 'raster'
    }
  ],
  sources: {
    [BASE_LAYER_ID]: BASE_MAP_SOURCES[baseMap]
  },
  version: 8
})
