// Openverse (api.openverse.org): Creative Commons audio from Freesound and Wikimedia Commons.
// The only module that builds Openverse URLs. Checked live on 2026-12-11:
// - The API and the Freesound and Commons media hosts send CORS headers and answer Range requests.
// - Jamendo's media host sends its CORS header only some of the time (its cache ignores Origin), so
//   its tracks fail at random in the CORS-mode audio element. Openverse's Jamendo is left out; IA's
//   own Jamendo albums collection plays reliably.
// - Anonymous use allows 100 requests a minute and 1,000 a day, at most 20 results a page and
//   240 results a search (12 pages), so results are cached and nothing is fetched unasked.
// - Wikimedia files are often Ogg, Opus, FLAC or WAV, which iOS may not play. Commons makes an
//   MP3 copy of each under /transcoded/, which is what plays; the original is offered on download.

const API = 'https://api.openverse.org/v1/audio/'

/** Tracks from Openverse carry this prefix on their identifier, so saves, crates and the log can tell them apart. */
export const OV_PREFIX = 'ov:'
export const isOpenverse = (identifier: string) => identifier.startsWith(OV_PREFIX)
const ovId = (identifier: string) => identifier.slice(OV_PREFIX.length)

/** Openverse caps anonymous searches at this many results. */
export const OV_RESULT_CAP = 240
export const OV_PAGE_SIZE = 20

/** Choices in the Collection picker. `source` is Openverse's own name (comma-separated for several). */
export const openverseSources = [
  { id: 'ov:all', label: 'All Openverse', kind: 'audio' as const, group: 'Openverse (Creative Commons)', source: 'freesound,wikimedia_audio' },
  { id: 'ov:freesound', label: 'Freesound', kind: 'audio' as const, group: 'Openverse (Creative Commons)', source: 'freesound' },
  { id: 'ov:wikimedia_audio', label: 'Wikimedia Commons', kind: 'audio' as const, group: 'Openverse (Creative Commons)', source: 'wikimedia_audio' },
]

/** any: every licence; commercial: may be used commercially; free: public domain (CC0 or the Public Domain Mark). */
export type LicenceFilter = 'any' | 'commercial' | 'free'

/** What the app keeps of an Openverse audio record. Every field is checked: the response is untrusted. */
export interface OvAudio {
  id: string
  title: string
  creator?: string
  /** The file as uploaded (may be WAV, FLAC or Ogg). */
  url: string
  filetype?: string
  filesize?: number
  /** Seconds. */
  duration?: number
  /** Openverse's licence code, such as "by-nc", "cc0" or "pdm". */
  license: string
  licenseVersion?: string
  /** The page on Freesound or Commons. */
  landingUrl?: string
  source?: string
  thumbnail?: string
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)
const httpsUrl = (v: unknown) => {
  const s = str(v)
  return s && s.startsWith('https://') ? s : undefined
}

export function parseOvAudio(raw: unknown): OvAudio | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = str(r.id)
  const url = httpsUrl(r.url)
  if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !url) return null
  const ms = num(r.duration)
  return {
    id,
    title: str(r.title) ?? 'Untitled',
    creator: str(r.creator),
    url,
    filetype: str(r.filetype)?.toLowerCase(),
    filesize: num(r.filesize),
    duration: ms ? ms / 1000 : undefined,
    license: str(r.license)?.toLowerCase() ?? 'unknown',
    licenseVersion: str(r.license_version),
    landingUrl: httpsUrl(r.foreign_landing_url),
    source: str(r.source),
    thumbnail: httpsUrl(r.thumbnail),
  }
}

export interface OvPage {
  items: OvAudio[]
  /** Matches Openverse admits to, at most OV_RESULT_CAP. */
  total: number
  pageCount: number
}

export function parseOvSearch(raw: unknown): OvPage {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const items = (Array.isArray(r.results) ? r.results : []).map(parseOvAudio).filter((a): a is OvAudio => !!a)
  const total = Math.min(num(r.result_count) ?? items.length, OV_RESULT_CAP)
  return { items, total, pageCount: Math.min(num(r.page_count) ?? 1, Math.ceil(OV_RESULT_CAP / OV_PAGE_SIZE)) }
}

export function ovSearchUrl({ text, source, licence, page }: { text: string; source?: string; licence: LicenceFilter; page: number }): string {
  const u = new URL(API)
  if (text.trim()) u.searchParams.set('q', text.trim())
  if (source) u.searchParams.set('source', source)
  if (licence === 'commercial') u.searchParams.set('license_type', 'commercial')
  if (licence === 'free') u.searchParams.set('license', 'cc0,pdm')
  u.searchParams.set('page_size', String(OV_PAGE_SIZE))
  u.searchParams.set('page', String(page))
  return u.toString()
}

const searchCache = new Map<string, OvPage>()
/** Records seen in search results, so playing one needs no further request. */
const audioCache = new Map<string, OvAudio>()

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal })
  if (res.status === 429) throw new Error('Openverse is limiting requests. Try again in a minute.')
  if (!res.ok) throw new Error(`Openverse failed (HTTP ${res.status})`)
  return res.json()
}

export async function ovSearch(params: Parameters<typeof ovSearchUrl>[0], signal?: AbortSignal): Promise<OvPage> {
  const url = ovSearchUrl(params)
  const cached = searchCache.get(url)
  if (cached) return cached
  const page = parseOvSearch(await getJson(url, signal))
  for (const a of page.items) audioCache.set(a.id, a)
  searchCache.set(url, page)
  return page
}

/** One record, from search results already seen or from the API (as for a saved track). */
export async function ovAudio(identifier: string, signal?: AbortSignal): Promise<OvAudio> {
  const id = ovId(identifier)
  const cached = audioCache.get(id)
  if (cached) return cached
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Track not found.')
  const a = parseOvAudio(await getJson(`${API}${id}/`, signal))
  if (!a) throw new Error('Track not found.')
  audioCache.set(id, a)
  return a
}

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'

/** What plays: the file itself, or for a non-MP3 file on Commons, Commons' own MP3 copy of it. */
export function ovStreamUrl(a: OvAudio): string {
  if (a.url.startsWith(COMMONS) && !a.url.toLowerCase().endsWith('.mp3')) {
    const path = a.url.slice(COMMONS.length)
    return `${COMMONS}transcoded/${path}/${path.split('/').pop()}.mp3`
  }
  return a.url
}

/** A file name for the player and for saving, from the title and the file type. */
export function ovFileName(a: OvAudio): string {
  const ext = a.filetype === 'mp32' ? 'mp3' : a.filetype
  const base = a.title.replace(/[/\\]/g, '-')
  return ext && !base.toLowerCase().endsWith(`.${ext}`) ? `${base}.${ext}` : base
}

/** "CC BY-NC 4.0", "CC0", "Public Domain Mark". */
export function licenceLabel(license: string, version?: string): string {
  if (license === 'cc0') return 'CC0'
  if (license === 'pdm') return 'Public Domain Mark'
  if (license === 'unknown') return 'Licence unknown'
  return `CC ${license.toUpperCase()}${version ? ` ${version}` : ''}`
}

/** CC0 and the Public Domain Mark need no clearance; everything else needs checking. */
export const isPublicDomain = (license: string) => license === 'cc0' || license === 'pdm'

/** Openverse's own page for a track: sync, so the sample log export can link to it. */
export const ovPageUrl = (identifier: string) => `https://openverse.org/audio/${encodeURIComponent(ovId(identifier))}`

/** Openverse's artwork endpoint (usually missing for Freesound and Commons; the artwork fallback covers it). */
export const ovThumbnailUrl = (identifier: string) => `${API}${encodeURIComponent(ovId(identifier))}/thumb/`
