// The only module that talks to archive.org or builds its URLs.
import { mediatypeFor } from '@/api/collections'
import { genreClause } from '@/api/genres'
import { IDENTIFIER_RE, parseMetadata, parseRelated, parseSearchResponse, searchError, type ItemDetails, type MediaKind, type SearchItem, type SearchPage } from '@/api/parse'

export * from '@/api/parse'

const BASE = 'https://archive.org'

/** advancedsearch refuses to return anything past this many results. */
export const DEEP_PAGING_LIMIT = 10_000

export interface SearchParams {
  text: string
  kind: MediaKind
  collection?: string
  page?: number
  rows?: number
  /** Inclusive year range, such as a decade. Items with no year are left out. */
  years?: [number, number]
  /** Default: relevance, or most downloaded when there is no text. */
  sort?: SortOrder
  /** With sort 'random': names the shuffle. The same key gives the same order; a new key, a fresh one. */
  shuffle?: string
  /** A genre id from `genres.ts`, matched against `subject`. */
  genre?: string
}

/**
 * - best: relevance with search text, most downloaded without
 * - popular: most downloaded
 * - added: newest uploads first
 * - oldest / newest: by year; items with no year are left out
 * - identifier: a stable order, so the same page number returns the same items
 * - random: a random sample of every match, not only the first 10,000 (see `shuffle`)
 */
export type SortOrder = 'best' | 'popular' | 'added' | 'oldest' | 'newest' | 'identifier' | 'random'

const SORTS: Record<Exclude<SortOrder, 'best'>, string> = {
  popular: 'downloads desc',
  added: 'addeddate desc',
  oldest: 'year asc',
  newest: 'year desc',
  identifier: 'identifier asc',
  random: 'random',
}

/** Brackets that would break the Lucene query if left unbalanced. Quotes are left alone for phrase search. */
function cleanText(text: string): string {
  return text.replace(/[()[\]{}\\]/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * IA caches each search URL, so `sort[]=random` repeats the same "random" set, and it rejects unknown
 * parameters, so a cache-buster cannot be added. A clause that excludes one identifier nobody uses
 * changes the URL without changing the matches: each key gets its own random draw from all of them.
 */
const shuffleClause = (key: string) => `NOT identifier:dig-shuffle-${key.toLowerCase().replace(/[^a-z0-9]/g, '') || '0'}`

export function buildSearchQuery({
  text,
  kind,
  collection,
  years,
  genre,
  sort,
  shuffle,
}: Pick<SearchParams, 'text' | 'kind' | 'collection' | 'years' | 'genre' | 'sort' | 'shuffle'>): string {
  const parts = [`mediatype:${mediatypeFor(kind, collection)}`]
  if (collection) parts.push(`collection:${collection}`)
  if (years) parts.push(`year:[${Math.trunc(years[0])} TO ${Math.trunc(years[1])}]`)
  // Sorting by year would otherwise start with every item that has none.
  else if (sort === 'oldest' || sort === 'newest') parts.push('year:[1 TO 3000]')
  const g = genreClause(genre)
  if (g) parts.push(`(${g})`)
  const t = cleanText(text)
  if (t) parts.push(`(${t})`)
  if (sort === 'random') parts.push(shuffleClause(shuffle ?? ''))
  return parts.join(' AND ')
}

export function searchUrl(params: SearchParams): string {
  const rows = params.rows ?? 50
  const page = params.page ?? 1
  const u = new URL(`${BASE}/advancedsearch.php`)
  u.searchParams.set('q', buildSearchQuery(params))
  for (const f of ['identifier', 'title', 'creator', 'year', 'date', 'mediatype']) u.searchParams.append('fl[]', f)
  const sort = params.sort ?? 'best'
  if (sort !== 'best') u.searchParams.append('sort[]', SORTS[sort])
  // With no search text, relevance means nothing, so show the most played first.
  else if (!cleanText(params.text)) u.searchParams.append('sort[]', SORTS.popular)
  u.searchParams.set('rows', String(rows))
  u.searchParams.set('page', String(page))
  u.searchParams.set('output', 'json')
  return u.toString()
}

const searchCache = new Map<string, SearchPage>()
const itemCache = new Map<string, ItemDetails>()

export async function search(params: SearchParams, signal?: AbortSignal): Promise<SearchPage> {
  const url = searchUrl(params)
  const cached = searchCache.get(url)
  if (cached) return cached
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`)
  const json: unknown = await res.json()
  const err = searchError(json)
  if (err) throw new Error(err.startsWith('[DEEP_PAGING]') ? 'No more results can be loaded for this search.' : 'Search failed.')
  const page = parseSearchResponse(json)
  searchCache.set(url, page)
  return page
}

const relatedCache = new Map<string, string[]>()

/** Items IA judges similar to this one (its "Related" panel): up to about six identifiers, often none. */
export async function related(identifier: string, signal?: AbortSignal): Promise<string[]> {
  const cached = relatedCache.get(identifier)
  if (cached) return cached
  const res = await fetch(`https://be-api.us.archive.org/mds/v1/get_related/all/${encodeURIComponent(identifier)}`, { signal })
  if (!res.ok) throw new Error(`Could not load related items (HTTP ${res.status})`)
  const ids = parseRelated(await res.json())
  relatedCache.set(identifier, ids)
  return ids
}

/** Search-result details for known identifiers, in the order given; ones that are not audio or video are dropped. */
export async function lookupItems(identifiers: string[], signal?: AbortSignal): Promise<SearchItem[]> {
  const ids = identifiers.filter((id) => IDENTIFIER_RE.test(id)).slice(0, 50)
  if (!ids.length) return []
  const u = new URL(`${BASE}/advancedsearch.php`)
  u.searchParams.set('q', `identifier:(${ids.map((id) => `"${id}"`).join(' OR ')}) AND mediatype:(audio OR movies OR etree)`)
  for (const f of ['identifier', 'title', 'creator', 'year', 'date', 'mediatype']) u.searchParams.append('fl[]', f)
  u.searchParams.set('rows', String(ids.length))
  u.searchParams.set('output', 'json')
  const url = u.toString()
  let page = searchCache.get(url)
  if (!page) {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`)
    page = parseSearchResponse(await res.json())
    searchCache.set(url, page)
  }
  const found = page.items
  return ids.flatMap((id) => found.find((i) => i.identifier === id) ?? [])
}

export async function getItem(identifier: string, signal?: AbortSignal): Promise<ItemDetails> {
  const cached = itemCache.get(identifier)
  if (cached) return cached
  const res = await fetch(`${BASE}/metadata/${encodeURIComponent(identifier)}`, { signal })
  if (!res.ok) throw new Error(`Could not load item (HTTP ${res.status})`)
  const item = parseMetadata(await res.json(), identifier)
  if (!item) throw new Error('Item not found.')
  itemCache.set(identifier, item)
  return item
}

/** Download/stream URL. Redirects to a dn* host that allows CORS. Filenames may contain folders. */
export function fileUrl(identifier: string, filename: string): string {
  return `${BASE}/download/${encodeURIComponent(identifier)}/${filename.split('/').map(encodeURIComponent).join('/')}`
}

export function thumbnailUrl(identifier: string): string {
  return `${BASE}/services/img/${encodeURIComponent(identifier)}`
}

export function itemPageUrl(identifier: string): string {
  return `${BASE}/details/${encodeURIComponent(identifier)}`
}

export interface FetchProgress {
  loaded: number
  /** From Content-Length, falling back to the size in the item's metadata. */
  total?: number
}

/**
 * Streams a file into memory, reporting progress. A simple request with no custom headers,
 * because IA's dn* hosts reject CORS preflight. `url` comes from `fileUrl` or `sources.ts`.
 */
export async function fetchUrlBody(url: string, onProgress: (p: FetchProgress) => void, signal?: AbortSignal, expectedSize?: number): Promise<Response> {
  const res = await fetch(url, { signal })
  if (!res.ok || !res.body) throw new Error(`Download failed (HTTP ${res.status})`)
  const header = Number(res.headers.get('content-length'))
  const total = header > 0 ? header : expectedSize
  let loaded = 0
  const counted = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength
        onProgress({ loaded, total })
        controller.enqueue(chunk)
      },
    }),
  )
  return new Response(counted, { headers: { 'content-type': res.headers.get('content-type') ?? 'application/octet-stream' } })
}
