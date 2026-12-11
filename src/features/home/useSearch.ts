import { useCallback, useEffect, useRef, useState } from 'react'
import { DEEP_PAGING_LIMIT, search, type SearchParams } from '@/api/ia'
import { openverseSources, ovSearch, type LicenceFilter } from '@/api/openverse'
import type { TrackStub } from '@/audio/player-context'
import { stubFromOpenverse, stubFromSearch } from '@/features/player/load'

const ROWS = 50

interface SearchState {
  key: string
  items: TrackStub[]
  total: number
  page: number
  /** Pages the source will serve: IA stops at 10,000 results, Openverse at 240. */
  pageCount: number
  loading: boolean
  error: string | null
}

const fresh = (key: string): SearchState => ({ key, items: [], total: 0, page: 0, pageCount: 0, loading: true, error: null })

/** The filters on Home. A collection from `openverseSources` searches Openverse instead of IA. */
export type SearchFilters = Pick<SearchParams, 'text' | 'kind' | 'collection' | 'genre' | 'years' | 'sort' | 'shuffle'> & { licence?: LicenceFilter }

interface Page {
  items: TrackStub[]
  total: number
  pageCount: number
}

async function fetchResults(f: SearchFilters, page: number, signal?: AbortSignal): Promise<Page> {
  const ov = openverseSources.find((s) => s.id === f.collection)
  if (ov) {
    const res = await ovSearch({ text: f.text, source: ov.source, licence: f.licence ?? 'any', page }, signal)
    return { items: res.items.map(stubFromOpenverse), total: res.total, pageCount: res.pageCount }
  }
  const res = await search({ ...f, page, rows: ROWS }, signal)
  return { items: res.items.map((i) => stubFromSearch(i, f.kind)), total: res.total, pageCount: Math.ceil(Math.min(res.total, DEEP_PAGING_LIMIT) / ROWS) }
}

/** Paged search. Results reset when the query changes; loadMore fetches the next page. */
export function useSearch(filters: SearchFilters) {
  const { text, kind, collection, genre, years, sort, shuffle, licence } = filters
  const key = JSON.stringify([kind, collection, genre, years, sort, shuffle, licence, text])
  const [stored, setStored] = useState<SearchState>(() => fresh(key))
  // State left over from a previous query is never shown.
  const state = stored.key === key ? stored : fresh(key)
  const keyRef = useRef(key)
  const busy = useRef(false)

  const fetchPage = useCallback(
    (page: number, signal?: AbortSignal) => {
      busy.current = true
      fetchResults({ text, kind, collection, genre, years, sort, shuffle, licence }, page, signal)
        .then((res) => {
          if (keyRef.current !== key) return
          setStored((s) => {
            const prev = s.key === key && page > 1 ? s.items : []
            // De-duplicate in case the ordering shifts between pages.
            const seen = new Set(prev.map((i) => i.identifier))
            const items = [...prev, ...res.items.filter((i) => !seen.has(i.identifier))]
            return { key, items, total: res.total, page, pageCount: res.pageCount, loading: false, error: null }
          })
        })
        .catch((err: unknown) => {
          if (signal?.aborted || keyRef.current !== key) return
          setStored((s) => ({ ...s, key, loading: false, error: err instanceof Error ? err.message : 'Search failed.' }))
        })
        .finally(() => {
          if (keyRef.current === key) busy.current = false
        })
    },
    [key, text, kind, collection, genre, years, sort, shuffle, licence],
  )

  useEffect(() => {
    keyRef.current = key
    const ctrl = new AbortController()
    fetchPage(1, ctrl.signal)
    return () => ctrl.abort()
  }, [key, fetchPage])

  const hasMore = !state.error && state.page > 0 && state.page < state.pageCount

  const loadMore = useCallback(() => {
    if (busy.current || !hasMore) return
    setStored((s) => ({ ...s, loading: true }))
    fetchPage(state.page + 1)
  }, [hasMore, fetchPage, state.page])

  const retry = useCallback(() => {
    setStored((s) => ({ ...s, loading: true, error: null }))
    fetchPage(state.page + 1)
  }, [fetchPage, state.page])

  return { ...state, hasMore, loadMore, retry }
}
