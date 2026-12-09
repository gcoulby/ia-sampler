import { describe, expect, it } from 'vitest'
import { computePeaks, peakAt } from '@/audio/peaks'
import { emptyLoop, loopTarget, setLoopPoint, MIN_LOOP } from '@/audio/loop'

describe('computePeaks', () => {
  it('takes the loudest sample per bucket across channels and normalises', () => {
    const l = new Float32Array([0.1, -0.2, 0.05, 0.1, 0, 0, 0.4, -0.1])
    const r = new Float32Array([0, 0.3, 0, 0, 0, 0, 0, -0.8])
    expect(Array.from(computePeaks([l, r], 4))).toEqual([0.375, 0.125, 0, 1].map((v) => Math.fround(v)))
  })

  it('handles more buckets than samples', () => {
    const p = computePeaks([new Float32Array([0.5, -1])], 4)
    expect(p).toHaveLength(4)
    expect(Math.max(...p)).toBe(1)
  })

  it('returns zeros for silence and empty input', () => {
    expect(Array.from(computePeaks([new Float32Array(10)], 3))).toEqual([0, 0, 0])
    expect(Array.from(computePeaks([], 3))).toEqual([0, 0, 0])
    expect(computePeaks([new Float32Array([1])], 0)).toHaveLength(0)
  })

  it('uses the shortest channel', () => {
    const p = computePeaks([new Float32Array([0.5, 0.5, 1]), new Float32Array([0.5, 0.5])], 2)
    expect(Array.from(p)).toEqual([1, 1])
  })
})

describe('peakAt', () => {
  const peaks = new Float32Array([0.1, 0.9, 0.2, 0.4])
  it('returns the max over a fractional range', () => {
    expect(peakAt(peaks, 0, 0.5)).toBeCloseTo(0.9)
    expect(peakAt(peaks, 0.5, 1)).toBeCloseTo(0.4)
    expect(peakAt(peaks, 0.6, 0.61)).toBeCloseTo(0.2)
    expect(peakAt(new Float32Array(0), 0, 1)).toBe(0)
  })
})

describe('loop', () => {
  it('turns on when both points are set', () => {
    const a = setLoopPoint(emptyLoop, 'a', 10, 100)
    expect(a).toEqual({ a: 10, b: null, enabled: false })
    expect(setLoopPoint(a, 'b', 12, 100)).toEqual({ a: 10, b: 12, enabled: true })
  })

  it('swaps points that cross', () => {
    const l = setLoopPoint(setLoopPoint(emptyLoop, 'a', 20, 100), 'b', 5, 100)
    expect([l.a, l.b]).toEqual([5, 20])
  })

  it('keeps a disabled loop disabled when moving a point', () => {
    const l = { a: 1, b: 2, enabled: false }
    expect(setLoopPoint(l, 'b', 3, 100).enabled).toBe(false)
  })

  it('enforces a minimum length and clamps to duration', () => {
    const l = setLoopPoint({ a: 10, b: null, enabled: false }, 'b', 10, 100)
    expect(l.b! - l.a!).toBeCloseTo(MIN_LOOP)
    expect(setLoopPoint(emptyLoop, 'a', 150, 100).a).toBe(100)
    expect(setLoopPoint(emptyLoop, 'a', -3, 100).a).toBe(0)
  })

  it('wraps at B only when active', () => {
    const l = { a: 2, b: 4, enabled: true }
    expect(loopTarget(3.9, l)).toBeNull()
    expect(loopTarget(4, l)).toBe(2)
    expect(loopTarget(1, l)).toBeNull()
    expect(loopTarget(5, { ...l, enabled: false })).toBeNull()
  })
})
