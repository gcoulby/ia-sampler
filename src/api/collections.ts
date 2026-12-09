import type { MediaKind } from '@/api/parse'

export interface Collection {
  id: string
  label: string
  kind: MediaKind
}

/** Starting set, all confirmed to exist in the spike. Tune after use. */
export const collections: Collection[] = [
  { id: '78rpm', label: '78 RPM', kind: 'audio' },
  { id: 'georgeblood', label: 'George Blood', kind: 'audio' },
  { id: 'oldtimeradio', label: 'Old Time Radio', kind: 'audio' },
  { id: 'audio_music', label: 'Music', kind: 'audio' },
  { id: 'netlabels', label: 'Netlabels', kind: 'audio' },
  { id: 'prelinger', label: 'Prelinger', kind: 'movies' },
  { id: 'feature_films', label: 'Feature Films', kind: 'movies' },
  { id: 'classic_tv', label: 'Classic TV', kind: 'movies' },
]
