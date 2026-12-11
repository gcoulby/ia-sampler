import { fileUrl, getItem, kindOf, playableFiles, thumbnailUrl, type MediaKind, type SearchItem } from '@/api/ia'
import { isOpenverse, isPublicDomain, licenceLabel, ovAudio, ovFileName, ovStreamUrl, OV_PREFIX, type OvAudio } from '@/api/openverse'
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

const SOURCE_LABELS: Record<string, string> = { freesound: 'Freesound', wikimedia_audio: 'Wikimedia Commons', jamendo: 'Jamendo' }

export function stubFromOpenverse(a: OvAudio): TrackStub {
  return { identifier: `${OV_PREFIX}${a.id}`, title: a.title, creator: a.creator, kind: 'audio', thumbnailUrl: a.thumbnail }
}

async function loadOpenverse(stub: TrackStub): Promise<Track> {
  const a = await ovAudio(stub.identifier)
  return {
    ...stub,
    title: a.title,
    creator: a.creator ?? stub.creator,
    kind: 'audio',
    // One file per record. Its name is what saves and the sample log pin to.
    files: [{ name: ovFileName(a), streamUrl: ovStreamUrl(a), length: a.duration }],
    rights: {
      licence: licenceLabel(a.license, a.licenseVersion),
      publicDomain: isPublicDomain(a.license),
      sourceLabel: SOURCE_LABELS[a.source ?? ''] ?? 'Openverse',
      pageUrl: a.landingUrl,
    },
  }
}

/** Narrows to the pinned file, or keeps them all if it has gone from the item. */
function pinned<T extends { name: string }>(files: T[], only: string | undefined): T[] {
  const match = only ? files.filter((f) => f.name === only) : []
  return match.length ? match : files
}

export async function loadTrack(stub: TrackStub): Promise<Track> {
  if (isOpenverse(stub.identifier)) return loadOpenverse(stub)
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
