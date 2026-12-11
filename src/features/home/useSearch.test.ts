import { describe, expect, it } from 'vitest'
import { DIG_TERMS } from '@/features/crate/digTerms'
import { dealtTerm, interleave } from './useSearch'

describe('interleave', () => {
  it('spreads the smaller list through the larger, keeping both orders', () => {
    const out = interleave(['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], ['b1', 'b2'])
    expect(out).toEqual(['a1', 'a2', 'b1', 'a3', 'a4', 'a5', 'b2', 'a6'])
  })
  it('copes with an empty side', () => {
    expect(interleave([1, 2], [])).toEqual([1, 2])
    expect(interleave([], [1, 2])).toEqual([1, 2])
    expect(interleave([], [])).toEqual([])
  })
  it('keeps every item when the second list is longer', () => {
    const out = interleave([1, 2], [10, 20, 30, 40, 50])
    expect([...out].sort((x, y) => x - y)).toEqual([1, 2, 10, 20, 30, 40, 50])
    expect(out.filter((x) => x < 10)).toEqual([1, 2])
  })
})

describe('dealtTerm', () => {
  it('is stable for a key and drawn from the list', () => {
    expect(dealtTerm('abc')).toBe(dealtTerm('abc'))
    expect(DIG_TERMS).toContain(dealtTerm('zz9'))
    const seen = new Set(Array.from({ length: 50 }, (_, i) => dealtTerm(i.toString(36) + 'k')))
    expect(seen.size).toBeGreaterThan(20)
  })
})
