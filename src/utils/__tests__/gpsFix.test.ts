import { isUsableFix, MAX_FIX_ACCURACY_METERS, MAX_FIX_AGE_MS, type GpsFix } from '../gpsFix'

const NOW = 1_700_000_000_000

const fix = (accuracy: number | null, ageMs: number): GpsFix => ({
  coords: { accuracy, latitude: 47.7, longitude: -3.3 },
  timestamp: NOW - ageMs
})

describe('isUsableFix', () => {
  it('accepts a fresh and precise fix', () => {
    expect(isUsableFix(fix(8, 1_000), NOW)).toBe(true)
  })

  it('accepts a fix at the age and accuracy limits', () => {
    expect(isUsableFix(fix(MAX_FIX_ACCURACY_METERS, MAX_FIX_AGE_MS), NOW)).toBe(true)
  })

  it('rejects a stale cached fix', () => {
    expect(isUsableFix(fix(8, MAX_FIX_AGE_MS + 1), NOW)).toBe(false)
    expect(isUsableFix(fix(8, 3 * 60 * 60 * 1000), NOW)).toBe(false)
  })

  it('rejects an imprecise (network based) fix', () => {
    expect(isUsableFix(fix(MAX_FIX_ACCURACY_METERS + 1, 0), NOW)).toBe(false)
    expect(isUsableFix(fix(2_000, 0), NOW)).toBe(false)
  })

  it('rejects a fix without accuracy', () => {
    expect(isUsableFix(fix(null, 0), NOW)).toBe(false)
    expect(isUsableFix(fix(Number.NaN, 0), NOW)).toBe(false)
  })

  it('rejects a missing fix', () => {
    expect(isUsableFix(undefined, NOW)).toBe(false)
    expect(isUsableFix(null, NOW)).toBe(false)
  })
})
