import { fileUrl, getItem, kindOf, playableFiles, thumbnailUrl, type MediaKind, type SearchItem } from '@/api/ia'
import type { Track, TrackStub } from '@/audio/player-context'

export function stubFromSearch(item: SearchItem, fallbackKind: MediaKind): TrackStub {
  return {
    identifier: item.identifier,
    title: item.title,
    creator: item.creator,
    year: item.year,
    kind: item.mediatype === 'movies' || item.mediatype === 'audio' ? item.mediatype : fallbackKind,
    thumbnailUrl: thumbnailUrl(item.identifier),
  }
}

/** Narrows to the pinned file, or keeps them all if it has gone from the item. */
function pinned<T extends { name: string }>(files: T[], only: string | undefined): T[] {
  const match = only ? files.filter((f) => f.name === only) : []
  return match.length ? match : files
}

export async function loadTrack(stub: TrackStub): Promise<Track> {
  const item = await getItem(stub.identifier)
  const kind = kindOf(item)
  return {
    ...stub,
    // Prefer the item's own metadata, but keep the search result's values if it has none.
    title: item.title !== item.identifier ? item.title : stub.title,
    creator: item.creator ?? stub.creator,
    year: item.year ?? stub.year,
    kind,
    files: pinned(playableFiles(item.files, kind), stub.onlyFile).map((f) => ({
      name: f.name,
      streamUrl: fileUrl(item.identifier, f.name),
      length: f.length,
    })),
  }
}
