// Pure crate logic: a seeded PRNG decides how many records come from each collection, and
// which items to take from each collection's random sample. Same seed and samples in, same crate out.

/** Size of the random sample fetched from each collection in a crate. */
export const CRATE_ROWS = 50
export const DEFAULT_CRATE_SIZE = 16

/** Decades offered as filters, by first year. */
export const DECADES = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]

export interface CrateSpec {
  collections: string[]
  /** First year of a decade, such as 1970, or null for any year. */
  decade: number | null
  size: number
  /** A genre id; it applies to the collections of its own kind. Missing on crates from before genres. */
  genre?: string
}

/** mulberry32: small, fast and good enough for shuffling records. Returns values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function newSeed(random: () => number = Math.random): number {
  return Math.floor(random() * 2 ** 32) >>> 0
}

/** Short text form for display, such as "1f3k9z". */
export function seedLabel(seed: number): string {
  return (seed >>> 0).toString(36)
}

export function decadeYears(decade: number | null): [number, number] | undefined {
  return decade === null ? undefined : [decade, decade + 9]
}

export interface Draw {
  collection: string
  /** How many items to take from this collection's random sample. */
  take: number
  /** Slot of the first item from this collection, used to keep the crate in drawn order. */
  order: number
}

/**
 * Chooses a collection for each slot, with equal weight, so a small collection is not drowned
 * by a huge one. Slots that land on the same collection are merged.
 */
export function planDraws(spec: CrateSpec, rng: () => number): Draw[] {
  if (!spec.collections.length) return []
  const draws = new Map<string, Draw>()
  for (let slot = 0; slot < spec.size; slot++) {
    const collection = spec.collections[Math.floor(rng() * spec.collections.length)]
    const d = draws.get(collection)
    if (d) d.take++
    else draws.set(collection, { collection, take: 1, order: slot })
  }
  return [...draws.values()].sort((a, b) => a.order - b.order)
}

/** The shuffle key for one draw of a crate: unique to the seed and the draw. */
export const drawKey = (seed: number, index: number) => `${seedLabel(seed)}x${index}`

/**
 * Takes the planned number of distinct items from each sample, at random. If one runs short
 * (a small collection), the shortfall is filled from what the others have left.
 */
export function pickItems<T extends { identifier: string }>(draws: Draw[], pages: T[][], size: number, rng: () => number): T[] {
  const taken = new Set<string>()
  const picked: T[] = []
  const leftovers: T[] = []
  draws.forEach((d, i) => {
    const pool = shuffle((pages[i] ?? []).filter((x) => !taken.has(x.identifier)), rng)
    let n = 0
    for (const item of pool) {
      if (taken.has(item.identifier)) continue
      if (n < d.take) {
        taken.add(item.identifier)
        picked.push(item)
        n++
      } else leftovers.push(item)
    }
  })
  for (const item of shuffle(leftovers, rng)) {
    if (picked.length >= size) break
    if (taken.has(item.identifier)) continue
    taken.add(item.identifier)
    picked.push(item)
  }
  return picked.slice(0, size)
}

/** Fisher–Yates on a copy. */
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
