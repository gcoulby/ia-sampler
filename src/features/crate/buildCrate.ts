import { crateSources, sourceCollection } from '@/api/collections'
import { genres } from '@/api/genres'
import { search } from '@/api/ia'
import { openverseSources, ovSearch } from '@/api/openverse'
import type { TrackStub } from '@/audio/player-context'
import { stubFromOpenverse, stubFromSearch } from '@/features/player/load'
import { DIG_TERMS } from './digTerms'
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
 * reaches), and the seed picks records from those. One request per collection, or a few for an
 * Openverse source (see `openverseSample`). Genre and decade apply only to Internet Archive sources.
 */
export async function buildCrate(seed: number, spec: CrateSpec, signal?: AbortSignal): Promise<CrateRecord> {
  const rng = mulberry32(seed)
  const years = decadeYears(spec.decade)
  const genreKind = genres.find((g) => g.id === spec.genre)?.kind
  const draws = planDraws({ ...spec, collections: spec.collections.filter((id) => crateSources.some((c) => c.id === id)) }, rng)
  const samples = await Promise.all(
    draws.map(async (d, i) => {
      const c = crateSources.find((x) => x.id === d.collection)!
      const ov = openverseSources.find((o) => o.id === c.id)
      if (ov) return openverseSample(ov.source, d.take, rng(), signal)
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

/**
 * A random sample from an Openverse source. With no random sort and a 240-result cap, it searches a
 * few random sampling words (about one per six records wanted, so a crate is not all bells) and a
 * random one of the first three pages of each, falling back to the first page if that one is short.
 */
async function openverseSample(source: string, take: number, r: number, signal?: AbortSignal): Promise<TrackStub[]> {
  const rng = mulberry32(Math.floor(r * 2 ** 32))
  const count = Math.min(4, Math.max(1, Math.ceil(take / 3)))
  const terms = new Set<string>()
  while (terms.size < count) terms.add(DIG_TERMS[Math.floor(rng() * DIG_TERMS.length)])
  const pages = await Promise.all(
    [...terms].map(async (text) => {
      const page = 1 + Math.floor(rng() * 3)
      const res = await ovSearch({ text, source, licence: 'any', page }, signal).catch((err: unknown) => {
        if (page === 1 || signal?.aborted) throw err
        return { items: [] }
      })
      if (res.items.length >= 5 || page === 1) return res.items
      return (await ovSearch({ text, source, licence: 'any', page: 1 }, signal)).items
    }),
  )
  return pages.flat().map(stubFromOpenverse)
}
