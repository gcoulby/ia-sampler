import { describe as group, expect, it } from 'vitest'
import { describe } from '@/features/crate/describe'
import { collections, groupCollections } from './collections'
import { genres } from './genres'

group('collections', () => {
  it('has unique ids, and starts with the Vinyl Box', () => {
    expect(new Set(collections.map((c) => c.id)).size).toBe(collections.length)
    expect(collections[0].id).toBe('the-vinyl-box')
  })

  it('groups in list order without losing any', () => {
    const groups = groupCollections(collections)
    expect(groups[0].name).toBe('Records')
    expect(groups.flatMap((g) => g.items)).toHaveLength(collections.length)
  })

  it('describes a crate, shortening long lists', () => {
    expect(describe({ collections: ['the-vinyl-box', '78rpm'], decade: 1970, size: 16 })).toBe('The Vinyl Box, 78 RPM · 1970s')
    expect(describe({ collections: ['the-vinyl-box', '78rpm', 'netlabels', 'jamendo-albums'], decade: null, size: 16 })).toBe('The Vinyl Box, 78 RPM and 2 more')
  })

  it('has unique genre ids and genres of each kind', () => {
    expect(new Set(genres.map((g) => g.id)).size).toBe(genres.length)
    for (const kind of ['audio', 'movies'] as const) expect(genres.some((g) => g.kind === kind)).toBe(true)
  })

  it('names the genre in a crate description', () => {
    expect(describe({ collections: ['the-vinyl-box'], decade: 1970, size: 16, genre: 'funk' })).toBe('The Vinyl Box · Funk · 1970s')
  })
})
