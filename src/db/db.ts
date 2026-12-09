import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { CrateRecord } from '@/features/crate/buildCrate'
import type { SavedItem } from '@/features/library/saved'
import type { SampleEntry } from '@/features/samplelog/samples'

interface CrateDB extends DBSchema {
  /** Waveform peaks, keyed by `v2:${identifier}/${filename}` (see peaksKey). */
  peaks: { key: string; value: Float32Array }
  /** Library entries, keyed by savedKey(identifier, file). */
  saved: { key: string; value: SavedItem }
  /** Generated crates with their identifier lists, keyed by seed label. */
  crates: { key: string; value: CrateRecord; indexes: { createdAt: number } }
  /** Sample log entries, keyed by id; several may share an identifier. */
  samples: { key: string; value: SampleEntry }
}

let dbPromise: Promise<IDBPDatabase<CrateDB>> | null = null

export function db(): Promise<IDBPDatabase<CrateDB>> {
  // Named 'crate' from before the app was renamed Rummage. Keep it: renaming would orphan existing data.
  dbPromise ??= openDB<CrateDB>('crate', 4, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) d.createObjectStore('peaks')
      if (oldVersion < 2) d.createObjectStore('saved', { keyPath: 'key' })
      if (oldVersion < 3) d.createObjectStore('crates', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      if (oldVersion < 4) d.createObjectStore('samples', { keyPath: 'id' })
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

/** How many past crates to keep. */
const KEEP_CRATES = 30

/** Newest first. */
export async function getRecentCrates(): Promise<CrateRecord[]> {
  return (await (await db()).getAllFromIndex('crates', 'createdAt')).reverse()
}

/** Stores a crate and drops the oldest beyond KEEP_CRATES. */
export async function putCrate(crate: CrateRecord): Promise<void> {
  const d = await db()
  await d.put('crates', crate)
  const keys = await d.getAllKeysFromIndex('crates', 'createdAt')
  await Promise.all(keys.slice(0, Math.max(0, keys.length - KEEP_CRATES)).map((k) => d.delete('crates', k)))
}

export async function getAllSamples(): Promise<SampleEntry[]> {
  return (await db()).getAll('samples')
}

export async function putSample(entry: SampleEntry): Promise<void> {
  await (await db()).put('samples', entry)
}

export async function deleteSample(id: string): Promise<void> {
  await (await db()).delete('samples', id)
}
