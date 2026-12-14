import { LocationManager } from '@maplibre/maplibre-react-native'
import { isAcceptableFix, type FixPolicy, type GpsFix } from '@utils/gpsFix'

export type UserCoordinates = { latitude: number; longitude: number }

export type GpsDiagnostics = {
  fixCount: number
  bestAccuracy: number | null
  lastFixAgeMs: number | null
}

export class NoGpsFixError extends Error {
  constructor(readonly diagnostics: GpsDiagnostics) {
    super('No precise GPS fix available')
    this.name = 'NoGpsFixError'
  }
}

type LocateOptions = {
  // Called when no known fix is acceptable and a new one has to be awaited
  onSearching?: () => void
  timeoutMs?: number
}

// A cold GPS start without network (no A-GPS) can take a few minutes
export const FIX_TIMEOUT_MS = 120_000
// Displayed coordinates should be precise, but past this wait a fresh imprecise fix beats nothing
export const PRECISE_FIX_WAIT_MS = 15_000

// At the focus zoom a few hundred meters is below a pixel: any fresh fix centers the map
const TO_CENTER_MAP: FixPolicy = { preciseWaitMs: 0 }
const FOR_COORDINATES: FixPolicy = { preciseWaitMs: PRECISE_FIX_WAIT_MS }

export const locateUserToCenterMap = (options?: LocateOptions) => awaitFix(TO_CENTER_MAP, options)

export const locateUserForCoordinates = (options?: LocateOptions) => awaitFix(FOR_COORDINATES, options)

const toCoordinates = ({ coords }: GpsFix): UserCoordinates => ({
  latitude: coords.latitude,
  longitude: coords.longitude
})

function awaitFix(
  policy: FixPolicy,
  { onSearching, timeoutMs = FIX_TIMEOUT_MS }: LocateOptions = {}
): Promise<UserCoordinates> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()
    const diagnostics: GpsDiagnostics = { bestAccuracy: null, fixCount: 0, lastFixAgeMs: null }
    let lastFix: GpsFix | undefined
    let isSettled = false

    const isAcceptable = (fix: GpsFix) => isAcceptableFix(fix, policy, Date.now() - startedAt)

    // The last fix seen may become acceptable once the precise wait is over
    const preciseWaitTimer = setTimeout(() => {
      if (lastFix && isAcceptable(lastFix)) accept(lastFix)
    }, policy.preciseWaitMs)

    const timeoutTimer = setTimeout(() => {
      diagnostics.lastFixAgeMs = lastFix ? Date.now() - lastFix.timestamp : null
      settle(() => reject(new NoGpsFixError(diagnostics)))
    }, timeoutMs)

    function settle(done: () => void) {
      if (isSettled) return
      isSettled = true
      clearTimeout(preciseWaitTimer)
      clearTimeout(timeoutTimer)
      LocationManager.removeListener(onFix)
      done()
    }

    function accept(fix: GpsFix) {
      settle(() => resolve(toCoordinates(fix)))
    }

    function record(fix: GpsFix) {
      const { accuracy } = fix.coords
      diagnostics.fixCount += 1
      if (accuracy !== null && Number.isFinite(accuracy)) {
        diagnostics.bestAccuracy = Math.min(diagnostics.bestAccuracy ?? accuracy, accuracy)
      }
      lastFix = fix
    }

    function onFix(fix: GpsFix) {
      record(fix)
      if (isAcceptable(fix)) accept(fix)
    }

    // MapLibre calls a new listener synchronously with its cached fix, if it has one
    LocationManager.addListener(onFix)
    if (!isSettled) onSearching?.()
  })
}
