import { describe, expect, it } from 'vitest'
import { cleanDraft, filterSamples, csvField, isValidDate, newSampleEntry, sortSamples, stubFromSample, toCsv, toJson, today, type SampleEntry } from './samples'

const stub = { identifier: 'rec1', title: 'Record, "One"', creator: 'Ünïcode Band', year: 1972, kind: 'audio' as const, thumbnailUrl: 'https://example.test/t' }
const url = (id: string) => `https://archive.org/details/${id}`
const entry = (over: Partial<SampleEntry> = {}): SampleEntry => ({
  ...newSampleEntry(stub, 'Side A/01.mp3', { date: '2026-12-01', note: 'Pad A1\nkick only', clearance: 'unknown', loop: { start: 12.3456, end: 14 } }, 'id1', 100),
  ...over,
})

describe('dates', () => {
  it('formats today in local time', () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('rejects impossible dates', () => {
    expect(isValidDate('2026-02-29')).toBe(false)
    expect(isValidDate('2028-02-29')).toBe(true)
    expect(isValidDate('2026-2-1')).toBe(false)
  })
})

describe('cleanDraft', () => {
  it('trims notes, fixes inverted loops and bad dates', () => {
    const d = cleanDraft({ date: 'nope', note: '  hi  ', clearance: 'cleared', loop: { start: 5, end: 2 } })
    expect(d).toEqual({ date: today(), note: 'hi', clearance: 'cleared', loop: { start: 2, end: 5 } })
  })
  it('drops non-finite loops and unknown clearances', () => {
    expect(cleanDraft({ date: '2026-12-01', note: '', clearance: 'bogus' as never, loop: { start: NaN, end: 1 } })).toEqual({
      date: '2026-12-01',
      note: '',
      clearance: 'unknown',
      loop: undefined,
    })
  })
})

describe('entries', () => {
  it('sorts by sampled date, then by when logged', () => {
    const list = [entry({ id: 'a', date: '2026-11-01', createdAt: 1 }), entry({ id: 'b', date: '2026-12-01', createdAt: 1 }), entry({ id: 'c', date: '2026-12-01', createdAt: 2 })]
    expect(sortSamples(list).map((e) => e.id)).toEqual(['c', 'b', 'a'])
  })
  it('filters by text, including notes, and by clearance', () => {
    const list = [entry({ id: 'a', note: 'MPC pad B3', clearance: 'cleared' }), entry({ id: 'b', note: 'strings', clearance: 'unknown' })]
    expect(filterSamples(list, 'b3', null).map((e) => e.id)).toEqual(['a'])
    expect(filterSamples(list, '', 'unknown').map((e) => e.id)).toEqual(['b'])
    expect(filterSamples(list, 'ünïcode', 'cleared').map((e) => e.id)).toEqual(['a'])
  })
  it('reopens the sampled file with its loop', () => {
    expect(stubFromSample(entry())).toMatchObject({ identifier: 'rec1', onlyFile: 'Side A/01.mp3', startLoop: { a: 12.3456, b: 14 } })
    expect(stubFromSample(entry({ loop: undefined })).startLoop).toBeUndefined()
  })
})

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvField('a,b')).toBe('"a,b"')
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField('two\nlines')).toBe('"two\nlines"')
    expect(csvField(undefined)).toBe('')
    expect(csvField(1972)).toBe('1972')
  })
  it('defuses formulas in text but not numbers', () => {
    expect(csvField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvField('-1 dB')).toBe("'-1 dB")
    expect(csvField(-1)).toBe('-1')
  })
  it('writes a header and one row per entry with formatted loop times', () => {
    const csv = toCsv([entry()], url)
    expect(csv.startsWith('﻿date,title,creator')).toBe(true)
    const lines = csv.slice(1).split('\r\n')
    expect(lines).toHaveLength(3) // header, row, trailing empty
    expect(lines[1]).toBe(
      '2026-12-01,"Record, ""One""",Ünïcode Band,1972,Side A/01.mp3,0:12.346,0:14.000,12.346,14.000,Unknown,"Pad A1\nkick only",rec1,https://archive.org/details/rec1',
    )
  })
})

describe('json', () => {
  it('wraps entries with version and links', () => {
    const out = JSON.parse(toJson([entry()], url, new Date('2026-12-09T10:00:00Z')))
    expect(out).toMatchObject({ app: 'Rummage', kind: 'sample-log', version: 1, exportedAt: '2026-12-09T10:00:00.000Z' })
    expect(out.samples[0]).toMatchObject({ id: 'id1', url: 'https://archive.org/details/rec1', loop: { start: 12.3456, end: 14 } })
  })
})
