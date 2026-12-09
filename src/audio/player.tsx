import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { audio as a } from '@/audio/element'
import { PlayerContext, type PlayerApi, type PlayerState, type Track } from '@/audio/player-context'

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlayerState>({
    track: null,
    playing: false,
    currentTime: 0,
    duration: 0,
    rate: 1,
    error: null,
  })

  useEffect(() => {
    const update = () =>
      setState((s) => ({
        ...s,
        playing: !a.paused,
        currentTime: a.currentTime,
        duration: Number.isFinite(a.duration) ? a.duration : 0,
      }))
    const onError = () => setState((s) => ({ ...s, playing: false, error: 'Could not play this file.' }))
    const events = ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata', 'ended', 'seeked'] as const
    events.forEach((e) => a.addEventListener(e, update))
    a.addEventListener('error', onError)
    return () => {
      events.forEach((e) => a.removeEventListener(e, update))
      a.removeEventListener('error', onError)
    }
  }, [])

  const play = useCallback((track: Track) => {
    if (a.src !== track.streamUrl) {
      a.src = track.streamUrl
      setState((s) => ({ ...s, track, currentTime: 0, duration: 0, error: null }))
    }
    a.play().catch(() => setState((s) => ({ ...s, playing: false })))
  }, [])

  const toggle = useCallback(() => {
    if (!a.src) return
    if (a.paused) a.play().catch(() => undefined)
    else a.pause()
  }, [])

  const seek = useCallback((seconds: number) => {
    const max = Number.isFinite(a.duration) ? a.duration : seconds
    a.currentTime = Math.min(Math.max(0, seconds), max)
  }, [])

  const skip = useCallback((delta: number) => {
    seek(a.currentTime + delta)
  }, [seek])

  const setRate = useCallback((rate: number) => {
    a.playbackRate = rate
    setState((s) => ({ ...s, rate }))
  }, [])

  const api = useMemo<PlayerApi>(
    () => ({ ...state, play, toggle, seek, skip, setRate }),
    [state, play, toggle, seek, skip, setRate],
  )

  return <PlayerContext.Provider value={api}>{children}</PlayerContext.Provider>
}
