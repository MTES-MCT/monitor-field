import { LocationManager } from '@maplibre/maplibre-react-native'
import { isUsableFix, type GpsFix } from '@utils/gpsFix'
import * as Location from 'expo-location'
import { ToastAndroid } from 'react-native'

export type UserCoordinates = { latitude: number; longitude: number }

// A cold GPS start without network (no A-GPS) can take a few minutes
export const FIX_TIMEOUT_MS = 120_000

const toCoordinates = (fix: GpsFix): UserCoordinates => ({
  latitude: fix.coords.latitude,
  longitude: fix.coords.longitude
})

// The default Balanced accuracy relies on Wi-Fi/cell networks and does not work offline
const requestHighAccuracyFix = () =>
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }).catch(() => undefined)

export function locateUser(timeoutMs: number = FIX_TIMEOUT_MS): Promise<UserCoordinates> {
  return new Promise((resolve, reject) => {
    let isSettled = false
    const timer = setTimeout(() => settle(() => reject(new Error('No precise GPS fix available'))), timeoutMs)

    function settle(complete: () => void) {
      if (isSettled) return
      isSettled = true
      clearTimeout(timer)
      LocationManager.removeListener(onPosition)
      complete()
    }

    function onPosition(fix: GpsFix) {
      if (isUsableFix(fix)) settle(() => resolve(toCoordinates(fix)))
    }

    // Settles at once with the cached MapLibre position if usable, otherwise on the next usable reading
    LocationManager.addListener(onPosition)
    if (isSettled) return

    ToastAndroid.show('Recherche du signal GPS…', ToastAndroid.SHORT)
    // The expo-location high-accuracy request settle
    requestHighAccuracyFix().then(fix => fix && onPosition(fix))
  })
}
