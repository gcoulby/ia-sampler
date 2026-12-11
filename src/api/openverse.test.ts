import { describe, expect, it } from 'vitest'
import { pageUrlFor, thumbnailFor } from './sources'
import { isOpenverse, isPublicDomain, licenceLabel, ovFileName, ovSearchUrl, ovStreamUrl, parseOvAudio, parseOvSearch, OV_RESULT_CAP } from './openverse'

const ID = '52d9cc16-e999-4f79-bcc5-bd55d0a19daf'
const raw = {
  id: ID,
  title: 'Bass drum',
  creator: 'Someone',
  url: 'https://upload.wikimedia.org/wikipedia/commons/8/8a/Bass_drum.ogg',
  filetype: 'ogg',
  filesize: 54487,
  duration: 5411,
  license: 'by-sa',
  license_version: '3.0',
  foreign_landing_url: 'https://commons.wikimedia.org/w/index.php?curid=93539',
  source: 'wikimedia_audio',
  thumbnail: null,
}

describe('parseOvAudio', () => {
  it('keeps the fields the app uses, converting milliseconds to seconds', () => {
    const a = parseOvAudio(raw)!
    expect(a).toMatchObject({ id: ID, title: 'Bass drum', filetype: 'ogg', duration: 5.411, license: 'by-sa', licenseVersion: '3.0', source: 'wikimedia_audio' })
    expect(a.thumbnail).toBeUndefined()
  })
  it('refuses records without a proper id or an https file', () => {
    expect(parseOvAudio({ ...raw, id: '../../etc' })).toBeNull()
    expect(parseOvAudio({ ...raw, url: 'javascript:alert(1)' })).toBeNull()
    expect(parseOvAudio({ ...raw, url: 'http://example.com/a.mp3' })).toBeNull()
    expect(parseOvAudio(null)).toBeNull()
  })
  it('defaults what is missing', () => {
    const a = parseOvAudio({ id: ID, url: 'https://cdn.freesound.org/previews/1/1-hq.mp3' })!
    expect(a.title).toBe('Untitled')
    expect(a.license).toBe('unknown')
    expect(a.landingUrl).toBeUndefined()
  })
})

describe('parseOvSearch', () => {
  it('drops bad records and caps the count at what Openverse will serve', () => {
    const page = parseOvSearch({ result_count: 591_899, page_count: 29_595, results: [raw, { id: 'bad' }] })
    expect(page.items).toHaveLength(1)
    expect(page.total).toBe(OV_RESULT_CAP)
    expect(page.pageCount).toBe(12)
  })
})

describe('Openverse URLs', () => {
  it('builds a search with source and licence filters', () => {
    const u = new URL(ovSearchUrl({ text: ' drum break ', source: 'freesound', licence: 'free', page: 2 }))
    expect(u.searchParams.get('q')).toBe('drum break')
    expect(u.searchParams.get('source')).toBe('freesound')
    expect(u.searchParams.get('license')).toBe('cc0,pdm')
    expect(u.searchParams.get('page')).toBe('2')
    expect(new URL(ovSearchUrl({ text: '', licence: 'commercial', page: 1 })).searchParams.get('license_type')).toBe('commercial')
    expect(new URL(ovSearchUrl({ text: '', licence: 'any', page: 1 })).searchParams.has('q')).toBe(false)
  })
  it("streams Commons' MP3 copy of a non-MP3 file, and anything else as it is", () => {
    expect(ovStreamUrl(parseOvAudio(raw)!)).toBe('https://upload.wikimedia.org/wikipedia/commons/transcoded/8/8a/Bass_drum.ogg/Bass_drum.ogg.mp3')
    const mp3 = parseOvAudio({ ...raw, url: 'https://upload.wikimedia.org/wikipedia/commons/9/95/Garden.mp3' })!
    expect(ovStreamUrl(mp3)).toBe(mp3.url)
    const fs = parseOvAudio({ ...raw, url: 'https://cdn.freesound.org/previews/264/264284_1126957-hq.mp3' })!
    expect(ovStreamUrl(fs)).toBe(fs.url)
  })
  it('routes links and artwork by source', () => {
    expect(isOpenverse(`ov:${ID}`)).toBe(true)
    expect(pageUrlFor(`ov:${ID}`)).toBe(`https://openverse.org/audio/${ID}`)
    expect(pageUrlFor('the-item')).toBe('https://archive.org/details/the-item')
    expect(thumbnailFor(`ov:${ID}`)).toBe(`https://api.openverse.org/v1/audio/${ID}/thumb/`)
  })
})

describe('licences and names', () => {
  it('labels licences as people know them', () => {
    expect(licenceLabel('by-nc', '4.0')).toBe('CC BY-NC 4.0')
    expect(licenceLabel('cc0')).toBe('CC0')
    expect(licenceLabel('pdm')).toBe('Public Domain Mark')
    expect(isPublicDomain('cc0') && isPublicDomain('pdm') && !isPublicDomain('by')).toBe(true)
  })
  it('names the file from the title and type, without doubling the extension', () => {
    expect(ovFileName(parseOvAudio(raw)!)).toBe('Bass drum.ogg')
    expect(ovFileName(parseOvAudio({ ...raw, title: 'Loop.wav', filetype: 'wav' })!)).toBe('Loop.wav')
    expect(ovFileName(parseOvAudio({ ...raw, title: 'a/b', filetype: 'mp32' })!)).toBe('a-b.mp3')
  })
})
