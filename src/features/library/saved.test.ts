import { describe, expect, it } from 'vitest'
import { allTags, filterSaved, newSavedItem, normaliseTags, parseTagInput, savedKey, sortSaved, stubFromSaved, type SavedItem } from './saved'

const stub = { identifier: 'rec1', title: 'Record One', creator: 'Someone', year: 1972, kind: 'audio' as const, thumbnailUrl: 'https://example.test/t' }

const item = (over: Partial<SavedItem>): SavedItem => ({ ...newSavedItem(stub, 'a.mp3', 0), ...over })

describe('savedKey', () => {
  it('keys by identifier and file', () => {
    expect(savedKey('rec1', 'Side A/01.mp3')).toBe('rec1/Side A/01.mp3')
    expect(savedKey('rec1')).toBe('rec1')
  })
})

describe('normaliseTags', () => {
  it('trims, collapses spaces, drops empties and case-insensitive duplicates', () => {
    expect(normaliseTags([' drums ', '', 'Drums', 'soul   jazz', 'x'.repeat(31)])).toEqual(['drums', 'soul jazz'])
  })
  it('splits typed input on commas', () => {
    expect(parseTagInput('breaks, drums,,  horns ')).toEqual(['breaks', 'drums', 'horns'])
  })
})

describe('newSavedItem', () => {
  it('copies display fields and pins the file', () => {
    const s = newSavedItem(stub, 'Side A/01.mp3', 123)
    expect(s).toMatchObject({ key: 'rec1/Side A/01.mp3', identifier: 'rec1', title: 'Record One', file: 'Side A/01.mp3', savedAt: 123, tags: [] })
  })
  it('round-trips to a player stub that plays only the saved file', () => {
    expect(stubFromSaved(newSavedItem(stub, 'b.mp3'))).toEqual({ ...stub, onlyFile: 'b.mp3' })
  })
})

describe('library lists', () => {
  const items = [
    item({ key: '1', title: 'Funk Breaks', savedAt: 1, tags: ['drums'] }),
    item({ key: '2', title: 'Library Music', creator: 'KPM', savedAt: 3, tags: ['Drums', 'strings'] }),
    item({ key: '3', title: 'Talk', file: 'interview.mp3', savedAt: 2, tags: [] }),
  ]
  it('sorts newest first', () => {
    expect(sortSaved(items).map((i) => i.key)).toEqual(['2', '3', '1'])
  })
  it('filters by text across fields and by tag ignoring case', () => {
    expect(filterSaved(items, 'kpm', null).map((i) => i.key)).toEqual(['2'])
    expect(filterSaved(items, 'INTERVIEW', null).map((i) => i.key)).toEqual(['3'])
    expect(filterSaved(items, 'strings', null).map((i) => i.key)).toEqual(['2'])
    expect(filterSaved(items, '', 'DRUMS').map((i) => i.key)).toEqual(['1', '2'])
    expect(filterSaved(items, 'funk', 'strings')).toEqual([])
  })
  it('lists tags by use, merging case', () => {
    expect(allTags(items)).toEqual(['drums', 'strings'])
  })
})
