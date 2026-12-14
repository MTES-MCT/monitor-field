import { BackHandler, Pressable, StyleSheet, ToastAndroid, View, type NativeSyntheticEvent } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MaxContentWidth, Spacing } from '@constants/theme'
import { useAppContext, type ModalType } from '@contexts/AppContext'
import { useCameraContext } from '@contexts/CameraContext'

import { BottomBar } from '@components/BottomBar'
import { LocationButton } from '@components/Buttons/LocationButton'
import { SwitchContextButton } from '@components/Buttons/SwitchContextButton'
import { useRegulatoryAreasContext } from '@contexts/RegulatoryAreasContext'
import { SelectedRegulatoryAreas } from '@features/RegulatoryAreas/SelectedRegulatoryAreas'
import {
  Camera,
  Images,
  Layer,
  LayerAnnotation,
  Map as MapLibreMap,
  TransformRequestManager,
  UserLocation,
  VectorSource,
  type LngLat,
  type LngLatBounds,
  type MapRef,
  type PixelPoint,
  type PressEvent,
  type PressEventWithFeatures
} from '@maplibre/maplibre-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BoundingBox } from '@/types/mapTypes'
import { FilteredRegulatoryAreas } from '@features/RegulatoryAreas/FilteredRegulatoryAreas'
import { RegulatoryAreaDetails } from '@features/RegulatoryAreas/RegulatoryAreaDetails'
import {
  OUTLINE_COLOR,
  fillColorExpression,
  useRegulatoryAreasLayer
} from '@features/RegulatoryAreas/hooks/useRegulatoryAreasLayer'
import * as Sentry from '@sentry/react-native'
import { Image } from 'expo-image'
import { LoaderIcon } from '@components/LoaderIcon'
import { useGlobalStyle } from '@globalStyle'
import {
  MAX_REGULATORY_TILE_ZOOM,
  MIN_REGULATORY_TILE_ZOOM,
  REGULATORY_AREAS_TILE_LAYER
} from '@constants/regulatoryAreaTiles'
import { Link, useRouter, useCurrentRouteInfo } from 'expo-router'
import { UserFeedback } from '@features/UserFeedback'
import { Layers } from '@features/Layers'
import { BASE_LAYER_ID, BASE_MAP_STORAGE_KEY, BaseMap, getBaseMapStyle, isBaseMapKey } from '@features/Layers/constants'
import { useMMKVString } from 'react-native-mmkv'
import { storage } from '@storage'
import { useRegulatoryAreaSearchQuery } from '@features/RegulatoryAreas/hooks/useRegulatoryAreaSearchQuery'
import { getRegulatoryAreasByIds } from '@features/RegulatoryAreas/useCases/getRegulatoryAreasByIds'
import { useLocationStatus } from '@hooks/useLocationStatus'
import { locateUser } from '@utils/userPosition'
import { useRegulatoryAreaByIdLayer } from '@features/RegulatoryAreas/hooks/useRegulatoryAreaByIdLayer'
import useMatomo from '@matomo/useMatomo'
import { getAndroidId, getModel, getSystemName, getSystemVersion, getVersion } from 'react-native-device-info'
import { useBackHandler } from '@hooks/useBackHandler'
import { UserCoordinatesTooltip } from '@components/UserCoordinatesTooltip'

const ENV = process.env.EXPO_PUBLIC_SENTRY_ENV
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN
const SORT_KEY: ['*', number, ['get', string]] = ['*', -1, ['get', 'area']]

Sentry.init({
  attachStacktrace: false,
  dsn: SENTRY_DSN,
  enableAutoSessionTracking: false,
  enableLogs: true,
  environment: ENV,
  integrations: [Sentry.mobileReplayIntegration()],
  sendDefaultPii: false
})

// SHOM tiles are only served to authorized referers: reuse the MonitorFish one
TransformRequestManager.addHeader({
  id: 'shom-referer',
  match: /services\.data\.shom\.fr/,
  name: 'Referer',
  value: 'https://monitorfish.din.developpement-durable.gouv.fr/'
})

export const CENTERED_ON_FRANCE: LngLat = [2.99049, 46.82801]

const LOCATION_FOCUS_ZOOM = 9

function toBoundingBox([lonA, latA, lonB, latB]: LngLatBounds): BoundingBox {
  return {
    maxLat: Math.max(latA, latB),
    maxLon: Math.max(lonA, lonB),
    minLat: Math.min(latA, latB),
    minLon: Math.min(lonA, lonB)
  }
}

function App() {
  const mapRef = useRef<MapRef>(null)
  const router = useRouter()
  const currentRouteInfo = useCurrentRouteInfo()
  const {
    cameraRef,
    clickedCoordinate,
    setClickedCoordinate,
    zoomOnRegulatoryArea,
    currentZoom,
    setCurrentZoom,
    setPreviousZoomAndBbox,
    previousZoomAndBbox
  } = useCameraContext()
  const globalStyle = useGlobalStyle()
  const { trackEvent, trackAppStart } = useMatomo()

  const { config, activeModal, setActiveModal, isRefreshingSettingsData, withOverlay } = useAppContext()
  const { isLocationEnabled } = useLocationStatus()
  const {
    areRegulatoryAreasLayerVisible,
    selectedRegulatoryArea,
    isolatedRegulatoryAreaId,
    setSelectedRegulatoryArea,
    setClickedFeaturesList,
    setRegulatoryAreaDetailsOrigin,
    setSearchBbox,
    setIsolatedRegulatoryAreaId
  } = useRegulatoryAreasContext()
  const { searchQuery } = useRegulatoryAreaSearchQuery()

  const [storedBaseMap] = useMMKVString(BASE_MAP_STORAGE_KEY, storage)
  const baseMap = isBaseMapKey(storedBaseMap) ? storedBaseMap : BaseMap.LIGHT
  const mapStyle = useMemo(() => getBaseMapStyle(baseMap), [baseMap])

  const regulatoryAreaLayer = useRegulatoryAreasLayer()
  const regulatoryAreaByIdLayer = useRegulatoryAreaByIdLayer()

  const [userCoordinates, setUserCoordinates] = useState<{ latitude: number; longitude: number }>()

  useBackHandler(() => BackHandler.exitApp(), currentRouteInfo?.pathname === '/' && !activeModal)

  const onRegionDidChange = async () => {
    const bounds = await mapRef.current?.getBounds()
    const zoom = await mapRef.current?.getZoom()

    if (!bounds) return undefined
    setSearchBbox(toBoundingBox(bounds))

    if (zoom !== currentZoom) {
      setCurrentZoom(Math.round(zoom ?? 0))
      trackEvent({
        action: 'Changement de zoom',
        category: 'Navigation',
        name: String(Math.round(zoom ?? 0)),
        value: Math.round(zoom ?? 0)
      })
    }
  }

  const handleLocate = useCallback((coordinates: { longitude: number; latitude: number }) => {
    cameraRef.current?.flyTo({
      center: [coordinates.longitude, coordinates.latitude],
      duration: 900,
      easing: 'ease',
      zoom: LOCATION_FOCUS_ZOOM
    })
    // not including cameraRef in the dependency array to avoid unnecessary re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openRegulatoryAreaDetails = useCallback(
    async (origin: ModalType) => {
      const currentBbox = await mapRef.current?.getBounds()
      const currentZoom = await mapRef.current?.getZoom()
      setPreviousZoomAndBbox({ bbox: currentBbox, zoom: currentZoom })

      setRegulatoryAreaDetailsOrigin(origin)
    },
    [mapRef, setPreviousZoomAndBbox, setRegulatoryAreaDetailsOrigin]
  )

  const resolveClickedAreas = useCallback(
    async (point: PixelPoint) => {
      const features = await mapRef.current?.queryRenderedFeatures(point, {
        layers: [regulatoryAreaLayer.ids.fillLayer, regulatoryAreaLayer.ids.outlineLayer]
      })

      if (!features || features.length === 0) {
        setClickedCoordinate(undefined)
        return
      }

      // The area id is promoted to the MVT feature id, so it comes back directly here.
      const ids = features
        .map(feature => feature.id)
        .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')
        .map(Number)
        .filter(id => Number.isFinite(id))

      const clickedRegulatoryAreas = await getRegulatoryAreasByIds(config.mode, ids, searchQuery)

      if (clickedRegulatoryAreas.length === 0) {
        setClickedCoordinate(undefined)
        return
      }

      if (clickedRegulatoryAreas.length === 1) {
        // Tapping the map directly has no list to return to: clear any stale origin so closing
        // the details modal doesn't reopen a previous list/search sheet.
        setSelectedRegulatoryArea(clickedRegulatoryAreas[0])
        openRegulatoryAreaDetails(undefined)

        setActiveModal('REGULATORY_AREA_DETAILS_MODAL')
        setClickedCoordinate(undefined)
        zoomOnRegulatoryArea(clickedRegulatoryAreas[0])
        trackEvent({
          action: "Consultation d'une zone réglementaire",
          category: 'Consultation',
          name: `Consultation d'une zone réglementaire depuis la carte`
        })

        return
      }
      setSelectedRegulatoryArea(undefined)
      setIsolatedRegulatoryAreaId(undefined)
      setClickedFeaturesList(clickedRegulatoryAreas)
      setActiveModal('CLICKED_FEATURES_LIST_MODAL')
    },
    [
      config,
      mapRef,
      regulatoryAreaLayer.ids,
      searchQuery,
      setSelectedRegulatoryArea,
      setActiveModal,
      setClickedCoordinate,
      zoomOnRegulatoryArea,
      setClickedFeaturesList,
      trackEvent,
      openRegulatoryAreaDetails,
      setIsolatedRegulatoryAreaId
    ]
  )

  const onMapPress = (event: NativeSyntheticEvent<PressEvent | PressEventWithFeatures>) => {
    const coordinate = event.nativeEvent.lngLat
    const point = event.nativeEvent.point
    if (!coordinate || !point) {
      return
    }

    setClickedCoordinate(coordinate)

    // The first frame runs before this commit paints, the second after it: the cursor is on
    // screen before the feature query takes the thread.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolveClickedAreas(point))
    })
  }

  const searchByQuery = () => {
    setActiveModal(undefined)
    router.navigate('/search')
  }

  const onSwitchContext = () => {
    setRegulatoryAreaDetailsOrigin(undefined)
  }

  const closeRegulatoryAreaDetails = (origin: ModalType) => {
    if (!previousZoomAndBbox?.bbox) {
      return
    }

    const [lonA, latA, lonB, latB] = previousZoomAndBbox?.bbox
    cameraRef.current?.fitBounds([lonA, latA, lonB, latB], {
      duration: 200,
      easing: 'ease',
      zoom: previousZoomAndBbox?.zoom
    })
    // At once, not when the camera ends its move, so the list is not refetched for the zoomed area
    setSearchBbox(toBoundingBox(previousZoomAndBbox.bbox))

    setActiveModal(origin)
    setSelectedRegulatoryArea(undefined)
    setPreviousZoomAndBbox(undefined)
  }

  const showUserCoordinates = useCallback(async () => {
    if (userCoordinates) {
      setUserCoordinates(undefined)
      return
    }

    try {
      setUserCoordinates(await locateUser())
    } catch (_) {
      ToastAndroid.show('Impossible de récupérer votre localisation', ToastAndroid.SHORT)
    }
  }, [userCoordinates])

  useEffect(() => {
    async function initMatomo() {
      const os = `${getSystemName()} ${getSystemVersion()}`
      const model = getModel()
      const version = getVersion()
      const androidId = await getAndroidId()
      trackAppStart({
        userInfo: {
          androidId: androidId,
          appVersion: version,
          environment: ENV,
          model,
          os
        }
      })
    }

    initMatomo()
    // we intentionally leave the dependency array empty to run this effect only once on mount.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <MapLibreMap
      ref={mapRef}
      mapStyle={mapStyle}
      touchRotate={false}
      onRegionDidChange={onRegionDidChange}
      onPress={onMapPress}
    >
      <Images images={{ cursorIcon: require('@assets/images/cursor.png') }} />

      <LayerAnnotation id="clickedPoint" lngLat={clickedCoordinate ?? [0, 0]}>
        <Layer
          id="clickedPointLayer"
          type="symbol"
          layout={{
            'icon-allow-overlap': true,
            'icon-image': 'cursorIcon',
            'icon-size': 0.5,
            visibility: clickedCoordinate ? 'visible' : 'none'
          }}
        />
      </LayerAnnotation>
      <VectorSource
        key={regulatoryAreaByIdLayer.ids.source}
        id={regulatoryAreaByIdLayer.ids.source}
        tiles={[regulatoryAreaByIdLayer.tilesUrlTemplate]}
        minzoom={MIN_REGULATORY_TILE_ZOOM}
        maxzoom={MAX_REGULATORY_TILE_ZOOM}
      >
        <Layer
          type="line"
          afterId={regulatoryAreaByIdLayer.ids.fillLayer}
          layout={{ visibility: !!selectedRegulatoryArea || isolatedRegulatoryAreaId ? 'visible' : 'none' }}
          id={regulatoryAreaByIdLayer.ids.outlineLayer}
          source-layer={REGULATORY_AREAS_TILE_LAYER}
          filter={regulatoryAreaByIdLayer.filter}
          paint={{
            'line-color': OUTLINE_COLOR,
            'line-width': 3
          }}
        />
        <Layer
          type="fill"
          afterId={BASE_LAYER_ID}
          layout={{ visibility: !!selectedRegulatoryArea || isolatedRegulatoryAreaId ? 'visible' : 'none' }}
          id={regulatoryAreaByIdLayer.ids.fillLayer}
          source-layer={REGULATORY_AREAS_TILE_LAYER}
          filter={regulatoryAreaByIdLayer.filter}
          paint={{
            'fill-color': fillColorExpression,
            'fill-opacity': 0.3
          }}
        />
      </VectorSource>
      <VectorSource
        key={regulatoryAreaLayer.ids.source}
        id={regulatoryAreaLayer.ids.source}
        tiles={[regulatoryAreaLayer.tilesUrlTemplate]}
        minzoom={MIN_REGULATORY_TILE_ZOOM}
        maxzoom={MAX_REGULATORY_TILE_ZOOM}
      >
        <Layer
          type="line"
          afterId={regulatoryAreaLayer.ids.fillLayer}
          id={regulatoryAreaLayer.ids.outlineLayer}
          layout={{ 'line-sort-key': SORT_KEY, visibility: areRegulatoryAreasLayerVisible ? 'visible' : 'none' }}
          source-layer={REGULATORY_AREAS_TILE_LAYER}
          filter={regulatoryAreaLayer.filter}
          paint={{ 'line-color': OUTLINE_COLOR, 'line-width': 1 }}
        />
        <Layer
          type="fill"
          afterId={BASE_LAYER_ID}
          id={regulatoryAreaLayer.ids.fillLayer}
          layout={{ 'fill-sort-key': SORT_KEY, visibility: areRegulatoryAreasLayerVisible ? 'visible' : 'none' }}
          source-layer={REGULATORY_AREAS_TILE_LAYER}
          filter={regulatoryAreaLayer.filter}
          paint={{
            'fill-color': fillColorExpression,
            'fill-opacity': !!selectedRegulatoryArea || isolatedRegulatoryAreaId ? 0 : 0.3
          }}
        />
      </VectorSource>
      {isLocationEnabled && <UserLocation accuracy onPress={showUserCoordinates} />}
      <Camera
        ref={cameraRef}
        initialViewState={{
          center: CENTERED_ON_FRANCE,
          zoom: 4
        }}
        maxBounds={[-180, -90, 180, 90]}
      />

      <SafeAreaView style={styles.safeArea} pointerEvents="box-none">
        <View>
          <View style={styles.boutonsWrapper}>
            <SwitchContextButton onSwitch={onSwitchContext} />
            <View>
              <Link href="/settings" asChild onPress={() => setActiveModal(undefined)}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityState={{ disabled: false }}
                  style={StyleSheet.flatten([globalStyle.squareButton, { backgroundColor: 'white' }])}
                >
                  {isRefreshingSettingsData && (
                    <View style={[globalStyle.dot, { justifyContent: 'center' }]}>
                      <LoaderIcon tintColor="white" size="SMALL" />
                    </View>
                  )}
                  <Image source={require('@assets/icons/settings.svg')} style={globalStyle.iconNormal} />
                </Pressable>
              </Link>

              <Layers />
              <UserFeedback />
            </View>
          </View>
        </View>
        <View style={styles.bottomWrapper}>
          <LocationButton onLocate={handleLocate} />
          <BottomBar searchByQuery={searchByQuery} />
        </View>

        <SelectedRegulatoryAreas openRegulatoryAreaDetails={openRegulatoryAreaDetails} />
        <FilteredRegulatoryAreas openRegulatoryAreaDetails={openRegulatoryAreaDetails} />
        <RegulatoryAreaDetails onClose={closeRegulatoryAreaDetails} />
      </SafeAreaView>
      {isLocationEnabled && userCoordinates && (
        <UserCoordinatesTooltip coordinates={userCoordinates} closeMarker={() => setUserCoordinates(undefined)} />
      )}
      {/* Rendered last, above every on-map element (search bar, panels, tooltip); bottom panels are Modals so they stay above it */}
      {withOverlay && <View style={[globalStyle.overlay, styles.overlay]} />}
    </MapLibreMap>
  )
}

export default ENV === 'development' ? App : Sentry.wrap(App)

const styles = StyleSheet.create({
  bottomWrapper: {
    gap: Spacing.five
  },
  boutonsWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  overlay: {
    // Above the SafeAreaView (elevation 1) on Android
    elevation: 2,
    zIndex: 2
  },
  safeArea: {
    elevation: 1,
    flex: 1,
    gap: Spacing.three,
    justifyContent: 'space-between',
    maxWidth: MaxContentWidth,
    paddingBottom: Spacing.three,
    paddingHorizontal: Spacing.three
  }
})
