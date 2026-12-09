import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SavedItem } from '@/features/library/saved'

interface CrateDB extends DBSchema {
  /** Waveform peaks, keyed by `v2:${identifier}/${filename}` (see peaksKey). */
  peaks: { key: string; value: Float32Array }
  /** Library entries, keyed by savedKey(identifier, file). */
  saved: { key: string; value: SavedItem }
}

let dbPromise: Promise<IDBPDatabase<CrateDB>> | null = null

export function db(): Promise<IDBPDatabase<CrateDB>> {
  dbPromise ??= openDB<CrateDB>('crate', 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) d.createObjectStore('peaks')
      if (oldVersion < 2) d.createObjectStore('saved', { keyPath: 'key' })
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

export async function getAllSaved(): Promise<SavedItem[]> {
  return (await db()).getAll('saved')
}

export async function putSaved(item: SavedItem): Promise<void> {
  await (await db()).put('saved', item)
}

export async function deleteSaved(key: string): Promise<void> {
  await (await db()).delete('saved', key)
}
