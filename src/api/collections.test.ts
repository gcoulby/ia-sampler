import { describe as group, expect, it } from 'vitest'
import { describe } from '@/features/crate/describe'
import { collections, groupCollections, stripCollections } from './collections'
import { genres } from './genres'

group('collections', () => {
  it('has unique ids, starts with the Vinyl Box, and features some of each kind', () => {
    expect(new Set(collections.map((c) => c.id)).size).toBe(collections.length)
    expect(collections[0].id).toBe('the-vinyl-box')
    for (const kind of ['audio', 'movies'] as const) expect(collections.some((c) => c.kind === kind && c.featured)).toBe(true)
  })

  it('puts selected unfeatured collections first in the strip', () => {
    const strip = stripCollections(collections, ['jamendo-albums', 'the-vinyl-box'])
    expect(strip[0].id).toBe('jamendo-albums')
    expect(strip.filter((c) => c.id === 'the-vinyl-box')).toHaveLength(1)
    expect(strip.slice(1).every((c) => c.featured)).toBe(true)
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

  it('has unique genre ids and featured genres of each kind', () => {
    expect(new Set(genres.map((g) => g.id)).size).toBe(genres.length)
    for (const kind of ['audio', 'movies'] as const) expect(genres.some((g) => g.kind === kind && g.featured)).toBe(true)
  })

  it('names the genre in a crate description', () => {
    expect(describe({ collections: ['the-vinyl-box'], decade: 1970, size: 16, genre: 'funk' })).toBe('The Vinyl Box · Funk · 1970s')
  })
})
