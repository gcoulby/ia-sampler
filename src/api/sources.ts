// Where a track comes from decides how it loads, links and downloads. Internet Archive identifiers
// are plain; Openverse ones carry the `ov:` prefix (see openverse.ts).
import { fetchUrlBody, fileUrl, getItem, downloadOptions as iaDownloadOptions, itemPageUrl, thumbnailUrl, type DownloadOption, type MediaKind } from '@/api/ia'
import { isOpenverse, ovAudio, ovFileName, ovPageUrl, ovStreamUrl, ovThumbnailUrl } from '@/api/openverse'

export { fetchUrlBody }

/** A file worth downloading, with the URL to fetch it from. */
export interface DownloadChoice extends DownloadOption {
  url: string
}

/** The page about a track on its own site, for links and the sample log export. */
export const pageUrlFor = (identifier: string) => (isOpenverse(identifier) ? ovPageUrl(identifier) : itemPageUrl(identifier))

/** Artwork rebuilt from the identifier alone, as when importing a backup that cannot be trusted. */
export const thumbnailFor = (identifier: string) => (isOpenverse(identifier) ? ovThumbnailUrl(identifier) : thumbnailUrl(identifier))

/**
 * The files of one recording worth downloading, best first. For Openverse: the file as uploaded
 * (often WAV or FLAC on Commons) and, if different, the MP3 that plays; for Freesound, the preview.
 */
export async function downloadChoices(identifier: string, file: string, kind: MediaKind): Promise<DownloadChoice[]> {
  if (isOpenverse(identifier)) {
    const a = await ovAudio(identifier)
    const name = ovFileName(a)
    // Openverse links Freesound's MP3 preview; the uploaded original needs a Freesound login.
    if (a.source === 'freesound') return [{ name, url: a.url, format: 'MP3 preview', size: a.filesize, source: 'derivative', isOriginal: false, lossless: false }]
    const type = a.filetype === 'mp32' ? 'mp3' : (a.filetype ?? '')
    const original: DownloadChoice = { name, url: a.url, format: type.toUpperCase(), size: a.filesize, source: 'original', isOriginal: true, lossless: ['wav', 'flac', 'aiff'].includes(type) }
    const stream = ovStreamUrl(a)
    return stream === a.url ? [original] : [original, { name: `${name}.mp3`, url: stream, format: 'MP3', source: 'derivative', isOriginal: false, lossless: false }]
  }
  const item = await getItem(identifier)
  return iaDownloadOptions(item.files, file, kind).map((o) => ({ ...o, url: fileUrl(identifier, o.name) }))
}
