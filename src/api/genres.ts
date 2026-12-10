import type { MediaKind } from '@/api/parse'

export interface Genre {
  id: string
  label: string
  kind: MediaKind
  group: string
  /** Lucene terms matched against IA's uploader-written `subject` field. */
  terms: string
  /** Keep LibriVox audiobooks out: their subjects ("comedy", "march", "house") swamp music genres. */
  music?: boolean
  featured?: boolean
}

/**
 * Genres filter on `subject`, which is free text: Discogs-style tags ("funk / soul", "stage & screen")
 * on the LP collections, plain words elsewhere. Each query was checked on 2026-12-09 for sensible
 * counts and a look at the top results. Coverage is uneven, so a genre narrows; it never finds all.
 */
export const genres: Genre[] = [
  // Audio
  { id: 'funk', label: 'Funk', kind: 'audio', group: 'Funk and soul', terms: 'funk', music: true, featured: true },
  { id: 'soul', label: 'Soul', kind: 'audio', group: 'Funk and soul', terms: 'soul OR "rhythm & blues" OR "rhythm and blues" OR "r&b"', music: true, featured: true },
  { id: 'disco', label: 'Disco', kind: 'audio', group: 'Funk and soul', terms: 'disco', music: true },
  { id: 'gospel', label: 'Gospel', kind: 'audio', group: 'Funk and soul', terms: 'gospel', music: true },
  { id: 'blues', label: 'Blues', kind: 'audio', group: 'Funk and soul', terms: 'blues', music: true },

  { id: 'jazz', label: 'Jazz', kind: 'audio', group: 'Jazz and swing', terms: 'jazz OR bop OR bebop OR dixieland OR swing', music: true, featured: true },
  { id: 'big-band', label: 'Big band', kind: 'audio', group: 'Jazz and swing', terms: '"big band" OR "dance band"', music: true },
  { id: 'ragtime', label: 'Ragtime', kind: 'audio', group: 'Jazz and swing', terms: 'ragtime', music: true },

  { id: 'hip-hop', label: 'Hip hop', kind: 'audio', group: 'Hip hop and electronic', terms: '"hip hop" OR "hip-hop" OR hiphop OR rap', music: true, featured: true },
  { id: 'breaks', label: 'Breaks', kind: 'audio', group: 'Hip hop and electronic', terms: 'breakbeat OR breaks OR "break beat"', music: true, featured: true },
  { id: 'electronic', label: 'Electronic', kind: 'audio', group: 'Hip hop and electronic', terms: 'electronic OR electronica OR synth OR synthpop', music: true, featured: true },
  { id: 'house', label: 'House', kind: 'audio', group: 'Hip hop and electronic', terms: '"house music" OR "deep house" OR "acid house" OR "tech house" OR "chicago house"', music: true },
  { id: 'techno', label: 'Techno', kind: 'audio', group: 'Hip hop and electronic', terms: 'techno', music: true },
  { id: 'dnb', label: 'Drum and bass', kind: 'audio', group: 'Hip hop and electronic', terms: '"drum and bass" OR "drum & bass" OR jungle', music: true },
  { id: 'ambient', label: 'Ambient', kind: 'audio', group: 'Hip hop and electronic', terms: 'ambient OR drone', music: true },
  { id: 'experimental', label: 'Experimental', kind: 'audio', group: 'Hip hop and electronic', terms: 'experimental OR noise OR avant-garde OR musique', music: true },
  { id: 'chiptune', label: 'Chiptune', kind: 'audio', group: 'Hip hop and electronic', terms: 'chiptune OR "8-bit" OR 8bit OR "video game"', music: true },

  { id: 'rock', label: 'Rock', kind: 'audio', group: 'Rock, pop and folk', terms: 'rock', music: true },
  { id: 'psych', label: 'Psychedelic', kind: 'audio', group: 'Rock, pop and folk', terms: 'psychedelic OR psych', music: true, featured: true },
  { id: 'pop', label: 'Pop', kind: 'audio', group: 'Rock, pop and folk', terms: 'pop', music: true },
  { id: 'punk', label: 'Punk', kind: 'audio', group: 'Rock, pop and folk', terms: 'punk', music: true },
  { id: 'metal', label: 'Metal', kind: 'audio', group: 'Rock, pop and folk', terms: 'metal', music: true },
  { id: 'country', label: 'Country', kind: 'audio', group: 'Rock, pop and folk', terms: 'country OR bluegrass OR "country music" OR honky-tonk', music: true },
  { id: 'folk', label: 'Folk', kind: 'audio', group: 'Rock, pop and folk', terms: 'folk OR "folk music"', music: true },

  { id: 'latin', label: 'Latin', kind: 'audio', group: 'World', terms: 'latin OR salsa OR mambo OR "cha-cha" OR cumbia OR bossa', music: true, featured: true },
  { id: 'brazilian', label: 'Brazilian', kind: 'audio', group: 'World', terms: 'brazil OR brazilian OR samba OR "bossa nova"', music: true },
  { id: 'reggae', label: 'Reggae and dub', kind: 'audio', group: 'World', terms: 'reggae OR dub OR ska OR rocksteady', music: true, featured: true },
  { id: 'african', label: 'African', kind: 'audio', group: 'World', terms: 'afrobeat OR afrobeats OR highlife OR "african music" OR juju OR soukous OR mbalax', music: true },
  { id: 'caribbean', label: 'Caribbean', kind: 'audio', group: 'World', terms: 'calypso OR caribbean OR soca', music: true },
  { id: 'indian', label: 'Indian', kind: 'audio', group: 'World', terms: 'indian OR bollywood OR hindustani OR carnatic', music: true },
  { id: 'arabic', label: 'Arabic and Turkish', kind: 'audio', group: 'World', terms: 'arabic OR "middle east" OR turkish', music: true },
  { id: 'polka', label: 'Polka', kind: 'audio', group: 'World', terms: 'polka', music: true },
  { id: 'world', label: 'World', kind: 'audio', group: 'World', terms: '"world music" OR ethnic OR "folk, world" OR "ethnic music"', music: true },

  { id: 'library', label: 'Library music', kind: 'audio', group: 'Library and screen', terms: '"library music" OR "production music" OR "stock music"', music: true, featured: true },
  { id: 'soundtrack', label: 'Soundtrack', kind: 'audio', group: 'Library and screen', terms: 'soundtrack OR "stage & screen" OR "film music" OR "film score"', music: true, featured: true },
  { id: 'exotica', label: 'Exotica and lounge', kind: 'audio', group: 'Library and screen', terms: 'exotica OR "space-age" OR "space age" OR lounge', music: true, featured: true },
  { id: 'easy', label: 'Easy listening', kind: 'audio', group: 'Library and screen', terms: '"easy listening" OR "mood music" OR muzak', music: true },
  { id: 'classical', label: 'Classical', kind: 'audio', group: 'Library and screen', terms: 'classical OR baroque OR romantic OR orchestral', music: true },
  { id: 'opera', label: 'Opera', kind: 'audio', group: 'Library and screen', terms: 'opera OR operetta', music: true },
  { id: 'marches', label: 'Marches and brass', kind: 'audio', group: 'Library and screen', terms: 'marches OR "military music" OR "brass band" OR "march music" OR "martial music"', music: true },
  { id: 'vocal', label: 'Vocal', kind: 'audio', group: 'Library and screen', terms: 'vocal OR crooner OR "vocal music"', music: true },

  { id: 'comedy', label: 'Comedy', kind: 'audio', group: 'Spoken and sound', terms: 'comedy OR humorous OR novelty', music: true },
  { id: 'spoken', label: 'Spoken word', kind: 'audio', group: 'Spoken and sound', terms: '"spoken word" OR speech OR poetry OR interview' },
  { id: 'radio-drama', label: 'Radio drama', kind: 'audio', group: 'Spoken and sound', terms: '"radio drama" OR radioplay OR "radio play" OR "old time radio"' },
  { id: 'children', label: "Children's", kind: 'audio', group: 'Spoken and sound', terms: '"children\'s" OR children', music: true },
  { id: 'sfx', label: 'Sound effects', kind: 'audio', group: 'Spoken and sound', terms: '"sound effects" OR "special effects" OR "sound effect"' },
  { id: 'field', label: 'Field recordings', kind: 'audio', group: 'Spoken and sound', terms: '"field recording" OR "field recordings" OR soundscape OR "nature sounds" OR birdsong' },
  { id: 'religious', label: 'Religious', kind: 'audio', group: 'Spoken and sound', terms: 'religious OR hymn OR hymns OR sacred', music: true },
  { id: 'christmas', label: 'Christmas', kind: 'audio', group: 'Spoken and sound', terms: 'christmas', music: true },

  // Video
  { id: 'v-cartoons', label: 'Cartoons', kind: 'movies', group: 'Genres', terms: 'cartoon OR cartoons OR animation OR animated', featured: true },
  { id: 'v-documentary', label: 'Documentary', kind: 'movies', group: 'Genres', terms: 'documentary', featured: true },
  { id: 'v-horror', label: 'Horror', kind: 'movies', group: 'Genres', terms: 'horror', featured: true },
  { id: 'v-scifi', label: 'Sci-fi', kind: 'movies', group: 'Genres', terms: '"science fiction" OR "sci-fi" OR scifi', featured: true },
  { id: 'v-commercials', label: 'Commercials', kind: 'movies', group: 'Genres', terms: 'commercial OR commercials OR advertisement OR advertising', featured: true },
  { id: 'v-newsreel', label: 'Newsreels', kind: 'movies', group: 'Genres', terms: 'newsreel OR newsreels' },
  { id: 'v-educational', label: 'Educational', kind: 'movies', group: 'Genres', terms: 'educational OR "social guidance" OR instructional' },
  { id: 'v-industrial', label: 'Industrial films', kind: 'movies', group: 'Genres', terms: 'industrial OR "sponsored film" OR "industrial film"' },
  { id: 'v-music', label: 'Music and concerts', kind: 'movies', group: 'Genres', terms: '"music video" OR concert OR "live performance"' },
  { id: 'v-comedy', label: 'Comedy', kind: 'movies', group: 'Genres', terms: 'comedy' },
  { id: 'v-western', label: 'Westerns', kind: 'movies', group: 'Genres', terms: 'western OR westerns' },
  { id: 'v-noir', label: 'Noir and crime', kind: 'movies', group: 'Genres', terms: 'noir OR "film noir" OR crime' },
  { id: 'v-silent', label: 'Silent', kind: 'movies', group: 'Genres', terms: 'silent OR "silent film"' },
  { id: 'v-travel', label: 'Travel', kind: 'movies', group: 'Genres', terms: 'travel OR travelogue' },
  { id: 'v-space', label: 'Space', kind: 'movies', group: 'Genres', terms: 'nasa OR "space exploration" OR "space race" OR rocket' },
]

export const genreLabel = (id: string) => genres.find((g) => g.id === id)?.label ?? id

/** The query clause for a genre, or null for an unknown id (such as one stored by an older version). */
export function genreClause(id: string | undefined): string | null {
  const g = id ? genres.find((x) => x.id === id) : undefined
  if (!g) return null
  return `subject:(${g.terms})${g.music ? ' AND NOT collection:librivoxaudio' : ''}`
}
