import { describe, expect, it } from 'vitest'
import { asText, downloadOptions, formatBytes, kindOf, parseLength, parseMetadata, parseRelated, parseSearchResponse, parseYear, playableFiles, searchError, type IaFile } from '@/api/parse'
import { buildSearchQuery, fileUrl, searchUrl } from '@/api/ia'

describe('asText', () => {
  it('handles strings, numbers, arrays and junk', () => {
    expect(asText('  hi ')).toBe('hi')
    expect(asText('   ')).toBeUndefined()
    expect(asText(1927)).toBe('1927')
    expect(asText(['', 'Bessie Smith', 'other'])).toBe('Bessie Smith')
    expect(asText(null)).toBeUndefined()
    expect(asText({ a: 1 })).toBeUndefined()
  })
})

describe('parseYear', () => {
  it('finds a year in common IA shapes', () => {
    expect(parseYear(1927)).toBe(1927)
    expect(parseYear('1927-03-01')).toBe(1927)
    expect(parseYear('ca. 1930')).toBe(1930)
    expect(parseYear('1920s')).toBe(1920)
    expect(parseYear(undefined, '1954')).toBe(1954)
    expect(parseYear('19xx')).toBeUndefined()
    expect(parseYear('12345')).toBeUndefined()
  })
})

describe('parseLength', () => {
  it('parses seconds and clock times', () => {
    expect(parseLength('181.27')).toBeCloseTo(181.27)
    expect(parseLength('03:01')).toBe(181)
    expect(parseLength('1:02:03')).toBe(3723)
    expect(parseLength(219)).toBe(219)
    expect(parseLength('')).toBeUndefined()
    expect(parseLength('unknown')).toBeUndefined()
    expect(parseLength('0')).toBeUndefined()
  })
})

describe('parseSearchResponse', () => {
  it('validates and defaults each doc', () => {
    const page = parseSearchResponse({
      response: {
        numFound: 332392,
        docs: [
          { identifier: 'a', title: 'Title A', creator: ['Band'], year: 1927 },
          { identifier: 'b', date: '1931-01-01' },
          { title: 'no identifier' },
          'junk',
        ],
      },
    })
    expect(page.total).toBe(332392)
    expect(page.items).toEqual([
      { identifier: 'a', title: 'Title A', creator: 'Band', year: 1927, mediatype: undefined },
      { identifier: 'b', title: 'b', creator: undefined, year: 1931, mediatype: undefined },
    ])
  })

  it('survives garbage', () => {
    expect(parseSearchResponse(null)).toEqual({ total: 0, items: [] })
    expect(parseSearchResponse({ response: { docs: 'nope' } })).toEqual({ total: 0, items: [] })
  })

  it('reads IA error payloads', () => {
    expect(searchError({ error: '[DEEP_PAGING] too far' })).toBe('[DEEP_PAGING] too far')
    expect(searchError({ response: {} })).toBeUndefined()
  })
})

// Shaped like a real 78rpm item with several transfers of one side.
const files78: unknown[] = [
  { name: 'Side - (250, -5).flac', format: 'Flac', size: '81821360', length: '181.27', source: 'derivative' },
  { name: 'Side - (250, -5).mp3', format: 'VBR MP3', size: '3599299', length: '03:01', source: 'derivative' },
  { name: 'Side - (250, -5).wav', format: 'WAVE', size: '278428872', length: '181.27', source: 'original' },
  { name: 'Side - (Remaster) .mp3', format: 'VBR MP3', size: '3739522', length: '03:00', source: 'derivative' },
  { name: 'Side - (Flat) .mp3', format: 'VBR MP3', size: '3581233', length: '03:00', source: 'derivative' },
  { name: '__ia_thumb.jpg', format: 'Item Tile', size: '12844', source: 'original' },
  { name: 'item_files.xml', format: 'Metadata', source: 'original' },
  { format: 'no name' },
]

describe('parseMetadata', () => {
  it('parses files and metadata', () => {
    const item = parseMetadata({ metadata: { identifier: 'x', title: 'T', creator: 'C', date: '1927' }, files: files78 }, 'x')!
    expect(item.title).toBe('T')
    expect(item.year).toBe(1927)
    expect(item.files).toHaveLength(7)
    expect(item.files[1]).toEqual({ name: 'Side - (250, -5).mp3', format: 'VBR MP3', size: 3599299, length: 181, source: 'derivative' })
    expect(item.files[6].size).toBeUndefined()
  })

  it('treats an empty object as not found', () => {
    expect(parseMetadata({}, 'missing')).toBeUndefined()
  })

  it('falls back to the identifier for the title', () => {
    expect(parseMetadata({ metadata: { mediatype: 'audio' }, files: [] }, 'id')?.title).toBe('id')
  })
})

describe('playableFiles', () => {
  const f = (name: string, format: string): IaFile => ({ name, format, source: 'derivative' })

  it('prefers VBR MP3 and returns every transfer, in natural order', () => {
    const item = parseMetadata({ metadata: { mediatype: 'audio' }, files: files78 }, 'x')!
    expect(playableFiles(item.files, 'audio').map((x) => x.name)).toEqual([
      'Side - (250, -5).mp3',
      'Side - (Flat) .mp3',
      'Side - (Remaster) .mp3',
    ])
  })

  it('keeps only the best format so tracks are not duplicated', () => {
    const files = [f('t2.mp3', 'VBR MP3'), f('t10.mp3', 'VBR MP3'), f('t2_64kb.mp3', '64Kbps MP3'), f('t2.ogg', 'Ogg Vorbis')]
    expect(playableFiles(files, 'audio').map((x) => x.name)).toEqual(['t2.mp3', 't10.mp3'])
  })

  it('falls back to extension when the format is unknown', () => {
    expect(playableFiles([f('odd.MP3', 'Weird'), f('cover.jpg', 'JPEG')], 'audio').map((x) => x.name)).toEqual(['odd.MP3'])
  })

  it('picks h.264 for video', () => {
    const files = [f('RP.mp4', 'MPEG4'), f('RP.ia.mp4', 'h.264 IA'), f('RP.ogv', 'Ogg Video')]
    expect(playableFiles(files, 'movies').map((x) => x.name)).toEqual(['RP.ia.mp4'])
  })

  it('infers kind', () => {
    expect(kindOf({ identifier: 'a', title: 'a', mediatype: 'movies', files: [] })).toBe('movies')
    expect(kindOf({ identifier: 'a', title: 'a', files: [f('x.mp3', 'VBR MP3')] })).toBe('audio')
  })
})

describe('URL helpers', () => {
  it('builds queries', () => {
    expect(buildSearchQuery({ text: '', kind: 'audio', collection: '78rpm' })).toBe('mediatype:audio AND collection:78rpm')
    expect(buildSearchQuery({ text: 'louis (armstrong', kind: 'audio' })).toBe('mediatype:audio AND (louis armstrong)')
    expect(buildSearchQuery({ text: '', kind: 'audio', collection: 'the-vinyl-box', years: [1970, 1979] })).toBe(
      'mediatype:audio AND collection:the-vinyl-box AND year:[1970 TO 1979]',
    )
  })

  it('uses a stable identifier sort when asked, even with text', () => {
    const url = searchUrl({ text: 'jazz', kind: 'audio', sort: 'identifier' })
    expect(url).toContain('sort%5B%5D=identifier+asc')
    expect(url).not.toContain('downloads')
  })

  it('sorts by downloads only when there is no text', () => {
    expect(searchUrl({ text: '', kind: 'audio' })).toContain('sort%5B%5D=downloads+desc')
    expect(searchUrl({ text: 'jazz', kind: 'audio' })).not.toContain('sort')
  })

  it('adds a genre, keeping LibriVox out of music genres only', () => {
    expect(buildSearchQuery({ text: '', kind: 'audio', genre: 'funk' })).toBe('mediatype:audio AND (subject:(funk) AND NOT collection:librivoxaudio)')
    expect(buildSearchQuery({ text: '', kind: 'audio', genre: 'sfx' })).not.toContain('librivox')
    expect(buildSearchQuery({ text: '', kind: 'audio', genre: 'no-such-genre' })).toBe('mediatype:audio')
  })

  it('names a random draw with a harmless clause, so each shuffle key gets its own', () => {
    const q = buildSearchQuery({ text: '', kind: 'audio', collection: '78rpm', sort: 'random', shuffle: 'At104a/2' })
    expect(q).toBe('mediatype:audio AND collection:78rpm AND NOT identifier:dig-shuffle-at104a2')
    expect(searchUrl({ text: '', kind: 'audio', sort: 'random', shuffle: 'x' })).toContain('sort%5B%5D=random')
    expect(buildSearchQuery({ text: '', kind: 'audio', sort: 'popular', shuffle: 'x' })).toBe('mediatype:audio')
  })

  it('searches the Live Music Archive as mediatype etree', () => {
    expect(buildSearchQuery({ text: '', kind: 'audio', collection: 'etree' })).toBe('mediatype:etree AND collection:etree')
  })

  it('sorts by year without the items that have none', () => {
    expect(buildSearchQuery({ text: '', kind: 'audio', sort: 'oldest' })).toBe('mediatype:audio AND year:[1 TO 3000]')
    expect(buildSearchQuery({ text: '', kind: 'audio', sort: 'oldest', years: [1950, 1959] })).toBe('mediatype:audio AND year:[1950 TO 1959]')
    expect(searchUrl({ text: 'jazz', kind: 'audio', sort: 'oldest' })).toContain('sort%5B%5D=year+asc')
    expect(searchUrl({ text: 'jazz', kind: 'audio', sort: 'added' })).toContain('sort%5B%5D=addeddate+desc')
  })

  it('encodes awkward filenames', () => {
    expect(fileUrl('id', 'I Wonder How I`m Asleep - (Remaster) .mp3')).toBe(
      'https://archive.org/download/id/I%20Wonder%20How%20I%60m%20Asleep%20-%20(Remaster)%20.mp3',
    )
    expect(fileUrl('id', 'disc 1/track #1.mp3')).toBe('https://archive.org/download/id/disc%201/track%20%231.mp3')
  })
})

describe('downloadOptions', () => {
  const f = (name: string, format: string, size: number, source: IaFile['source'], original?: string): IaFile => ({ name, format, size, source, original })
  const files = [
    f('a.wav', 'WAVE', 64_000_000, 'original'),
    f('a.flac', 'Flac', 36_000_000, 'derivative', 'a.wav'),
    f('a.mp3', 'VBR MP3', 6_000_000, 'derivative', 'a.wav'),
    f('a.png', 'PNG', 40_000, 'derivative', 'a.wav'),
    f('b.wav', 'WAVE', 14_000_000, 'original'),
    f('b.mp3', 'VBR MP3', 2_000_000, 'derivative', 'b.wav'),
  ]

  it('finds the original and its media derivatives from the playing MP3, best first', () => {
    expect(downloadOptions(files, 'a.mp3', 'audio').map((o) => [o.name, o.isOriginal, o.lossless])).toEqual([
      ['a.wav', true, true],
      ['a.flac', false, true],
      ['a.mp3', false, false],
    ])
  })

  it('works when the streamed file is itself the original', () => {
    const items = [f('x.mp3', 'VBR MP3', 9, 'original'), f('x.ogg', 'Ogg Vorbis', 5, 'derivative', 'x.mp3')]
    expect(downloadOptions(items, 'x.mp3', 'audio').map((o) => o.name)).toEqual(['x.mp3', 'x.ogg'])
    expect(downloadOptions(items, 'x.mp3', 'audio')[0].isOriginal).toBe(true)
  })

  it('survives broken and circular original links', () => {
    const items = [f('p.mp3', 'VBR MP3', 1, 'derivative', 'missing.wav'), f('q.mp3', 'VBR MP3', 1, 'derivative', 'r.mp3'), f('r.mp3', 'VBR MP3', 1, 'derivative', 'q.mp3')]
    expect(downloadOptions(items, 'p.mp3', 'audio').map((o) => o.name)).toEqual(['p.mp3'])
    expect(downloadOptions(items, 'q.mp3', 'audio').length).toBeGreaterThan(0)
  })

  it('keeps to video files for movies', () => {
    const items = [f('m.mpeg', 'MPEG2', 900, 'original'), f('m.mp4', 'h.264', 100, 'derivative', 'm.mpeg'), f('m.mp3', 'VBR MP3', 10, 'derivative', 'm.mpeg')]
    expect(downloadOptions(items, 'm.mp4', 'movies').map((o) => o.name)).toEqual(['m.mpeg', 'm.mp4'])
  })
})

describe('formatBytes', () => {
  it('uses decimal units, as file managers do', () => {
    expect(formatBytes(undefined)).toBe('size unknown')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(5_991_417)).toBe('6.0 MB')
    expect(formatBytes(63_936_748)).toBe('64 MB')
    expect(formatBytes(2_400_000_000)).toBe('2.4 GB')
  })
})

describe('parseRelated', () => {
  it('keeps valid, distinct identifiers in order', () => {
    const json = { hits: { hits: [{ _id: 'side-1_202303' }, { _id: 'edith-piaf-padam-padam' }, { _id: 'side-1_202303' }, { _id: 'bad id"' }, { _id: '../x' }, null, {}] } }
    expect(parseRelated(json)).toEqual(['side-1_202303', 'edith-piaf-padam-padam'])
  })
  it('copes with junk', () => {
    expect(parseRelated(null)).toEqual([])
    expect(parseRelated({ hits: { hits: [] } })).toEqual([])
    expect(parseRelated({ hits: 'x' })).toEqual([])
  })
})
