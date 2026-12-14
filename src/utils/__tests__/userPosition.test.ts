import type { GpsFix } from '../gpsFix'

type Listener = (fix: GpsFix) => void

const mockListeners = new Set<Listener>()
// MapLibre calls a new listener synchronously with its cached fix
let mockCachedFix: GpsFix | undefined

jest.mock('@maplibre/maplibre-react-native', () => ({
  LocationManager: {
    addListener: (listener: Listener) => {
      mockListeners.add(listener)
      if (mockCachedFix) listener(mockCachedFix)
    },
    removeListener: (listener: Listener) => mockListeners.delete(listener)
  }
}))

// eslint-disable-next-line import/first
import {
  FIX_TIMEOUT_MS,
  locateUserForCoordinates,
  locateUserToCenterMap,
  NoGpsFixError,
  PRECISE_FIX_WAIT_MS
} from '../userPosition'

const POSITION = { latitude: 44.8, longitude: -0.57 }
const STALE_MS = 10 * 60 * 1000

const makeFix = (accuracy: number, ageMs = 0): GpsFix => ({
  coords: { accuracy, ...POSITION },
  timestamp: Date.now() - ageMs
})

const emit = (accuracy: number, ageMs = 0) => {
  const fix = makeFix(accuracy, ageMs)
  mockListeners.forEach(listener => listener(fix))
}

const track = (promise: Promise<unknown>) => {
  const onSettled = jest.fn()
  promise.then(onSettled, onSettled)

  return onSettled
}

beforeEach(() => {
  jest.useFakeTimers()
  mockListeners.clear()
  mockCachedFix = undefined
})

afterEach(() => {
  jest.useRealTimers()
})

describe('locateUserForCoordinates', () => {
  it('resolves on a precise fix and stops listening', async () => {
    const promise = locateUserForCoordinates()
    emit(8)

    await expect(promise).resolves.toEqual(POSITION)
    expect(mockListeners.size).toBe(0)
  })

  it('holds out for a precise fix while the precise wait is running', async () => {
    const onSettled = track(locateUserForCoordinates())
    emit(300)

    await jest.advanceTimersByTimeAsync(PRECISE_FIX_WAIT_MS - 1)
    expect(onSettled).not.toHaveBeenCalled()
  })

  it('falls back on the last imprecise fix once the precise wait is over', async () => {
    const promise = locateUserForCoordinates()
    emit(300)

    await jest.advanceTimersByTimeAsync(PRECISE_FIX_WAIT_MS)
    await expect(promise).resolves.toEqual(POSITION)
    expect(mockListeners.size).toBe(0)
  })

  it('accepts the first imprecise fix arriving after the precise wait', async () => {
    const promise = locateUserForCoordinates()
    await jest.advanceTimersByTimeAsync(PRECISE_FIX_WAIT_MS + 1_000)
    emit(400)

    await expect(promise).resolves.toEqual(POSITION)
  })

  it('ignores a stale fix', async () => {
    const onSettled = track(locateUserForCoordinates())
    emit(8, STALE_MS)

    await jest.advanceTimersByTimeAsync(PRECISE_FIX_WAIT_MS + 1)
    expect(onSettled).not.toHaveBeenCalled()
  })

  it('rejects with diagnostics when no acceptable fix arrives in time', async () => {
    const promise = locateUserForCoordinates()
    const rejection = expect(promise).rejects.toBeInstanceOf(NoGpsFixError)
    emit(8, STALE_MS)

    await jest.advanceTimersByTimeAsync(FIX_TIMEOUT_MS)
    await rejection
    await expect(promise).rejects.toMatchObject({ diagnostics: { bestAccuracy: 8, fixCount: 1 } })
    expect(mockListeners.size).toBe(0)
  })
})

describe('locateUserToCenterMap', () => {
  it('resolves at once with a fresh cached fix, even imprecise, without searching', async () => {
    mockCachedFix = makeFix(300, 2_000)
    const onSearching = jest.fn()

    await expect(locateUserToCenterMap({ onSearching })).resolves.toEqual(POSITION)
    expect(onSearching).not.toHaveBeenCalled()
    expect(mockListeners.size).toBe(0)
  })

  it('searches when the cached fix is stale, then takes the next fresh one', async () => {
    mockCachedFix = makeFix(8, STALE_MS)
    const onSearching = jest.fn()
    const promise = locateUserToCenterMap({ onSearching })
    expect(onSearching).toHaveBeenCalledTimes(1)

    await jest.advanceTimersByTimeAsync(1_000)
    emit(120)
    await expect(promise).resolves.toEqual(POSITION)
  })
})
