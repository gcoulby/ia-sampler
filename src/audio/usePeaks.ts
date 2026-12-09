import { useEffect, useState } from 'react'
import { loadPeaks, peaksKey, WaveformUnavailable } from '@/audio/waveform'

export type PeaksState =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'ready'; peaks: Float32Array }
  | { status: 'unavailable'; reason: string }

interface Source {
  identifier: string
  filename: string
  url: string
  length?: number
}

interface Stored {
  key: string
  state: PeaksState
}

/** Loads waveform peaks for the given file, or reports why there are none. Pass null for video. */
export function usePeaks(source: Source | null): PeaksState {
  const key = source ? peaksKey(source.identifier, source.filename) : ''
  const [stored, setStored] = useState<Stored>({ key: '', state: { status: 'none' } })

  const url = source?.url
  const length = source?.length
  useEffect(() => {
    if (!key || !url) return
    let cancelled = false
    loadPeaks(key, url, length).then(
      (peaks) => !cancelled && setStored({ key, state: { status: 'ready', peaks } }),
      (err: unknown) =>
        !cancelled &&
        setStored({
          key,
          state: { status: 'unavailable', reason: err instanceof WaveformUnavailable ? err.message : 'Waveform unavailable.' },
        }),
    )
    return () => {
      cancelled = true
    }
  }, [key, url, length])

  if (!key) return { status: 'none' }
  return stored.key === key ? stored.state : { status: 'loading' }
}
