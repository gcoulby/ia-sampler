import { describe, expect, it } from 'vitest'
import { formatTime, formatTimeMs, parseTime } from '@/lib/time'

describe('formatTime', () => {
  it('formats', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(61.9)).toBe('1:01')
    expect(formatTime(3723)).toBe('1:02:03')
    expect(formatTime(NaN)).toBe('0:00')
  })
})

describe('formatTimeMs', () => {
  it('formats with milliseconds', () => {
    expect(formatTimeMs(2.7344)).toBe('0:02.734')
    expect(formatTimeMs(62.9996)).toBe('1:03.000')
    expect(formatTimeMs(-1)).toBe('0:00.000')
  })
})

describe('parseTime', () => {
  it('accepts seconds and clock forms', () => {
    expect(parseTime('62.5')).toBe(62.5)
    expect(parseTime('.25')).toBe(0.25)
    expect(parseTime('1:02.5')).toBe(62.5)
    expect(parseTime('1:02:03.250')).toBeCloseTo(3723.25)
    expect(parseTime(' 0:02,734 ')).toBeCloseTo(2.734)
    expect(parseTime('7')).toBe(7)
  })

  it('round-trips formatTimeMs', () => {
    for (const v of [0, 2.734, 61.001, 3723.25]) expect(parseTime(formatTimeMs(v))).toBeCloseTo(v, 3)
  })

  it('rejects junk', () => {
    for (const v of ['', 'abc', '1:60', '1:2:3:4', '-1', '1::2', '1:02.5.1', '1.5:02']) expect(parseTime(v)).toBeUndefined()
  })
})
