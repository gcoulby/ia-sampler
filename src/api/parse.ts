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
