export const MAX_FIX_AGE_MS = 30_000
export const MAX_FIX_ACCURACY_METERS = 50

export type GpsFix = {
  coords: { latitude: number; longitude: number; accuracy: number | null }
  timestamp: number
}

// How long to hold out for a precise fix before any fresh one is good enough
export type FixPolicy = { preciseWaitMs: number }

const isPrecise = (accuracy: number | null): boolean =>
  accuracy !== null && Number.isFinite(accuracy) && accuracy <= MAX_FIX_ACCURACY_METERS

export const isFresh = (timestamp: number, now: number): boolean => now - timestamp <= MAX_FIX_AGE_MS

export function isUsableFix(fix: GpsFix | null | undefined, now: number = Date.now()): fix is GpsFix {
  return !!fix && isPrecise(fix.coords.accuracy) && isFresh(fix.timestamp, now)
}

export function isAcceptableFix(fix: GpsFix, policy: FixPolicy, elapsedMs: number, now: number = Date.now()): boolean {
  if (!isFresh(fix.timestamp, now)) return false

  return isPrecise(fix.coords.accuracy) || elapsedMs >= policy.preciseWaitMs
}
