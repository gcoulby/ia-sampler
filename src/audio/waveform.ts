import { computePeaks } from '@/audio/peaks'
import { getCachedPeaks, putCachedPeaks } from '@/db/db'

/** 20 ms per peak, fine enough for the zoomed loop view. */
export const PEAKS_PER_SECOND = 50
const MIN_BUCKETS = 800
/** Past this, skip the waveform rather than download and decode a huge file on a phone. */
export const MAX_WAVEFORM_SECONDS = 30 * 60
const MAX_WAVEFORM_BYTES = 80e6
/** Peaks do not need full fidelity; decoding at a low rate cuts memory roughly eightfold. */
const DECODE_RATE = 6000

export class WaveformUnavailable extends Error {}

const inFlight = new Map<string, Promise<Float32Array>>()

/** Bump the version when the peak format changes, so stale cache entries are ignored. */
export function peaksKey(identifier: string, filename: string): string {
  return `v2:${identifier}/${filename}`
}

async function decode(buf: ArrayBuffer): Promise<AudioBuffer> {
  try {
    return await new OfflineAudioContext(1, 1, DECODE_RATE).decodeAudioData(buf.slice(0))
  } catch {
    // Some engines refuse low sample rates; fall back to a normal one.
    return await new OfflineAudioContext(1, 1, 22050).decodeAudioData(buf)
  }
}

async function generate(url: string, lengthHint: number | undefined): Promise<Float32Array> {
  if (lengthHint !== undefined && lengthHint > MAX_WAVEFORM_SECONDS) throw new WaveformUnavailable('Too long for a waveform.')
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new WaveformUnavailable('Waveform blocked by the server.')
  }
  if (!res.ok) throw new WaveformUnavailable(`Waveform unavailable (HTTP ${res.status}).`)
  const size = Number(res.headers.get('content-length'))
  if (size > MAX_WAVEFORM_BYTES) {
    void res.body?.cancel()
    throw new WaveformUnavailable('Too large for a waveform.')
  }
  const audio = await decode(await res.arrayBuffer()).catch(() => {
    throw new WaveformUnavailable('Could not decode this file.')
  })
  if (audio.duration > MAX_WAVEFORM_SECONDS) throw new WaveformUnavailable('Too long for a waveform.')
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  return computePeaks(channels, Math.max(MIN_BUCKETS, Math.ceil(audio.duration * PEAKS_PER_SECOND)))
}

/** Peaks for a file: from IndexedDB if cached, otherwise fetched, decoded and cached. */
export function loadPeaks(key: string, url: string, lengthHint?: number): Promise<Float32Array> {
  const pending = inFlight.get(key)
  if (pending) return pending
  const p = (async () => {
    const cached = await getCachedPeaks(key)
    if (cached) return cached
    const peaks = await generate(url, lengthHint)
    await putCachedPeaks(key, peaks)
    return peaks
  })().finally(() => inFlight.delete(key))
  inFlight.set(key, p)
  return p
}
