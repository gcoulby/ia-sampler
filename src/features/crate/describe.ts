import { collectionLabel } from '@/api/collections'
import { genreLabel } from '@/api/genres'
import type { CrateSpec } from './seed'

/** "The Vinyl Box, 78 RPM · Funk · 1970s", or "The Vinyl Box, 78 RPM and 3 more" past three collections. */
export function describe(spec: CrateSpec) {
  const labels = spec.collections.map(collectionLabel)
  const cols = labels.length > 3 ? `${labels.slice(0, 2).join(', ')} and ${labels.length - 2} more` : labels.join(', ')
  return [cols, spec.genre ? genreLabel(spec.genre) : null, spec.decade ? `${spec.decade}s` : null].filter(Boolean).join(' · ')
}

export const crateDate = (ms: number) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
