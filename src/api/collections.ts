import { openverseSources } from '@/api/openverse'
import type { MediaKind } from '@/api/parse'

export interface Collection {
  id: string
  label: string
  kind: MediaKind
  group: string
}

/**
 * Collections to filter by, first one is the default. These are shortcuts, not limits: "All" searches
 * every audio or video item on IA. Each was checked on 2026-12-09: it exists, holds items of
 * its kind, and a random sample of items had public, playable files. Tune after use.
 */
export const collections: Collection[] = [
  // Audio
  { id: 'the-vinyl-box', label: 'The Vinyl Box', kind: 'audio', group: 'Records' },
  { id: 'album_recordings', label: 'LP Records', kind: 'audio', group: 'Records' },
  { id: 'unlockedrecordings', label: 'Unlocked Recordings', kind: 'audio', group: 'Records' },
  { id: '78rpm', label: '78 RPM', kind: 'audio', group: 'Records' },
  { id: 'georgeblood', label: 'George Blood 78s', kind: 'audio', group: 'Records' },
  { id: '78rpm_bostonpubliclibrary', label: 'Boston 78s', kind: 'audio', group: 'Records' },
  { id: 'vinyl_bostonpubliclibrary', label: 'Boston LPs', kind: 'audio', group: 'Records' },
  { id: 'vinyl_archive-of-contemporary-music-records', label: 'ARC LPs', kind: 'audio', group: 'Records' },
  { id: 'cylindertransfer', label: 'Cylinders', kind: 'audio', group: 'Records' },
  { id: 'edison-recordings', label: 'Edison Recordings', kind: 'audio', group: 'Records' },
  { id: '78rpm_nsfa', label: 'Australian 78s', kind: 'audio', group: 'Records' },
  { id: '78rpm_bowling_green', label: 'Bowling Green 78s', kind: 'audio', group: 'Records' },
  { id: 'bop-street-records', label: 'Bop Street Records', kind: 'audio', group: 'Records' },
  { id: 'recycledrecords', label: 'Recycled Records', kind: 'audio', group: 'Records' },
  { id: 'archiveofcontemporarymusic', label: 'ARChive of Contemporary Music', kind: 'audio', group: 'Records' },

  { id: 'hiphopmixtapes', label: 'Hip Hop Mixtapes', kind: 'audio', group: 'Tapes' },
  { id: 'cassettetapes', label: 'Cassettes', kind: 'audio', group: 'Tapes' },
  { id: 'cassettetaperecordings', label: 'Unlabelled Cassettes', kind: 'audio', group: 'Tapes' },
  { id: 'teamdirtysouth', label: 'Dirty South Mixtapes', kind: 'audio', group: 'Tapes' },
  { id: 'spanish-speaking-hip-hop', label: 'Hispanic Hip Hop', kind: 'audio', group: 'Tapes' },

  { id: 'davidwnivenjazz', label: 'Early Jazz', kind: 'audio', group: 'Styles' },
  { id: 'crucialriddm_music', label: 'Jamaica and Reggae', kind: 'audio', group: 'Styles' },
  { id: 'audio_foreign', label: 'Non-English', kind: 'audio', group: 'Styles' },
  { id: 'vaporwave', label: 'Vaporwave', kind: 'audio', group: 'Styles' },
  { id: 'etree', label: 'Live Music Archive', kind: 'audio', group: 'Styles' },

  { id: 'oldtimeradio', label: 'Old Time Radio', kind: 'audio', group: 'Radio and spoken word' },
  { id: 'pacifica_radio_archives', label: 'Pacifica Radio', kind: 'audio', group: 'Radio and spoken word' },
  { id: 'airchecks', label: 'Airchecks', kind: 'audio', group: 'Radio and spoken word' },
  { id: 'librivoxaudio', label: 'LibriVox', kind: 'audio', group: 'Radio and spoken word' },

  { id: 'usc-sound-effect-archive', label: 'USC Sound Effects', kind: 'audio', group: 'Sounds' },
  { id: 'hamiltonbioacousticsfieldrecordings', label: 'Field Recordings', kind: 'audio', group: 'Sounds' },
  { id: 'radio-aporee-maps', label: 'Radio Aporee Sound Map', kind: 'audio', group: 'Sounds' },

  { id: 'netlabels', label: 'Netlabels', kind: 'audio', group: 'Free music' },
  { id: 'freemusicarchive', label: 'Free Music Archive', kind: 'audio', group: 'Free music' },
  { id: 'jamendo-albums', label: 'Jamendo', kind: 'audio', group: 'Free music' },
  { id: 'audio_music', label: 'Music', kind: 'audio', group: 'Free music' },
  { id: 'opensource_audio', label: 'Community Audio', kind: 'audio', group: 'Free music' },

  // Video
  { id: 'prelinger', label: 'Prelinger', kind: 'movies', group: 'Archive film' },
  { id: 'ephemera', label: 'Ephemeral Films', kind: 'movies', group: 'Archive film' },
  { id: 'educationalfilms', label: 'Educational Films', kind: 'movies', group: 'Archive film' },
  { id: 'home_movies', label: 'Home Movies', kind: 'movies', group: 'Archive film' },
  { id: 'stock_footage', label: 'Stock Footage', kind: 'movies', group: 'Archive film' },
  { id: 'universal_newsreels', label: 'Universal Newsreels', kind: 'movies', group: 'Archive film' },
  { id: 'nasa', label: 'NASA', kind: 'movies', group: 'Archive film' },

  { id: 'classic_tv_commercials', label: 'TV Commercials', kind: 'movies', group: 'TV and adverts' },
  { id: 'adviews', label: 'AdViews', kind: 'movies', group: 'TV and adverts' },
  { id: 'classic_tv', label: 'Classic TV', kind: 'movies', group: 'TV and adverts' },
  { id: 'sports', label: 'Sports', kind: 'movies', group: 'TV and adverts' },

  { id: 'feature_films', label: 'Feature Films', kind: 'movies', group: 'Films and cartoons' },
  { id: 'SciFi_Horror', label: 'Sci-Fi and Horror', kind: 'movies', group: 'Films and cartoons' },
  { id: 'silent_films', label: 'Silent Films', kind: 'movies', group: 'Films and cartoons' },
  { id: 'animationandcartoons', label: 'Animation', kind: 'movies', group: 'Films and cartoons' },
  { id: 'artsandmusicvideos', label: 'Arts and Music', kind: 'movies', group: 'Films and cartoons' },
]

/**
 * IA files the Live Music Archive's concerts as mediatype "etree", not "audio". It is reached only
 * by picking it: 300,000 concerts sorted by downloads would bury everything else in "All".
 */
export const mediatypeFor = (kind: MediaKind, collection?: string) => (collection === 'etree' ? 'etree' : kind)

/** Crate sources beyond the collections: every audio or every video item on IA (14 and 18 million on 2026-12-11). */
export const everything: Collection[] = [
  { id: 'all:audio', label: 'All audio', kind: 'audio', group: 'Everything' },
  { id: 'all:movies', label: 'All video', kind: 'movies', group: 'Everything' },
]

/** Creative Commons audio through Openverse, as crate sources. */
export const openverseCrateSources: Collection[] = openverseSources.map((o) => ({ id: o.id, label: o.label, kind: 'audio', group: 'Creative Commons (Openverse)' }))

/** What a crate can draw from: everything, every collection, then the Openverse sources. */
export const crateSources: Collection[] = [...everything, ...collections, ...openverseCrateSources]

/** The search filter for a crate source: no collection for the "everything" ones. */
export const sourceCollection = (id: string) => (everything.some((e) => e.id === id) ? undefined : id)

export const collectionLabel = (id: string) => crateSources.find((c) => c.id === id)?.label ?? id

/** Collections (or genres) in their groups, in list order. */
export function groupCollections<T extends { group: string }>(list: T[]) {
  const groups = new Map<string, T[]>()
  for (const c of list) groups.set(c.group, [...(groups.get(c.group) ?? []), c])
  return [...groups].map(([name, items]) => ({ name, items }))
}
