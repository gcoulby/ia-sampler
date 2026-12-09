import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

interface CrateDB extends DBSchema {
  /** Waveform peaks, keyed by `v2:${identifier}/${filename}` (see peaksKey). */
  peaks: { key: string; value: Float32Array }
}

let dbPromise: Promise<IDBPDatabase<CrateDB>> | null = null

export function db(): Promise<IDBPDatabase<CrateDB>> {
  dbPromise ??= openDB<CrateDB>('crate', 1, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) d.createObjectStore('peaks')
    },
  })
  return dbPromise
}

export async function getCachedPeaks(key: string): Promise<Float32Array | undefined> {
  try {
    return await (await db()).get('peaks', key)
  } catch {
    return undefined // private browsing or storage disabled: just recompute
  }
}

export async function putCachedPeaks(key: string, peaks: Float32Array): Promise<void> {
  try {
    await (await db()).put('peaks', peaks, key)
  } catch {
    // Caching is an optimisation; ignore failures.
  }
}
