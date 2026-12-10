import { collections } from '@/api/collections'
import { genres } from '@/api/genres'
import { search } from '@/api/ia'
import type { TrackStub } from '@/audio/player-context'
import { stubFromSearch } from '@/features/player/load'
import { CRATE_ROWS, decadeYears, mulberry32, pickItems, planPages, seedLabel, type CrateSpec } from './seed'

export interface CrateRecord {
  /** Seed label; also the IndexedDB key. */
  id: string
  seed: number
  spec: CrateSpec
  /** Stored so reopening never depends on IA's index staying the same. */
  items: TrackStub[]
  createdAt: number
}

/**
 * Builds a crate from a seed: counts each collection's matches, lets the seed pick pages
 * (identifier order, so pages are stable), then lets it pick records from those pages.
 */
export async function buildCrate(seed: number, spec: CrateSpec, signal?: AbortSignal): Promise<CrateRecord> {
  const rng = mulberry32(seed)
  const years = decadeYears(spec.decade)
  const chosen = collections.filter((c) => spec.collections.includes(c.id))
  const genreKind = genres.find((g) => g.id === spec.genre)?.kind
  const base = (c: (typeof chosen)[number]) => ({
    text: '',
    kind: c.kind,
    collection: c.id,
    years,
    genre: c.kind === genreKind ? spec.genre : undefined,
    sort: 'identifier' as const,
  })

  const counts = await Promise.all(chosen.map(async (c) => [c.id, (await search({ ...base(c), rows: 1 }, signal)).total] as const))
  const draws = planPages(spec, Object.fromEntries(counts), rng)
  const pages = await Promise.all(
    draws.map(async (d) => {
      const c = chosen.find((x) => x.id === d.collection)!
      return (await search({ ...base(c), rows: CRATE_ROWS, page: d.page }, signal)).items.map((item) => stubFromSearch(item, c.kind))
    }),
  )
  return { id: seedLabel(seed), seed, spec, items: pickItems(draws, pages, spec.size, rng), createdAt: Date.now() }
}
