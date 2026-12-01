export const MAX_FIX_AGE_MS = 30_000
export const MAX_FIX_ACCURACY_METERS = 50

export type GpsFix = {
  coords: { latitude: number; longitude: number; accuracy: number | null }
  timestamp: number
}

const isPrecise = (accuracy: number | null): boolean =>
  accuracy !== null && Number.isFinite(accuracy) && accuracy <= MAX_FIX_ACCURACY_METERS

const isFresh = (timestamp: number, now: number): boolean => now - timestamp <= MAX_FIX_AGE_MS

export function isUsableFix(fix: GpsFix | null | undefined, now: number = Date.now()): fix is GpsFix {
  return !!fix && isPrecise(fix.coords.accuracy) && isFresh(fix.timestamp, now)
}
