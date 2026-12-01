import { LocationManager } from '@maplibre/maplibre-react-native'
import { isUsableFix, type GpsFix } from '@utils/gpsFix'
import { ToastAndroid } from 'react-native'

export type UserCoordinates = { latitude: number; longitude: number }

// A cold GPS start without network (no A-GPS) can take a few minutes
export const FIX_TIMEOUT_MS = 120_000

const toCoordinates = (fix: GpsFix): UserCoordinates => ({
  latitude: fix.coords.latitude,
  longitude: fix.coords.longitude
})

export function locateUser(timeoutMs: number = FIX_TIMEOUT_MS): Promise<UserCoordinates> {
  return new Promise((resolve, reject) => {
    let isLocated = false
    const timer = setTimeout(() => {
      stopListening()
      reject(new Error('No precise GPS fix available'))
    }, timeoutMs)

    function stopListening() {
      clearTimeout(timer)
      LocationManager.removeListener(onPosition)
    }

    function onPosition(fix: GpsFix) {
      if (!isUsableFix(fix)) return
      isLocated = true
      stopListening()
      resolve(toCoordinates(fix))
    }

    // Called synchronously with MapLibre's cached position if it has one
    LocationManager.addListener(onPosition)
    if (!isLocated) ToastAndroid.show('Recherche du signal GPS…', ToastAndroid.SHORT)
  })
}
