import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { lookupItems, related } from '@/api/ia'
import { isOpenverse } from '@/api/openverse'
import type { TrackStub } from '@/audio/player-context'
import { useLibrary } from '@/features/library/useLibrary'
import { stubFromSearch } from '@/features/player/load'
import { useSamples } from '@/features/samplelog/useSamples'

export interface Suggestions {
  /** The saved or sampled record the suggestions are like. */
  seed?: { identifier: string; title: string }
  items: TrackStub[]
  loading: boolean
  /** More than one record to suggest from, so `another` can change something. */
  canChange: boolean
  /** Picks another record from the library and suggests things like that. */
  another: () => void
}

const SHOW = 6
/** Records to try before giving up: IA has related items for many records, not all. */
const TRIES = 4

/**
 * Suggestions on Home: items IA judges similar to one record from the library (saved or sampled),
 * picked at random each time. Openverse tracks have no related items, so they are never picked.
 */
export function useSuggestions(enabled: boolean): Suggestions {
  const library = useLibrary()
  const samples = useSamples()
  const seeds = useMemo(() => {
    const byId = new Map<string, string>()
    for (const r of [...samples.entries, ...library.items]) if (!isOpenverse(r.identifier)) byId.set(r.identifier, r.title)
    return [...byId].map(([identifier, title]) => ({ identifier, title }))
  }, [library.items, samples.entries])
  // Read when a round starts, so saving a suggestion does not reshuffle the list under your thumb.
  const seedsRef = useRef(seeds)
  useEffect(() => {
    seedsRef.current = seeds
  }, [seeds])
  const ready = enabled && library.loaded && samples.loaded && seeds.length > 0
  const [round, setRound] = useState(0)
  // `round` names the request a result answers; while they differ, the next one is loading.
  const [state, setState] = useState<{ round: number; seed?: Suggestions['seed']; items: TrackStub[] }>({ round: -1, items: [] })
  const lastSeed = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!ready) return
    const ctrl = new AbortController()
    const known = new Set(seedsRef.current.map((s) => s.identifier))
    // A random order, avoiding the record shown last time when there is a choice.
    const order = [...seedsRef.current].sort(() => Math.random() - 0.5)
    if (order.length > 1 && order[0]?.identifier === lastSeed.current) order.push(order.shift()!)
    ;(async () => {
      for (const seed of order.slice(0, TRIES)) {
        const ids = (await related(seed.identifier, ctrl.signal)).filter((id) => !known.has(id))
        if (ids.length < 2) continue
        const items = (await lookupItems(ids, ctrl.signal)).slice(0, SHOW).map((i) => stubFromSearch(i, 'audio'))
        if (items.length < 2) continue
        lastSeed.current = seed.identifier
        setState({ round, seed, items })
        return
      }
      setState({ round, items: [] })
    })().catch(() => {
      // Suggestions are a nicety: on failure the section just stays away.
      if (!ctrl.signal.aborted) setState({ round, items: [] })
    })
    return () => ctrl.abort()
  }, [ready, round])

  const another = useCallback(() => setRound((r) => r + 1), [])
  if (!ready) return { items: [], loading: false, canChange: false, another }
  // While another is loading, the last list stays out of the way.
  const loading = state.round !== round
  return { seed: loading ? undefined : state.seed, items: loading ? [] : state.items, loading, canChange: seeds.length > 1, another }
}
