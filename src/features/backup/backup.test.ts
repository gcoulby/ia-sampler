import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup } from './backup'

const saved = { key: 'a/x.mp3', identifier: 'a', title: 'A', kind: 'audio', file: 'x.mp3', savedAt: 1, tags: ['breaks', 'Breaks', ' drums '], thumbnailUrl: 'https://evil.example/t.png' }
const sample = { id: 's1', identifier: 'a', title: 'A', kind: 'audio', file: 'x.mp3', date: '2026-12-10', note: 'pad A1', loop: { start: 1, end: 2 }, clearance: 'cleared', createdAt: 5, updatedAt: 6 }
const crate = { id: 'abc', seed: 42, spec: { collections: ['the-vinyl-box'], decade: 1970, size: 16, genre: 'funk' }, items: [{ identifier: 'b', title: 'B', kind: 'audio' }], createdAt: 9 }

describe('backup', () => {
  it('round-trips the library', () => {
    const text = makeBackup({ saved: [saved], samples: [sample], crates: [crate] } as never, new Date('2026-12-10T00:00:00Z'))
    const parsed = parseBackup(text)
    if ('error' in parsed) throw new Error(parsed.error)
    expect(parsed.saved[0]).toMatchObject({ key: 'a/x.mp3', file: 'x.mp3', tags: ['breaks', 'drums'] })
    expect(parsed.samples[0]).toMatchObject({ id: 's1', loop: { start: 1, end: 2 }, clearance: 'cleared', updatedAt: 6 })
    expect(parsed.crates[0]).toMatchObject({ id: 'abc', spec: { genre: 'funk', decade: 1970 }, items: [{ identifier: 'b' }] })
    expect(parsed.dropped).toBe(0)
  })

  it('never trusts the thumbnail in the file', () => {
    const parsed = parseBackup(makeBackup({ saved: [saved], samples: [], crates: [] } as never))
    if ('error' in parsed) throw new Error(parsed.error)
    expect(parsed.saved[0].thumbnailUrl).toBe('https://archive.org/services/img/a')
  })

  it('drops malformed records and fixes bad fields', () => {
    const text = JSON.stringify({
      kind: 'backup',
      version: 1,
      saved: [saved, { title: 'no identifier', kind: 'audio' }, 'junk'],
      samples: [{ ...sample, date: 'yesterday' }, { ...sample, id: 's2', clearance: 'maybe', loop: { start: 3, end: 1 } }],
      crates: [{ ...crate, items: [] }],
    })
    const parsed = parseBackup(text)
    if ('error' in parsed) throw new Error(parsed.error)
    expect(parsed.saved).toHaveLength(1)
    expect(parsed.samples).toHaveLength(1)
    expect(parsed.samples[0]).toMatchObject({ id: 's2', clearance: 'unknown', loop: undefined })
    expect(parsed.crates).toHaveLength(0)
    expect(parsed.dropped).toBe(4)
  })

  it('refuses other files and newer versions', () => {
    expect(parseBackup('not json')).toHaveProperty('error')
    expect(parseBackup(JSON.stringify({ kind: 'sample-log', version: 1 }))).toHaveProperty('error')
    expect(parseBackup(JSON.stringify({ kind: 'backup', version: 2 }))).toHaveProperty('error')
  })
})
