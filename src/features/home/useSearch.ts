import { useCallback, useEffect, useRef, useState } from 'react'
import { DEEP_PAGING_LIMIT, search, type SearchItem, type SearchParams } from '@/api/ia'

const ROWS = 50

interface SearchState {
  key: string
  items: SearchItem[]
  total: number
  page: number
  loading: boolean
  error: string | null
}

const fresh = (key: string): SearchState => ({ key, items: [], total: 0, page: 0, loading: true, error: null })

/** Paged IA search. Results reset when the query changes; loadMore fetches the next page. */
export type SearchFilters = Pick<SearchParams, 'text' | 'kind' | 'collection' | 'genre' | 'years' | 'sort' | 'shuffle'>

export function useSearch(filters: SearchFilters) {
  const { text, kind, collection, genre, years, sort, shuffle } = filters
  const key = JSON.stringify([kind, collection, genre, years, sort, shuffle, text])
  const [stored, setStored] = useState<SearchState>(() => fresh(key))
  // State left over from a previous query is never shown.
  const state = stored.key === key ? stored : fresh(key)
  const keyRef = useRef(key)
  const busy = useRef(false)

  const fetchPage = useCallback(
    (page: number, signal?: AbortSignal) => {
      busy.current = true
      search({ text, kind, collection, genre, years, sort, shuffle, page, rows: ROWS }, signal)
        .then((res) => {
          if (keyRef.current !== key) return
          setStored((s) => {
            const prev = s.key === key && page > 1 ? s.items : []
            // De-duplicate in case IA's ordering shifts between pages.
            const seen = new Set(prev.map((i) => i.identifier))
            const items = [...prev, ...res.items.filter((i) => !seen.has(i.identifier))]
            return { key, items, total: res.total, page, loading: false, error: null }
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
    [key, text, kind, collection, genre, years, sort, shuffle],
  )

  useEffect(() => {
    keyRef.current = key
    const ctrl = new AbortController()
    fetchPage(1, ctrl.signal)
    return () => ctrl.abort()
  }, [key, fetchPage])

  const reachable = Math.min(state.total, DEEP_PAGING_LIMIT)
  const hasMore = !state.error && state.page > 0 && state.page * ROWS < reachable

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
