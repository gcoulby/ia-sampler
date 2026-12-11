import { describe, expect, it } from 'vitest'
import { CRATE_ROWS, decadeYears, drawKey, mulberry32, newSeed, pickItems, planDraws, seedLabel, shuffle, type CrateSpec } from './seed'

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
  it('gives each draw of each crate its own shuffle key', () => {
    expect(drawKey(1295, 0)).toBe('zzx0')
    expect(drawKey(1295, 1)).not.toBe(drawKey(1295, 0))
    expect(drawKey(1296, 0)).not.toBe(drawKey(1295, 0))
  })
})

describe('planDraws', () => {
  it('is reproducible from the seed', () => {
    expect(planDraws(spec(), mulberry32(1))).toEqual(planDraws(spec(), mulberry32(1)))
    expect(planDraws(spec({ size: 40 }), mulberry32(1))).not.toEqual(planDraws(spec({ size: 40 }), mulberry32(2)))
  })
  it('shares out every slot, one draw per collection, in drawn order', () => {
    const draws = planDraws(spec({ collections: ['a', 'b', 'c'] }), mulberry32(9))
    expect(draws.reduce((n, d) => n + d.take, 0)).toBe(16)
    expect(new Set(draws.map((d) => d.collection)).size).toBe(draws.length)
    expect(draws.map((d) => d.order)).toEqual([...draws.map((d) => d.order)].sort((x, y) => x - y))
  })
  it('weights collections equally', () => {
    const fromA = planDraws(spec({ size: 2000 }), mulberry32(3)).find((d) => d.collection === 'a')!.take
    expect(fromA).toBeGreaterThan(900)
    expect(fromA).toBeLessThan(1100)
  })
  it('returns nothing with no collections', () => {
    expect(planDraws(spec({ collections: [] }), mulberry32(1))).toEqual([])
  })
})

describe('pickItems', () => {
  it('takes the planned count per sample, distinct, reproducibly', () => {
    const draws = [
      { collection: 'a', take: 3, order: 0 },
      { collection: 'b', take: 2, order: 1 },
    ]
    const pages = [page('a'), page('b')]
    const picked = pickItems(draws, pages, 5, mulberry32(5))
    expect(picked).toHaveLength(5)
    expect(new Set(picked.map((p) => p.identifier)).size).toBe(5)
    expect(picked.filter((p) => p.identifier.startsWith('a-'))).toHaveLength(3)
    expect(pickItems(draws, pages, 5, mulberry32(5))).toEqual(picked)
  })
  it('fills a short sample from leftovers and never duplicates across samples', () => {
    const shared = { identifier: 'dup' }
    const draws = [
      { collection: 'a', take: 4, order: 0 },
      { collection: 'b', take: 2, order: 1 },
    ]
    const picked = pickItems(draws, [[shared, ...page('a', 1)], [shared, ...page('b', 10)]], 6, mulberry32(1))
    expect(picked).toHaveLength(6)
    expect(new Set(picked.map((p) => p.identifier)).size).toBe(6)
  })
  it('returns fewer when there are not enough items', () => {
    expect(pickItems([{ collection: 'a', take: 5, order: 0 }], [page('a', 2)], 5, mulberry32(1))).toHaveLength(2)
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
