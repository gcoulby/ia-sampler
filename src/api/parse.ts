// Defensive parsing for Internet Archive responses. Every field is uploader-written,
// optional, and may arrive as a string, a number or an array. Nothing here throws.

export type MediaKind = 'audio' | 'movies'

export interface SearchItem {
  identifier: string
  title: string
  creator?: string
  year?: number
  mediatype?: string
}

export interface SearchPage {
  total: number
  items: SearchItem[]
}

export interface IaFile {
  name: string
  format: string
  size?: number
  /** Duration in seconds, when IA knows it. */
  length?: number
  source: 'original' | 'derivative' | 'metadata' | 'other'
  /** For a derivative, the file it was made from. */
  original?: string
}

export interface ItemDetails {
  identifier: string
  title: string
  creator?: string
  year?: number
  mediatype?: string
  files: IaFile[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** First non-empty string from a string, number or array of either. */
export function asText(v: unknown): string | undefined {
  if (Array.isArray(v)) {
    for (const x of v) {
      const t = asText(x)
      if (t) return t
    }
    return undefined
  }
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v === 'string') {
    const t = v.trim()
    return t || undefined
  }
  return undefined
}

/** Pulls a plausible four-digit year out of values like 1927, "1927-03-01", "ca. 1930", "1920s". */
export function parseYear(...candidates: unknown[]): number | undefined {
  for (const c of candidates) {
    const t = asText(c)
    const m = t?.match(/(?:^|\D)(1[89]\d\d|20\d\d)(?!\d)/)
    if (m) return Number(m[1])
  }
  return undefined
}

/** Parses IA lengths, which come as seconds ("181.27") or clock time ("03:01", "1:02:03"). */
export function parseLength(v: unknown): number | undefined {
  const t = asText(v)
  if (!t) return undefined
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Number(t)
    return n > 0 ? n : undefined
  }
  if (/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(t)) {
    const n = t.split(':').reduce((acc, part) => acc * 60 + Number(part), 0)
    return n > 0 ? n : undefined
  }
  return undefined
}

function parseSize(v: unknown): number | undefined {
  const t = asText(v)
  if (!t || !/^\d+$/.test(t)) return undefined
  return Number(t)
}

export function parseSearchResponse(json: unknown): SearchPage {
  const response = isRecord(json) && isRecord(json.response) ? json.response : undefined
  const docs = response && Array.isArray(response.docs) ? response.docs : []
  const items: SearchItem[] = []
  for (const d of docs) {
    if (!isRecord(d)) continue
    const identifier = asText(d.identifier)
    if (!identifier) continue
    items.push({
      identifier,
      title: asText(d.title) ?? identifier,
      creator: asText(d.creator),
      year: parseYear(d.year, d.date),
      mediatype: asText(d.mediatype),
    })
  }
  const total = response && typeof response.numFound === 'number' ? response.numFound : items.length
  return { total, items }
}

/** IA identifiers use only these characters; anything else is not one, and is not put into a query. */
export const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/

/** Identifiers from IA's related-items service (`get_related`), in its order, valid and distinct. */
export function parseRelated(json: unknown): string[] {
  const hits = isRecord(json) && isRecord(json.hits) && Array.isArray(json.hits.hits) ? json.hits.hits : []
  const ids: string[] = []
  for (const h of hits) {
    const id = isRecord(h) ? asText(h._id) : undefined
    if (id && IDENTIFIER_RE.test(id) && !ids.includes(id)) ids.push(id)
  }
  return ids
}

/** IA reports errors such as DEEP_PAGING as `{ error: "..." }` with HTTP 200. */
export function searchError(json: unknown): string | undefined {
  return isRecord(json) ? asText(json.error) : undefined
}

export function parseMetadata(json: unknown, fallbackIdentifier: string): ItemDetails | undefined {
  if (!isRecord(json)) return undefined
  const meta = isRecord(json.metadata) ? json.metadata : {}
  const identifier = asText(meta.identifier) ?? fallbackIdentifier
  const rawFiles = Array.isArray(json.files) ? json.files : []
  if (!rawFiles.length && !Object.keys(meta).length) return undefined // IA returns {} for unknown items
  const files: IaFile[] = []
  for (const f of rawFiles) {
    if (!isRecord(f)) continue
    const name = asText(f.name)
    if (!name) continue
    const src = asText(f.source)
    files.push({
      name,
      format: asText(f.format) ?? '',
      size: parseSize(f.size),
      length: parseLength(f.length),
      source: src === 'original' || src === 'derivative' || src === 'metadata' ? src : 'other',
      original: asText(f.original),
    })
  }
  return {
    identifier,
    title: asText(meta.title) ?? identifier,
    creator: asText(meta.creator),
    year: parseYear(meta.year, meta.date),
    mediatype: asText(meta.mediatype),
    files,
  }
}

const audioStreamFormats = ['VBR MP3', '128Kbps MP3', '64Kbps MP3', 'MP3', 'Ogg Vorbis']
const videoStreamFormats = ['h.264 IA', 'h.264', '512Kb MPEG4', 'MPEG4']

function formatRank(f: IaFile, formats: string[]): number {
  const i = formats.indexOf(f.format)
  return i === -1 ? Infinity : i
}

/**
 * Files that can be streamed in the browser, best first. Items often hold several
 * (album tracks, or alternative transfers of one 78), so callers get the whole list.
 */
export function playableFiles(files: IaFile[], kind: MediaKind): IaFile[] {
  const formats = kind === 'movies' ? videoStreamFormats : audioStreamFormats
  const ext = kind === 'movies' ? /\.mp4$/i : /\.(mp3|ogg)$/i
  const candidates = files.filter((f) => formatRank(f, formats) !== Infinity || ext.test(f.name))
  // Within an item, keep only the best available format so each recording appears once.
  const best = Math.min(...candidates.map((f) => formatRank(f, formats)))
  const chosen = Number.isFinite(best) ? candidates.filter((f) => formatRank(f, formats) === best) : candidates
  return chosen.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
}

/** Infers audio or video from IA's mediatype, falling back to the files present. */
export function kindOf(item: ItemDetails): MediaKind {
  if (item.mediatype === 'movies') return 'movies'
  if (item.mediatype === 'audio') return 'audio'
  return playableFiles(item.files, 'audio').length ? 'audio' : 'movies'
}

const audioExt = /\.(flac|wav|wave|aiff?|mp3|ogg|oga|opus|m4a|shn|wma)$/i
const videoExt = /\.(mp4|m4v|mpe?g|mov|avi|mkv|ogv|webm|wmv)$/i
const losslessExt = /\.(flac|wav|wave|aiff?|shn)$/i

export interface DownloadOption extends IaFile {
  /** The uploaded file the others were made from. */
  isOriginal: boolean
  lossless: boolean
}

/**
 * The files of one recording that are worth downloading, best first: the uploaded original,
 * then lossless copies (IA often makes a FLAC from a WAV), then the rest by size.
 * Follows each file's `original` link back to its root, so it works from any derivative.
 */
export function downloadOptions(files: IaFile[], fileName: string, kind: MediaKind): DownloadOption[] {
  const byName = new Map(files.map((f) => [f.name, f]))
  const rootOf = (name: string): string => {
    const seen = new Set<string>()
    let cur = name
    for (;;) {
      const next = byName.get(cur)?.original
      if (!next || seen.has(next) || !byName.has(next)) return cur
      seen.add(cur)
      cur = next
    }
  }
  const root = rootOf(fileName)
  const media = kind === 'movies' ? videoExt : audioExt
  const options = files
    .filter((f) => media.test(f.name) && rootOf(f.name) === root)
    .map((f) => ({ ...f, isOriginal: f.name === root && f.source === 'original', lossless: losslessExt.test(f.name) }))
  return options.sort((a, b) => Number(b.isOriginal) - Number(a.isOriginal) || Number(b.lossless) - Number(a.lossless) || (b.size ?? 0) - (a.size ?? 0))
}

/** Human file size, as IA items run from a few KB to several GB. */
export function formatBytes(n: number | undefined): string {
  if (n === undefined) return 'size unknown'
  if (n < 1000) return `${n} B`
  const units = ['KB', 'MB', 'GB']
  let v = n / 1000
  let i = 0
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000
    i++
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}
