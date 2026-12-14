import { isAcceptableFix, isFresh, isUsableFix, MAX_FIX_ACCURACY_METERS, MAX_FIX_AGE_MS, type GpsFix } from '../gpsFix'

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

describe('isFresh', () => {
  it('accepts a timestamp up to the max age', () => {
    expect(isFresh(NOW - MAX_FIX_AGE_MS, NOW)).toBe(true)
  })

  it('rejects an older timestamp', () => {
    expect(isFresh(NOW - MAX_FIX_AGE_MS - 1, NOW)).toBe(false)
  })
})

describe('isAcceptableFix', () => {
  const policy = { preciseWaitMs: 15_000 }

  it('accepts a precise fix at once', () => {
    expect(isAcceptableFix(fix(8, 1_000), policy, 0, NOW)).toBe(true)
  })

  it('refuses an imprecise fix while the precise wait is running', () => {
    expect(isAcceptableFix(fix(300, 1_000), policy, 14_999, NOW)).toBe(false)
  })

  it('accepts an imprecise fix once the precise wait is over', () => {
    expect(isAcceptableFix(fix(300, 1_000), policy, 15_000, NOW)).toBe(true)
  })

  it('accepts an imprecise fix at once without precise wait', () => {
    expect(isAcceptableFix(fix(300, 1_000), { preciseWaitMs: 0 }, 0, NOW)).toBe(true)
  })

  it('never accepts a stale fix', () => {
    expect(isAcceptableFix(fix(8, MAX_FIX_AGE_MS + 1), { preciseWaitMs: 0 }, 60_000, NOW)).toBe(false)
  })
})
