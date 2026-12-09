// The only module that talks to archive.org or builds its URLs.
import { parseMetadata, parseSearchResponse, searchError, type ItemDetails, type MediaKind, type SearchPage } from '@/api/parse'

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
  /**
   * 'identifier' gives a stable order, so the same page number returns the same items (crates rely on it).
   * Default: relevance, or most downloaded when there is no text.
   */
  sort?: 'identifier'
}

/** Brackets that would break the Lucene query if left unbalanced. Quotes are left alone for phrase search. */
function cleanText(text: string): string {
  return text.replace(/[()[\]{}\\]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function buildSearchQuery({ text, kind, collection, years }: Pick<SearchParams, 'text' | 'kind' | 'collection' | 'years'>): string {
  const parts = [`mediatype:${kind}`]
  if (collection) parts.push(`collection:${collection}`)
  if (years) parts.push(`year:[${Math.trunc(years[0])} TO ${Math.trunc(years[1])}]`)
  const t = cleanText(text)
  if (t) parts.push(`(${t})`)
  return parts.join(' AND ')
}

export function searchUrl(params: SearchParams): string {
  const rows = params.rows ?? 50
  const page = params.page ?? 1
  const u = new URL(`${BASE}/advancedsearch.php`)
  u.searchParams.set('q', buildSearchQuery(params))
  for (const f of ['identifier', 'title', 'creator', 'year', 'date', 'mediatype']) u.searchParams.append('fl[]', f)
  if (params.sort === 'identifier') u.searchParams.append('sort[]', 'identifier asc')
  // With no search text, relevance means nothing, so show the most played first.
  else if (!cleanText(params.text)) u.searchParams.append('sort[]', 'downloads desc')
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
