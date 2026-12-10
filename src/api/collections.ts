import type { MediaKind } from '@/api/parse'

export interface Collection {
  id: string
  label: string
  kind: MediaKind
  group: string
  /** Shown in the chip strips; the rest are one tap away under "More". */
  featured?: boolean
}

/**
 * Shortcut chips, first one is the default. These are shortcuts, not limits: "All" searches
 * every audio or video item on IA. Each was checked on 2026-12-09: it exists, holds items of
 * its kind, and a random sample of items had public, playable files. Tune after use.
 */
export const collections: Collection[] = [
  // Audio
  { id: 'the-vinyl-box', label: 'The Vinyl Box', kind: 'audio', group: 'Records', featured: true },
  { id: 'album_recordings', label: 'LP Records', kind: 'audio', group: 'Records', featured: true },
  { id: 'unlockedrecordings', label: 'Unlocked Recordings', kind: 'audio', group: 'Records', featured: true },
  { id: '78rpm', label: '78 RPM', kind: 'audio', group: 'Records', featured: true },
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

  { id: 'hiphopmixtapes', label: 'Hip Hop Mixtapes', kind: 'audio', group: 'Tapes', featured: true },
  { id: 'cassettetapes', label: 'Cassettes', kind: 'audio', group: 'Tapes', featured: true },
  { id: 'cassettetaperecordings', label: 'Unlabelled Cassettes', kind: 'audio', group: 'Tapes' },
  { id: 'teamdirtysouth', label: 'Dirty South Mixtapes', kind: 'audio', group: 'Tapes' },
  { id: 'spanish-speaking-hip-hop', label: 'Hispanic Hip Hop', kind: 'audio', group: 'Tapes' },

  { id: 'davidwnivenjazz', label: 'Early Jazz', kind: 'audio', group: 'Styles' },
  { id: 'crucialriddm_music', label: 'Jamaica and Reggae', kind: 'audio', group: 'Styles' },
  { id: 'audio_foreign', label: 'Non-English', kind: 'audio', group: 'Styles' },
  { id: 'vaporwave', label: 'Vaporwave', kind: 'audio', group: 'Styles' },
  { id: 'etree', label: 'Live Music Archive', kind: 'audio', group: 'Styles' },

  { id: 'oldtimeradio', label: 'Old Time Radio', kind: 'audio', group: 'Radio and spoken word', featured: true },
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
  { id: 'prelinger', label: 'Prelinger', kind: 'movies', group: 'Archive film', featured: true },
  { id: 'ephemera', label: 'Ephemeral Films', kind: 'movies', group: 'Archive film', featured: true },
  { id: 'educationalfilms', label: 'Educational Films', kind: 'movies', group: 'Archive film' },
  { id: 'home_movies', label: 'Home Movies', kind: 'movies', group: 'Archive film' },
  { id: 'stock_footage', label: 'Stock Footage', kind: 'movies', group: 'Archive film' },
  { id: 'universal_newsreels', label: 'Universal Newsreels', kind: 'movies', group: 'Archive film' },
  { id: 'nasa', label: 'NASA', kind: 'movies', group: 'Archive film' },

  { id: 'classic_tv_commercials', label: 'TV Commercials', kind: 'movies', group: 'TV and adverts', featured: true },
  { id: 'adviews', label: 'AdViews', kind: 'movies', group: 'TV and adverts' },
  { id: 'classic_tv', label: 'Classic TV', kind: 'movies', group: 'TV and adverts' },
  { id: 'sports', label: 'Sports', kind: 'movies', group: 'TV and adverts' },

  { id: 'feature_films', label: 'Feature Films', kind: 'movies', group: 'Films and cartoons', featured: true },
  { id: 'SciFi_Horror', label: 'Sci-Fi and Horror', kind: 'movies', group: 'Films and cartoons' },
  { id: 'silent_films', label: 'Silent Films', kind: 'movies', group: 'Films and cartoons' },
  { id: 'animationandcartoons', label: 'Animation', kind: 'movies', group: 'Films and cartoons' },
  { id: 'artsandmusicvideos', label: 'Arts and Music', kind: 'movies', group: 'Films and cartoons' },
]

/**
 * IA files the Live Music Archive's concerts as mediatype "etree", not "audio". It is reached only
 * through its own chip: 300,000 concerts sorted by downloads would bury everything else in "All".
 */
export const mediatypeFor = (kind: MediaKind, collection?: string) => (collection === 'etree' ? 'etree' : kind)

export const collectionLabel = (id: string) => collections.find((c) => c.id === id)?.label ?? id

/** The chips for a strip: anything selected from under "More" first, so it is in view, then the featured ones. */
export const stripCollections = <T extends { id: string; featured?: boolean }>(list: T[], selected: readonly string[]) => [
  ...list.filter((c) => !c.featured && selected.includes(c.id)),
  ...list.filter((c) => c.featured),
]

/** Collections (or genres) in their groups, in list order. */
export function groupCollections<T extends { group: string }>(list: T[]) {
  const groups = new Map<string, T[]>()
  for (const c of list) groups.set(c.group, [...(groups.get(c.group) ?? []), c])
  return [...groups].map(([name, items]) => ({ name, items }))
}
