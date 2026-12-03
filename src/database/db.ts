import { openAsync, type DB } from '@op-engineering/op-sqlite'

import { migrateDatabase } from './db.migrations'
import { DATABASE_NAME } from './db.schema'

let databasePromise: Promise<DB> | null = null

async function createDatabase() {
  const db = await openAsync({ name: DATABASE_NAME })

  await db.execute('PRAGMA journal_mode = WAL')
  await db.execute('PRAGMA foreign_keys = ON')
  await db.execute('PRAGMA synchronous = NORMAL')
  // op-sqlite bundles its own SQLite, which looks for a temp directory in /var/tmp, /usr/tmp, /tmp
  // or $TMPDIR, none of which an Android app can write to on every version. SQLite then fails
  // with "disk I/O error" as soon as it needs a temp file, e.g. a statement journal for a large
  // row inside a transaction. Keeping temp data in memory removes the need for that directory.
  await db.execute('PRAGMA temp_store = MEMORY')
  await migrateDatabase(db)

  return db
}

export function getDatabase() {
  if (!databasePromise) {
    databasePromise = createDatabase()
  }

  return databasePromise
}

export async function closeDatabase() {
  const db = await getDatabase()
  await db.closeAsync()
  databasePromise = null
}
