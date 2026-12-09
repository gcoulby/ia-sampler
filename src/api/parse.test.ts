import { describe, expect, it } from 'vitest'
import { asText, kindOf, parseLength, parseMetadata, parseSearchResponse, parseYear, playableFiles, searchError, type IaFile } from '@/api/parse'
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

  it('encodes awkward filenames', () => {
    expect(fileUrl('id', 'I Wonder How I`m Asleep - (Remaster) .mp3')).toBe(
      'https://archive.org/download/id/I%20Wonder%20How%20I%60m%20Asleep%20-%20(Remaster)%20.mp3',
    )
    expect(fileUrl('id', 'disc 1/track #1.mp3')).toBe('https://archive.org/download/id/disc%201/track%20%231.mp3')
  })
})
