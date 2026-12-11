import { useCallback, useEffect, useRef, useState } from 'react'
import { DEEP_PAGING_LIMIT, search, type SearchParams } from '@/api/ia'
import { OV_RESULT_CAP, OV_PAGE_SIZE, openverseSources, ovSearch, type LicenceFilter } from '@/api/openverse'
import type { TrackStub } from '@/audio/player-context'
import { DIG_TERMS } from '@/features/crate/digTerms'
import { stubFromOpenverse, stubFromSearch } from '@/features/player/load'

const ROWS = 50

interface SearchState {
  key: string
  items: TrackStub[]
  total: number
  page: number
  /** Pages the source will serve: IA stops at 10,000 results, Openverse at 240. */
  pageCount: number
  /** With nothing typed, the word an Openverse search was dealt (see `dealtTerm`). */
  dealt?: string
  loading: boolean
  error: string | null
}

const fresh = (key: string): SearchState => ({ key, items: [], total: 0, page: 0, pageCount: 0, loading: true, error: null })

/** Where Home searches: every source, the Internet Archive, or one Openverse source (by id). */
export type SourceId = 'all' | 'ia' | (typeof openverseSources)[number]['id']

/**
 * The filters on Home. Collection, genre, years and sort apply to the Internet Archive only (with
 * "All sources", collection and sort narrow its part); the licence applies to Openverse only.
 */
export type SearchFilters = Pick<SearchParams, 'text' | 'kind' | 'collection' | 'genre' | 'years' | 'sort' | 'shuffle'> & {
  source: SourceId
  licence?: LicenceFilter
}

interface Page {
  items: TrackStub[]
  total: number
  pageCount: number
  dealt?: string
}

/**
 * Openverse has no random order and, with nothing typed, always offers the same 240 tracks. Browsing
 * it searches a word dealt from the shuffle key instead, so each shuffle reaches a different 240.
 */
export function dealtTerm(shuffle: string): string {
  let h = 0
  for (const ch of shuffle) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return DIG_TERMS[h % DIG_TERMS.length]
}

async function fetchOpenverse(f: SearchFilters, source: string, page: number, signal?: AbortSignal): Promise<Page> {
  const dealt = f.text ? undefined : dealtTerm(f.shuffle ?? '')
  const res = await ovSearch({ text: f.text || dealt!, source, licence: f.licence ?? 'any', page }, signal)
  return { items: res.items.map(stubFromOpenverse), total: res.total, pageCount: res.pageCount, dealt }
}

async function fetchArchive(f: SearchFilters, page: number, signal?: AbortSignal): Promise<Page> {
  const res = await search({ ...f, page, rows: ROWS }, signal)
  return { items: res.items.map((i) => stubFromSearch(i, f.kind)), total: res.total, pageCount: Math.ceil(Math.min(res.total, DEEP_PAGING_LIMIT) / ROWS) }
}

/** Spreads `b` evenly through `a`, so neither source sits in one block. */
export function interleave<T>(a: T[], b: T[]): T[] {
  const total = a.length + b.length
  const step = total / Math.max(1, b.length)
  const out: T[] = []
  let ai = 0
  let bi = 0
  for (let i = 0; i < total; i++) {
    if (bi < b.length && (ai >= a.length || i >= Math.floor(step * (bi + 0.5)))) out.push(b[bi++])
    else out.push(a[ai++])
  }
  return out
}

/** Pages Openverse can serve to an anonymous client. */
const OV_PAGES = OV_RESULT_CAP / OV_PAGE_SIZE

async function fetchResults(f: SearchFilters, page: number, signal?: AbortSignal): Promise<Page> {
  const ov = openverseSources.find((s) => s.id === f.source)
  if (ov) return fetchOpenverse(f, ov.source, page, signal)
  if (f.source === 'ia') return fetchArchive(f, page, signal)
  // Everything: the archive (narrowed by collection, if one is picked), mixed with all of Openverse
  // for audio. Openverse is the smaller part and more often rate-limited, so its failure leaves the
  // archive's results showing. Genre and decade cannot apply to Openverse, so they are left out.
  const all = { ...f, genre: undefined, years: undefined }
  const both = f.kind === 'audio' && page <= OV_PAGES
  const [ia, cc] = await Promise.all([
    fetchArchive(all, page, signal),
    both ? fetchOpenverse(all, openverseSources.map((s) => s.source).join(','), page, signal).catch(() => undefined) : undefined,
  ])
  if (!cc) return ia
  return { items: interleave(ia.items, cc.items), total: ia.total + cc.total, pageCount: Math.max(ia.pageCount, cc.pageCount), dealt: cc.dealt }
}

/** Paged search. Results reset when the query changes; loadMore fetches the next page. */
export function useSearch(filters: SearchFilters) {
  const { source, text, kind, collection, genre, years, sort, shuffle, licence } = filters
  const key = JSON.stringify([source, kind, collection, genre, years, sort, shuffle, licence, text])
  const [stored, setStored] = useState<SearchState>(() => fresh(key))
  // State left over from a previous query is never shown.
  const state = stored.key === key ? stored : fresh(key)
  const keyRef = useRef(key)
  const busy = useRef(false)

  const fetchPage = useCallback(
    (page: number, signal?: AbortSignal) => {
      busy.current = true
      fetchResults({ source, text, kind, collection, genre, years, sort, shuffle, licence }, page, signal)
        .then((res) => {
          if (keyRef.current !== key) return
          setStored((s) => {
            const prev = s.key === key && page > 1 ? s.items : []
            // De-duplicate in case the ordering shifts between pages.
            const seen = new Set(prev.map((i) => i.identifier))
            const items = [...prev, ...res.items.filter((i) => !seen.has(i.identifier))]
            return { key, items, total: res.total, page, pageCount: res.pageCount, dealt: res.dealt, loading: false, error: null }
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
    [key, source, text, kind, collection, genre, years, sort, shuffle, licence],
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
