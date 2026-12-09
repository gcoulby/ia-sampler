import type { MediaKind } from '@/api/ia'
import type { TrackStub } from '@/audio/player-context'

/** A library entry: one item, pinned to the file that was playing when it was saved. */
export interface SavedItem {
  key: string
  identifier: string
  title: string
  creator?: string
  year?: number
  kind: MediaKind
  thumbnailUrl?: string
  /** Path of the saved file within the item; absent if the item had no files loaded yet. */
  file?: string
  savedAt: number
  tags: string[]
}

export const MAX_TAG_LENGTH = 30

export function savedKey(identifier: string, file?: string): string {
  return file ? `${identifier}/${file}` : identifier
}

/** Trims, drops empties and overlong tags, and removes case-insensitive duplicates, keeping the first spelling. */
export function normaliseTags(tags: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    const tag = raw.trim().replace(/\s+/g, ' ')
    const lower = tag.toLowerCase()
    if (!tag || tag.length > MAX_TAG_LENGTH || seen.has(lower)) continue
    seen.add(lower)
    out.push(tag)
  }
  return out
}

/** Splits typed text on commas, so "breaks, drums" adds two tags. */
export function parseTagInput(text: string): string[] {
  return normaliseTags(text.split(','))
}

export function newSavedItem(track: TrackStub, file: string | undefined, now = Date.now()): SavedItem {
  return {
    key: savedKey(track.identifier, file),
    identifier: track.identifier,
    title: track.title,
    creator: track.creator,
    year: track.year,
    kind: track.kind,
    thumbnailUrl: track.thumbnailUrl,
    file,
    savedAt: now,
    tags: [],
  }
}

/** Newest first. */
export function sortSaved(items: SavedItem[]): SavedItem[] {
  return [...items].sort((a, b) => b.savedAt - a.savedAt)
}

/** Matches text against title, creator, file name and tags; a tag filter must match exactly (ignoring case). */
export function filterSaved(items: readonly SavedItem[], text: string, tag: string | null): SavedItem[] {
  const q = text.trim().toLowerCase()
  const t = tag?.toLowerCase()
  return items.filter((i) => {
    if (t && !i.tags.some((x) => x.toLowerCase() === t)) return false
    if (!q) return true
    return [i.title, i.creator, i.file, i.identifier, ...i.tags].some((f) => f?.toLowerCase().includes(q))
  })
}

/** Every tag in use, most used first, then alphabetical. */
export function allTags(items: readonly SavedItem[]): string[] {
  const counts = new Map<string, { tag: string; n: number }>()
  for (const i of items)
    for (const tag of i.tags) {
      const k = tag.toLowerCase()
      const c = counts.get(k)
      if (c) c.n++
      else counts.set(k, { tag, n: 1 })
    }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((c) => c.tag)
}

/** Player stub that plays only the saved file, so next/previous move between saved entries. */
export function stubFromSaved(item: SavedItem): TrackStub {
  return {
    identifier: item.identifier,
    title: item.title,
    creator: item.creator,
    year: item.year,
    kind: item.kind,
    thumbnailUrl: item.thumbnailUrl,
    onlyFile: item.file,
  }
}
