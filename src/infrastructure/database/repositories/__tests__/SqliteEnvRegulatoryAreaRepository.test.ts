import type { DB, Scalar, Transaction } from '@op-engineering/op-sqlite'
import { buildEnvArea } from '@domain/useCases/regulatoryAreas/__tests__/fakes'
import { createSqliteEnvRegulatoryAreaRepository } from '../SqliteEnvRegulatoryAreaRepository'

jest.mock('@utils/sentryLogger', () => ({ logSentryError: jest.fn() }))

const INSERT = /INSERT OR REPLACE INTO env_regulatory_areas/
const SELECT_IDS = /SELECT id FROM env_regulatory_areas/

type FlakyDbOptions = {
  /** Ids whose first insert throws. */
  failOnce?: number[]
  /** Transactions (by index) that SQLite rolls back without op-sqlite reporting it. */
  silentlyRolledBack?: number[]
}

/** op-sqlite is native: a minimal in-memory stand-in that can reproduce the failures seen on devices. */
function createFlakyDb({ failOnce = [], silentlyRolledBack = [] }: FlakyDbOptions = {}) {
  const stored = new Set<number>()
  const pendingFailures = new Set(failOnce)
  let transactionCount = 0

  const execute = async (sql: string, params: Scalar[] = []) => {
    if (INSERT.test(sql)) {
      const id = Number(params[0])

      if (pendingFailures.delete(id)) {
        throw new Error('disk I/O error')
      }

      stored.add(id)
    }

    if (SELECT_IDS.test(sql)) {
      return { rows: [...stored].map(id => ({ id })) }
    }

    return { rows: [{ count: stored.size }] }
  }

  const db = {
    execute,
    transaction: async (fn: (tx: Transaction) => Promise<void>) => {
      const index = transactionCount++
      const before = new Set(stored)

      await fn({ execute } as unknown as Transaction)

      if (silentlyRolledBack.includes(index)) {
        stored.clear()
        before.forEach(id => stored.add(id))
      }
    }
  } as unknown as DB

  return {
    db,
    stored,
    get transactionCount() {
      return transactionCount
    }
  }
}

const buildAreas = (count: number) => Array.from({ length: count }, (_, index) => buildEnvArea(index + 1))

describe('SqliteEnvRegulatoryAreaRepository.replaceAll', () => {
  it('inserts the areas in several small transactions', async () => {
    const flakyDb = createFlakyDb()

    await createSqliteEnvRegulatoryAreaRepository(flakyDb.db).replaceAll(buildAreas(250))

    expect(flakyDb.stored.size).toBe(250)
    expect(flakyDb.transactionCount).toBe(3)
  })

  it('retries the inserts that failed', async () => {
    const { db, stored } = createFlakyDb({ failOnce: [2, 5] })

    await createSqliteEnvRegulatoryAreaRepository(db).replaceAll(buildAreas(5))

    expect([...stored].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })

  it('re-inserts the rows of a transaction rolled back without any error', async () => {
    const { db, stored } = createFlakyDb({ silentlyRolledBack: [1] })

    await createSqliteEnvRegulatoryAreaRepository(db).replaceAll(buildAreas(250))

    expect(stored.size).toBe(250)
  })
})
