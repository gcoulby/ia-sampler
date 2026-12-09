import { describe, expect, it } from 'vitest'
import { CRATE_ROWS, decadeYears, mulberry32, newSeed, pageCount, pickItems, planPages, seedLabel, shuffle, type CrateSpec } from './seed'

const spec = (over: Partial<CrateSpec> = {}): CrateSpec => ({ collections: ['a', 'b'], decade: null, size: 16, ...over })
const page = (prefix: string, n = CRATE_ROWS) => Array.from({ length: n }, (_, i) => ({ identifier: `${prefix}-${i}` }))

describe('mulberry32', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    const xs = Array.from({ length: 1000 }, () => a())
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()))
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true)
    expect(mulberry32(43)()).not.toBe(mulberry32(42)())
  })
  it('spreads values roughly evenly', () => {
    const r = mulberry32(7)
    const buckets = [0, 0, 0, 0]
    for (let i = 0; i < 4000; i++) buckets[Math.floor(r() * 4)]++
    for (const b of buckets) expect(b).toBeGreaterThan(850)
  })
})

describe('seed helpers', () => {
  it('makes unsigned 32-bit seeds with a short label', () => {
    expect(newSeed(() => 0.999999999)).toBeLessThan(2 ** 32)
    expect(newSeed(() => 0)).toBe(0)
    expect(seedLabel(1295)).toBe('zz')
  })
  it('maps decades to year ranges', () => {
    expect(decadeYears(1970)).toEqual([1970, 1979])
    expect(decadeYears(null)).toBeUndefined()
  })
  it('caps pages at the deep paging window', () => {
    expect(pageCount(0)).toBe(0)
    expect(pageCount(1)).toBe(1)
    expect(pageCount(1120)).toBe(23)
    expect(pageCount(334_000)).toBe(200)
  })
})

describe('planPages', () => {
  it('is reproducible from the seed', () => {
    const totals = { a: 1120, b: 334_000 }
    expect(planPages(spec(), totals, mulberry32(1))).toEqual(planPages(spec(), totals, mulberry32(1)))
    expect(planPages(spec(), totals, mulberry32(1))).not.toEqual(planPages(spec(), totals, mulberry32(2)))
  })
  it('draws the requested number of slots, within valid pages, skipping empty collections', () => {
    const draws = planPages(spec({ collections: ['a', 'b', 'empty'] }), { a: 120, b: 334_000, empty: 0 }, mulberry32(9))
    expect(draws.reduce((n, d) => n + d.take, 0)).toBe(16)
    for (const d of draws) {
      expect(d.collection).not.toBe('empty')
      expect(d.page).toBeGreaterThanOrEqual(1)
      expect(d.page).toBeLessThanOrEqual(d.collection === 'a' ? 3 : 200)
    }
  })
  it('weights collections equally rather than by size', () => {
    const draws = planPages(spec({ size: 2000 }), { a: 100, b: 1_000_000 }, mulberry32(3))
    const fromA = draws.filter((d) => d.collection === 'a').reduce((n, d) => n + d.take, 0)
    expect(fromA).toBeGreaterThan(850)
    expect(fromA).toBeLessThan(1150)
  })
  it('returns nothing when every collection is empty', () => {
    expect(planPages(spec(), { a: 0 }, mulberry32(1))).toEqual([])
  })
})

describe('pickItems', () => {
  it('takes the planned count per page, distinct, reproducibly', () => {
    const draws = [
      { collection: 'a', page: 1, take: 3, order: 0 },
      { collection: 'b', page: 4, take: 2, order: 1 },
    ]
    const pages = [page('a'), page('b')]
    const picked = pickItems(draws, pages, 5, mulberry32(5))
    expect(picked).toHaveLength(5)
    expect(new Set(picked.map((p) => p.identifier)).size).toBe(5)
    expect(picked.filter((p) => p.identifier.startsWith('a-'))).toHaveLength(3)
    expect(pickItems(draws, pages, 5, mulberry32(5))).toEqual(picked)
  })
  it('fills a short page from leftovers and never duplicates across pages', () => {
    const shared = { identifier: 'dup' }
    const draws = [
      { collection: 'a', page: 3, take: 4, order: 0 },
      { collection: 'b', page: 1, take: 2, order: 1 },
    ]
    const picked = pickItems(draws, [[shared, ...page('a', 1)], [shared, ...page('b', 10)]], 6, mulberry32(1))
    expect(picked).toHaveLength(6)
    expect(new Set(picked.map((p) => p.identifier)).size).toBe(6)
  })
  it('returns fewer when there are not enough items', () => {
    expect(pickItems([{ collection: 'a', page: 1, take: 5, order: 0 }], [page('a', 2)], 5, mulberry32(1))).toHaveLength(2)
  })
})

describe('shuffle', () => {
  it('keeps every item and does not mutate the input', () => {
    const xs = [1, 2, 3, 4, 5]
    const out = shuffle(xs, mulberry32(1))
    expect(out.sort()).toEqual([1, 2, 3, 4, 5])
    expect(xs).toEqual([1, 2, 3, 4, 5])
  })
})
