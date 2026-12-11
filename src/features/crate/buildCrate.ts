import { crateSources, sourceCollection } from '@/api/collections'
import { genres } from '@/api/genres'
import { search } from '@/api/ia'
import type { TrackStub } from '@/audio/player-context'
import { stubFromSearch } from '@/features/player/load'
import { CRATE_ROWS, decadeYears, drawKey, mulberry32, pickItems, planDraws, seedLabel, type CrateSpec } from './seed'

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
 * Builds a crate from a seed: the seed shares the slots between the chosen collections, then each
 * collection gives one random sample of all its matches (not just the first 10,000 that paging
 * reaches), and the seed picks records from those. One request per collection.
 */
export async function buildCrate(seed: number, spec: CrateSpec, signal?: AbortSignal): Promise<CrateRecord> {
  const rng = mulberry32(seed)
  const years = decadeYears(spec.decade)
  const genreKind = genres.find((g) => g.id === spec.genre)?.kind
  const draws = planDraws({ ...spec, collections: spec.collections.filter((id) => crateSources.some((c) => c.id === id)) }, rng)
  const samples = await Promise.all(
    draws.map(async (d, i) => {
      const c = crateSources.find((x) => x.id === d.collection)!
      const page = await search(
        {
          text: '',
          kind: c.kind,
          collection: sourceCollection(c.id),
          years,
          genre: c.kind === genreKind ? spec.genre : undefined,
          sort: 'random',
          shuffle: drawKey(seed, i),
          rows: CRATE_ROWS,
        },
        signal,
      )
      return page.items.map((item) => stubFromSearch(item, c.kind))
    }),
  )
  return { id: seedLabel(seed), seed, spec, items: pickItems(draws, samples, spec.size, rng), createdAt: Date.now() }
}
